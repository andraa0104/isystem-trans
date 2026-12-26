import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MaintenanceAiService {
  private readonly logger = new Logger(MaintenanceAiService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves the Python 3 binary across Linux (Ubuntu VPS) and Windows (local dev).
   */
  private resolvePythonBinary(): string {
    if (process.env.PYTHON_BIN?.trim()) {
      return process.env.PYTHON_BIN.trim();
    }

    if (process.platform === 'win32') {
      const localAppData = process.env.LOCALAPPDATA ?? '';
      const winCandidates = [
        path.join(localAppData, 'Programs', 'Python', 'Python313', 'python.exe'),
        path.join(localAppData, 'Programs', 'Python', 'Python312', 'python.exe'),
        path.join(localAppData, 'Programs', 'Python', 'Python311', 'python.exe'),
        path.join(localAppData, 'Programs', 'Python', 'Python310', 'python.exe'),
        'C:\\Python313\\python.exe',
        'C:\\Python312\\python.exe',
        'C:\\Python311\\python.exe',
      ];
      for (const candidate of winCandidates) {
        if (candidate && fs.existsSync(candidate)) {
          return candidate;
        }
      }
      return 'python';
    }

    // Linux / macOS
    for (const candidate of ['/usr/bin/python3', '/usr/local/bin/python3']) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return 'python3';
  }

  /**
   * Resolves apps/api/python/maintenance_ai/cli.py from both src/ and dist/ runtimes.
   */
  private resolveScriptPath(): string {
    const candidates = [
      path.resolve(process.cwd(), 'python', 'maintenance_ai', 'cli.py'),
      path.resolve(__dirname, '..', '..', 'python', 'maintenance_ai', 'cli.py'),
      path.resolve(__dirname, '..', '..', '..', 'python', 'maintenance_ai', 'cli.py'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    throw new InternalServerErrorException(
      'Script Python AI perawatan (python/maintenance_ai/cli.py) tidak ditemukan.',
    );
  }

  private runPythonEngine(payload: Record<string, unknown>): Promise<any> {
    const pythonBin = this.resolvePythonBinary();
    const scriptPath = this.resolveScriptPath();

    return new Promise((resolve, reject) => {
      const child = spawn(pythonBin, [scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          PYTHONIOENCODING: 'utf-8',
          PYTHONUTF8: '1',
        },
      });

      let stdout = '';
      let stderr = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill();
          reject(
            new InternalServerErrorException(
              'Engine Python AI perawatan melebihi batas waktu eksekusi.',
            ),
          );
        }
      }, 15000);

      child.stdout.setEncoding('utf-8');
      child.stderr.setEncoding('utf-8');

      child.stdout.on('data', (chunk) => {
        stdout += chunk;
      });
      child.stderr.on('data', (chunk) => {
        stderr += chunk;
      });

      child.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.logger.error(`Failed to spawn Python (${pythonBin}): ${err.message}`);
        reject(
          new InternalServerErrorException(
            `Python 3 tidak dapat dijalankan (${err.message}). Pastikan Python 3 terpasang di server.`,
          ),
        );
      });

      child.on('close', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);

        if (code !== 0) {
          this.logger.error(`Python AI exited with code ${code}: ${stderr || stdout}`);
          reject(
            new InternalServerErrorException(
              `Engine Python AI gagal memproses rekomendasi (exit code ${code}).`,
            ),
          );
          return;
        }

        try {
          const parsed = JSON.parse(stdout);
          if (parsed?.error) {
            reject(new InternalServerErrorException(`Python AI error: ${parsed.error}`));
            return;
          }
          resolve(parsed);
        } catch (parseErr) {
          this.logger.error(`Invalid JSON from Python AI: ${stdout.slice(0, 300)}`);
          reject(
            new InternalServerErrorException(
              'Output JSON dari Engine Python AI tidak valid.',
            ),
          );
        }
      });

      child.stdin.write(JSON.stringify(payload), 'utf-8');
      child.stdin.end();
    });
  }

  /**
   * Collects live fleet, service history, and recent SPJ mileage telemetry from MySQL
   * and feeds it into the Python Hybrid Predictive Maintenance AI Engine.
   */
  async getAiRecommendations() {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setDate(sixMonthsAgo.getDate() - 180);

    const [vehicles, services, spjOrders] = await Promise.all([
      this.prisma.vehicle.findMany({
        where: { isActive: true },
        orderBy: { vehicleCode: 'asc' },
        select: {
          id: true,
          vehicleCode: true,
          plateNumber: true,
          vehicleType: true,
          brand: true,
          model: true,
          engineType: true,
          acquisitionYear: true,
          acquisitionDate: true,
          productionDate: true,
          currentKm: true,
          isActive: true,
        },
      }),
      this.prisma.vehicleService.findMany({
        orderBy: [{ serviceDate: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          vehicleId: true,
          serviceDate: true,
          odometerKm: true,
          description: true,
          replacedParts: true,
          amountRp: true,
        },
      }),
      this.prisma.spjOrder.findMany({
        where: {
          spjDate: { gte: sixMonthsAgo },
          actualDistanceKm: { gt: 0 },
        },
        select: {
          vehicleId: true,
          spjDate: true,
          actualDistanceKm: true,
        },
      }),
    ]);

    const payload = {
      referenceDate: new Date().toISOString().slice(0, 10),
      vehicles: vehicles.map((v) => ({
        ...v,
        acquisitionDate: v.acquisitionDate
          ? v.acquisitionDate.toISOString().slice(0, 10)
          : null,
        productionDate: v.productionDate
          ? v.productionDate.toISOString().slice(0, 10)
          : null,
        currentKm: v.currentKm ?? 0,
      })),
      services: services.map((s) => ({
        id: s.id,
        vehicleId: s.vehicleId,
        serviceDate: s.serviceDate.toISOString().slice(0, 10),
        odometerKm: s.odometerKm,
        description: s.description,
        replacedParts: Array.isArray(s.replacedParts) ? s.replacedParts : [],
        amountRp: Number(s.amountRp ?? 0),
      })),
      spjOrders: spjOrders.map((spj) => ({
        vehicleId: spj.vehicleId,
        spjDate: spj.spjDate.toISOString().slice(0, 10),
        actualDistanceKm: spj.actualDistanceKm ?? 0,
      })),
    };

    return this.runPythonEngine(payload);
  }
}
