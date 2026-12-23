import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MediaStorageService } from '../media/media-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFuelLogDto, UpdateFuelLogDto } from './dto/fuel.dto';

export const FUEL_TYPES = ['DEXLITE', 'SOLAR', 'PERTAMINA DEX', 'PERTALITE', 'PERTAMAX'];

const DEFAULT_FALLBACK_PRICES: Record<string, number> = {
  SOLAR: 6800,
  PERTALITE: 10000,
  PERTAMAX: 12950,
  DEXLITE: 14550,
  'PERTAMINA DEX': 14850,
};

const PRICE_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam

export interface FuelPriceSnapshot {
  region: string;
  source: 'LIVE' | 'CACHE' | 'DB_FALLBACK';
  updatedAt: string;
  prices: Record<string, number>;
}

const FUEL_INCLUDE = {
  spj: {
    select: {
      id: true,
      spjNumber: true,
      spjCode: true,
      destination: true,
      status: true,
      fuelStockInitial: true,
      fuelPriceInitial: true,
      vehicle: {
        select: {
          id: true,
          vehicleCode: true,
          plateNumber: true,
          vehicleType: true,
        },
      },
    },
  },
  driver: {
    select: { id: true, nik: true, name: true, position: true },
  },
  creator: {
    select: { id: true, name: true, username: true },
  },
} as const;

@Injectable()
export class FuelService {
  private priceCache: { expiresAt: number; data: FuelPriceSnapshot } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaStorage: MediaStorageService,
  ) {}

  private parseMyPertaminaPrices(html: string): Partial<Record<string, number>> {
    const found: Partial<Record<string, number>> = {};
    const patterns: Array<{ key: string; regex: RegExp }> = [
      { key: 'PERTAMINA DEX', regex: /Pertamina\s*Dex[^0-9]{0,120}(?:Rp\.?\s*)?([12]\d[.,]\d{3})/i },
      { key: 'DEXLITE', regex: /Dexlite[^0-9]{0,120}(?:Rp\.?\s*)?([12]\d[.,]\d{3})/i },
      { key: 'PERTAMAX', regex: /Pertamax(?!\s*Turbo|\s*Green)[^0-9]{0,120}(?:Rp\.?\s*)?([12]\d[.,]\d{3})/i },
      { key: 'PERTALITE', regex: /Pertalite[^0-9]{0,120}(?:Rp\.?\s*)?([1]?\d[.,]\d{3})/i },
      { key: 'SOLAR', regex: /(?:Bio\s*)?Solar[^0-9]{0,120}(?:Rp\.?\s*)?([6-9][.,]\d{3}|[12]\d[.,]\d{3})/i },
    ];
    for (const p of patterns) {
      const m = html.match(p.regex);
      if (m?.[1]) {
        const val = parseInt(m[1].replace(/[.,]/g, ''), 10);
        if (!Number.isNaN(val) && val >= 5000 && val <= 35000) {
          found[p.key] = val;
        }
      }
    }
    return found;
  }

  async getLatestPrices(forceRefresh = false): Promise<FuelPriceSnapshot> {
    if (!forceRefresh && this.priceCache && Date.now() < this.priceCache.expiresAt) {
      return { ...this.priceCache.data, source: 'CACHE' };
    }

    // Ambil harga terakhir dari DB sebagai fallback
    const prices: Record<string, number> = { ...DEFAULT_FALLBACK_PRICES };
    for (const ft of FUEL_TYPES) {
      const latest = await this.prisma.fuelLog.findFirst({
        where: { fuelType: ft },
        orderBy: [{ refillDate: 'desc' }, { id: 'desc' }],
        select: { pricePerLiter: true },
      });
      if (latest?.pricePerLiter) {
        const dbPrice = Number(latest.pricePerLiter);
        if (dbPrice > 0) prices[ft] = Math.round(dbPrice);
      }
    }

    // Coba fetch live dari MyPertamina (timeout 5 detik)
    let source: 'LIVE' | 'DB_FALLBACK' = 'DB_FALLBACK';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch('https://mypertamina.id/fuels-harga', {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; isystem-trans/1.0)',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      clearTimeout(timer);

      if (res.ok) {
        const html = await res.text();
        const parsed = this.parseMyPertaminaPrices(html);
        const parsedKeys = Object.keys(parsed);
        if (parsedKeys.length > 0) {
          for (const k of parsedKeys) {
            if (parsed[k]) prices[k] = parsed[k]!;
          }
          source = 'LIVE';
        }
      }
    } catch {
      // Fallback aman ke harga DB / default
    }

    const snapshot: FuelPriceSnapshot = {
      region: 'Kalimantan Timur (Referensi)',
      source,
      updatedAt: new Date().toISOString(),
      prices,
    };

    this.priceCache = {
      expiresAt: Date.now() + PRICE_CACHE_TTL_MS,
      data: snapshot,
    };

    return snapshot;
  }

  async verifyPermission(
    user: { userId?: number; role?: string } | undefined,
    action: 'canView' | 'canCreate' | 'canEdit' | 'canDelete',
  ) {
    if (!user?.userId) {
      throw new ForbiddenException('Sesi pengguna tidak valid.');
    }
    if (user.role === 'SUPER_ADMIN') return;

    const perm = await this.prisma.userMenuPermission.findFirst({
      where: { userId: user.userId, menu: { code: 'fuel_logs' } },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada Log BBM.',
      );
    }
  }

  private serializeFuel(row: any) {
    return {
      id: row.id,
      spjId: row.spjId,
      vehicleId: row.vehicleId,
      driverId: row.driverId,
      refillDate: row.refillDate,
      fuelType: row.fuelType,
      liters: Number(row.liters ?? 0),
      pricePerLiter: Number(row.pricePerLiter ?? 0),
      totalRp: Number(row.totalRp ?? 0),
      category: row.category,
      receiptPhotoUrl: row.receiptPhotoUrl,
      lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
      lng: row.lng !== null && row.lng !== undefined ? Number(row.lng) : null,
      createdAt: row.createdAt,
      spj: row.spj
        ? {
            id: row.spj.id,
            spjNumber: row.spj.spjNumber,
            spjCode: row.spj.spjCode,
            destination: row.spj.destination,
            status: row.spj.status,
            fuelStockInitial: Number(row.spj.fuelStockInitial ?? 0),
            fuelPriceInitial: Number(row.spj.fuelPriceInitial ?? 0),
            vehicle: row.spj.vehicle,
          }
        : null,
      driver: row.driver,
      creator: row.creator,
      isLockedByClosedSpj: row.spj?.status === 'CLOSED',
    };
  }

  /**
   * Sinkronisasi rantai BBM SPJ sesuai PRD 01 Section 2.1 & 2.2:
   * - fuel_stock_depart = stok awal + sum(liter HOME)
   * - fuel_avg_price    = weighted average (stok awal + HOME + GO)
   * - total_fuel_rp     = sum(fuel_logs.total_rp) → kolom TRANSPORTASI Form Dinas
   * - fuel_used_liter & km_per_liter (bila sisa BBM sudah diinput)
   * - balance_difference_rp = uang muka - total biaya
   */
  private async syncSpjFuelChain(tx: Prisma.TransactionClient, spjId: number) {
    const spj = await tx.spjOrder.findUnique({
      where: { id: spjId },
      include: { fuelLogs: true },
    });
    if (!spj) return;

    const stockInitial = Number(spj.fuelStockInitial ?? 0);
    const priceInitial = Number(spj.fuelPriceInitial ?? 0);

    let homeLiters = 0;
    let goLiters = 0;
    let refillCostSum = 0;
    let totalFuelRp = 0;
    for (const f of spj.fuelLogs) {
      const l = Number(f.liters ?? 0);
      const p = Number(f.pricePerLiter ?? 0);
      if (f.category === 'HOME') homeLiters += l;
      else goLiters += l;
      refillCostSum += l * p;
      totalFuelRp += Number(f.totalRp ?? 0);
    }

    const pool = stockInitial + homeLiters + goLiters;
    const fuelAvgPrice =
      pool > 0
        ? (stockInitial * priceInitial + refillCostSum) / pool
        : 0;
    const fuelStockDepart = stockInitial + homeLiters;
    const fuelTotalRpDepart = fuelStockDepart * fuelAvgPrice;

    const remaining =
      spj.fuelStockRemaining !== null && spj.fuelStockRemaining !== undefined
        ? Number(spj.fuelStockRemaining)
        : null;
    const fuelUsedLiter =
      remaining !== null
        ? Math.max(0, fuelStockDepart + goLiters - remaining)
        : Number(spj.fuelUsedLiter ?? 0);
    const kmPerLiter =
      fuelUsedLiter > 0 ? Number(spj.actualDistanceKm ?? 0) / fuelUsedLiter : 0;

    const totalExpenses =
      totalFuelRp +
      Number(spj.totalAllowanceRp ?? 0) +
      Number(spj.totalOtherExpenseRp ?? 0) +
      Number(spj.totalServiceRp ?? 0);

    await tx.spjOrder.update({
      where: { id: spjId },
      data: {
        totalFuelRp,
        fuelStockDepart: Number(fuelStockDepart.toFixed(4)),
        fuelAvgPrice: Number(fuelAvgPrice.toFixed(2)),
        fuelTotalRpDepart: Number(fuelTotalRpDepart.toFixed(2)),
        fuelUsedLiter: Number(fuelUsedLiter.toFixed(4)),
        kmPerLiter: Number(kmPerLiter.toFixed(4)),
        balanceDifferenceRp: Number(spj.cashAdvanceRp ?? 0) - totalExpenses,
      },
    });
  }

  async findAll() {
    const rows = await this.prisma.fuelLog.findMany({
      orderBy: [{ refillDate: 'desc' }, { id: 'desc' }],
      include: FUEL_INCLUDE,
    });
    return rows.map((r) => this.serializeFuel(r));
  }

  async getFormOptions() {
    const spjs = await this.prisma.spjOrder.findMany({
      orderBy: { spjNumber: 'desc' },
      select: {
        id: true,
        spjNumber: true,
        spjCode: true,
        spjDate: true,
        departDate: true,
        destination: true,
        customerName: true,
        status: true,
        fuelStockInitial: true,
        fuelPriceInitial: true,
        fuelStockDepart: true,
        fuelAvgPrice: true,
        fuelStockRemaining: true,
        fuelUsedLiter: true,
        kmPerLiter: true,
        totalFuelRp: true,
        actualDistanceKm: true,
        vehicle: {
          select: {
            id: true,
            vehicleCode: true,
            plateNumber: true,
            vehicleType: true,
          },
        },
        driver: { select: { id: true, nik: true, name: true, position: true } },
      },
    });

    const allSpjs = spjs.map((s) => ({
      ...s,
      fuelStockInitial: Number(s.fuelStockInitial ?? 0),
      fuelPriceInitial: Number(s.fuelPriceInitial ?? 0),
      fuelStockDepart: Number(s.fuelStockDepart ?? 0),
      fuelAvgPrice: Number(s.fuelAvgPrice ?? 0),
      fuelStockRemaining:
        s.fuelStockRemaining !== null ? Number(s.fuelStockRemaining) : null,
      fuelUsedLiter: Number(s.fuelUsedLiter ?? 0),
      kmPerLiter: Number(s.kmPerLiter ?? 0),
      totalFuelRp: Number(s.totalFuelRp ?? 0),
    }));

    return {
      openSpjs: allSpjs.filter((s) => s.status !== 'CLOSED'),
      allSpjs,
      fuelTypes: FUEL_TYPES,
    };
  }

  async create(
    userId: number,
    dto: CreateFuelLogDto,
    receiptFile?: Express.Multer.File,
  ) {
    const spj = await this.prisma.spjOrder.findUnique({
      where: { id: dto.spjId },
    });
    if (!spj) throw new NotFoundException('Dokumen SPJ tidak ditemukan.');
    if (spj.status === 'CLOSED') {
      throw new BadRequestException(
        `SPJ ${spj.spjCode} sudah berstatus CLOSED (terkunci permanen) sehingga tidak dapat ditambahkan catatan BBM baru.`,
      );
    }

    const driverId = dto.driverId ?? spj.driverId;
    const totalRp = Number((dto.liters * dto.pricePerLiter).toFixed(2));

    let receiptPhotoUrl: string | null = null;
    if (receiptFile) {
      receiptPhotoUrl = await this.mediaStorage.saveCompressedImage(
        receiptFile,
        'fuel',
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const record = await tx.fuelLog.create({
        data: {
          spjId: dto.spjId,
          vehicleId: spj.vehicleId,
          driverId,
          refillDate: new Date(dto.refillDate),
          fuelType: dto.fuelType.trim().toUpperCase(),
          liters: dto.liters,
          pricePerLiter: dto.pricePerLiter,
          totalRp,
          category: dto.category,
          receiptPhotoUrl,
          lat: dto.lat ?? null,
          lng: dto.lng ?? null,
          createdBy: userId,
        },
        include: FUEL_INCLUDE,
      });
      await this.syncSpjFuelChain(tx, record.spjId);
      return record;
    });

    return this.serializeFuel(created);
  }

  async update(
    id: number,
    dto: UpdateFuelLogDto,
    receiptFile?: Express.Multer.File,
  ) {
    const existing = await this.prisma.fuelLog.findUnique({
      where: { id },
      include: { spj: { select: { id: true, spjCode: true, status: true } } },
    });
    if (!existing) throw new NotFoundException('Catatan BBM tidak ditemukan.');
    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Catatan BBM ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED (terkunci permanen).`,
      );
    }

    let nextVehicleId = existing.vehicleId;
    if (dto.spjId !== undefined && dto.spjId !== existing.spjId) {
      const target = await this.prisma.spjOrder.findUnique({
        where: { id: dto.spjId },
      });
      if (!target) throw new NotFoundException('Dokumen SPJ tujuan tidak ditemukan.');
      if (target.status === 'CLOSED') {
        throw new BadRequestException(
          `Tidak dapat memindahkan catatan BBM ke SPJ ${target.spjCode} yang sudah CLOSED.`,
        );
      }
      nextVehicleId = target.vehicleId;
    }

    const nextLiters = dto.liters ?? Number(existing.liters);
    const nextPrice = dto.pricePerLiter ?? Number(existing.pricePerLiter);
    const totalRp = Number((nextLiters * nextPrice).toFixed(2));

    let nextPhotoUrl = existing.receiptPhotoUrl;
    let oldPhotoToDelete: string | null = null;
    if (receiptFile) {
      nextPhotoUrl = await this.mediaStorage.saveCompressedImage(
        receiptFile,
        'fuel',
      );
      oldPhotoToDelete = existing.receiptPhotoUrl;
    } else if (dto.removePhoto) {
      nextPhotoUrl = null;
      oldPhotoToDelete = existing.receiptPhotoUrl;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.fuelLog.update({
        where: { id },
        data: {
          ...(dto.spjId !== undefined
            ? { spjId: dto.spjId, vehicleId: nextVehicleId }
            : {}),
          ...(dto.driverId !== undefined && dto.driverId !== null
            ? { driverId: dto.driverId }
            : {}),
          ...(dto.refillDate !== undefined
            ? { refillDate: new Date(dto.refillDate) }
            : {}),
          ...(dto.fuelType !== undefined
            ? { fuelType: dto.fuelType.trim().toUpperCase() }
            : {}),
          liters: nextLiters,
          pricePerLiter: nextPrice,
          totalRp,
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.lat !== undefined ? { lat: dto.lat } : {}),
          ...(dto.lng !== undefined ? { lng: dto.lng } : {}),
          receiptPhotoUrl: nextPhotoUrl,
        },
        include: FUEL_INCLUDE,
      });

      await this.syncSpjFuelChain(tx, existing.spjId);
      if (record.spjId !== existing.spjId) {
        await this.syncSpjFuelChain(tx, record.spjId);
      }
      return record;
    });

    if (oldPhotoToDelete) {
      await this.mediaStorage.deleteImageIfLocal(oldPhotoToDelete);
    }
    return this.serializeFuel(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.fuelLog.findUnique({
      where: { id },
      include: { spj: { select: { id: true, spjCode: true, status: true } } },
    });
    if (!existing) throw new NotFoundException('Catatan BBM tidak ditemukan.');
    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Catatan BBM ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED sehingga tidak dapat dihapus.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.fuelLog.delete({ where: { id } });
      await this.syncSpjFuelChain(tx, existing.spjId);
    });

    if (existing.receiptPhotoUrl) {
      await this.mediaStorage.deleteImageIfLocal(existing.receiptPhotoUrl);
    }
    return { deleted: true, id };
  }
}
