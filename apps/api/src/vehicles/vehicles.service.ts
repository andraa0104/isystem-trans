import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateVehicleDto, UpdateVehicleDto } from './dto/vehicle.dto';

const VEHICLE_SELECT = {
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
  currentFuelStock: true,
  currentFuelAvgPrice: true,
  lastLat: true,
  lastLng: true,
  lastSpeed: true,
  lastTrackedAt: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  spjOrders: {
    where: { status: 'ON_TRIP' as const },
    select: {
      id: true,
      spjCode: true,
      destination: true,
      driver: { select: { id: true, nik: true, name: true } },
    },
    take: 1,
  },
  _count: {
    select: {
      spjOrders: true,
      fuelLogs: true,
      vehicleServices: true,
    },
  },
} as const;

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}

  async verifyPermission(
    user: { userId?: number; role?: string } | undefined,
    action: 'canView' | 'canCreate' | 'canEdit' | 'canDelete',
  ) {
    if (!user?.userId) {
      throw new ForbiddenException('Sesi pengguna tidak valid.');
    }
    if (user.role === 'SUPER_ADMIN') return;

    const perm = await this.prisma.userMenuPermission.findFirst({
      where: {
        userId: user.userId,
        menu: { code: 'master_vehicles' },
      },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada Master Kendaraan.',
      );
    }
  }

  private serializeVehicle(v: any) {
    const activeTrip = v.spjOrders?.[0] ?? null;
    const currentFuelStock = Number(v.currentFuelStock ?? 0);
    const currentFuelAvgPrice = Number(v.currentFuelAvgPrice ?? 0);
    return {
      id: v.id,
      vehicleCode: v.vehicleCode,
      plateNumber: v.plateNumber,
      vehicleType: v.vehicleType,
      brand: v.brand ?? null,
      model: v.model ?? null,
      engineType: v.engineType ?? 'DIESEL',
      acquisitionYear: v.acquisitionYear,
      acquisitionDate: v.acquisitionDate
        ? new Date(v.acquisitionDate).toISOString().slice(0, 10)
        : null,
      productionDate: v.productionDate
        ? new Date(v.productionDate).toISOString().slice(0, 10)
        : null,
      currentKm: v.currentKm ?? 0,
      currentFuelStock,
      currentFuelAvgPrice,
      fuelValueRp: Math.round(currentFuelStock * currentFuelAvgPrice),
      lastLat: v.lastLat !== null && v.lastLat !== undefined ? Number(v.lastLat) : null,
      lastLng: v.lastLng !== null && v.lastLng !== undefined ? Number(v.lastLng) : null,
      lastSpeed: v.lastSpeed !== null && v.lastSpeed !== undefined ? Number(v.lastSpeed) : null,
      lastTrackedAt: v.lastTrackedAt,
      isActive: v.isActive,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
      activeTrip,
      totalTrips: v._count?.spjOrders ?? 0,
      totalServices: v._count?.vehicleServices ?? 0,
    };
  }

  async findAll() {
    const rows = await this.prisma.vehicle.findMany({
      orderBy: { vehicleCode: 'asc' },
      select: VEHICLE_SELECT,
    });
    return rows.map((r) => this.serializeVehicle(r));
  }

  async getNextCode() {
    const vehicles = await this.prisma.vehicle.findMany({
      select: { vehicleCode: true },
    });

    let maxNum = 0;
    for (const v of vehicles) {
      const match = v.vehicleCode.match(/(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    const nextCode = `SJTV${String(maxNum + 1).padStart(4, '0')}`;
    return { nextCode };
  }

  /** Sesuai PRD 03 section 5.1: GET /api/v1/vehicles/:id/next-spj-defaults */
  async getNextSpjDefaults(id: number) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id },
      select: {
        id: true,
        vehicleCode: true,
        plateNumber: true,
        vehicleType: true,
        currentKm: true,
        currentFuelStock: true,
        currentFuelAvgPrice: true,
        isActive: true,
      },
    });

    if (!vehicle) {
      throw new NotFoundException('Kendaraan tidak ditemukan.');
    }

    return {
      vehicleId: vehicle.id,
      vehicleCode: vehicle.vehicleCode,
      plateNumber: vehicle.plateNumber,
      vehicleType: vehicle.vehicleType,
      isActive: vehicle.isActive,
      kmInitial: vehicle.currentKm,
      fuelStockInitial: Number(vehicle.currentFuelStock ?? 0),
      fuelPriceInitial: Number(vehicle.currentFuelAvgPrice ?? 0),
    };
  }

  async create(dto: CreateVehicleDto) {
    const cleanCode = dto.vehicleCode.trim().toUpperCase();
    const cleanPlate = dto.plateNumber.trim().toUpperCase().replace(/\s+/g, ' ');

    const [dupCode, dupPlate] = await Promise.all([
      this.prisma.vehicle.findUnique({ where: { vehicleCode: cleanCode } }),
      this.prisma.vehicle.findUnique({ where: { plateNumber: cleanPlate } }),
    ]);

    if (dupCode) {
      throw new ConflictException(`Kode kendaraan "${cleanCode}" sudah terdaftar.`);
    }
    if (dupPlate) {
      throw new ConflictException(`Plat nomor "${cleanPlate}" sudah terdaftar pada unit lain.`);
    }

    const parsedAcqDate = dto.acquisitionDate ? new Date(dto.acquisitionDate) : null;
    const parsedProdDate = dto.productionDate ? new Date(dto.productionDate) : null;
    const derivedAcqYear = parsedAcqDate
      ? parsedAcqDate.getUTCFullYear()
      : (dto.acquisitionYear ?? null);

    const created = await this.prisma.vehicle.create({
      data: {
        vehicleCode: cleanCode,
        plateNumber: cleanPlate,
        vehicleType: dto.vehicleType.trim().toUpperCase(),
        brand: dto.brand?.trim() || null,
        model: dto.model?.trim() || null,
        engineType: dto.engineType ?? 'DIESEL',
        acquisitionYear: derivedAcqYear,
        acquisitionDate: parsedAcqDate,
        productionDate: parsedProdDate,
        currentKm: dto.currentKm ?? 0,
        currentFuelStock: dto.currentFuelStock ?? 0,
        currentFuelAvgPrice: dto.currentFuelAvgPrice ?? 0,
        isActive: dto.isActive ?? true,
      },
      select: VEHICLE_SELECT,
    });

    return this.serializeVehicle(created);
  }

  async update(id: number, dto: UpdateVehicleDto) {
    const existing = await this.prisma.vehicle.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Data kendaraan tidak ditemukan.');
    }

    if (dto.vehicleCode !== undefined) {
      const cleanCode = dto.vehicleCode.trim().toUpperCase();
      const dupCode = await this.prisma.vehicle.findUnique({
        where: { vehicleCode: cleanCode },
      });
      if (dupCode && dupCode.id !== id) {
        throw new ConflictException(`Kode kendaraan "${cleanCode}" sudah digunakan unit lain.`);
      }
    }

    if (dto.plateNumber !== undefined) {
      const cleanPlate = dto.plateNumber.trim().toUpperCase().replace(/\s+/g, ' ');
      const dupPlate = await this.prisma.vehicle.findUnique({
        where: { plateNumber: cleanPlate },
      });
      if (dupPlate && dupPlate.id !== id) {
        throw new ConflictException(`Plat nomor "${cleanPlate}" sudah digunakan unit lain.`);
      }
    }

    const data: Record<string, unknown> = {};
    if (dto.vehicleCode !== undefined) data.vehicleCode = dto.vehicleCode.trim().toUpperCase();
    if (dto.plateNumber !== undefined) {
      data.plateNumber = dto.plateNumber.trim().toUpperCase().replace(/\s+/g, ' ');
    }
    if (dto.vehicleType !== undefined) data.vehicleType = dto.vehicleType.trim().toUpperCase();
    if (dto.brand !== undefined) data.brand = dto.brand?.trim() || null;
    if (dto.model !== undefined) data.model = dto.model?.trim() || null;
    if (dto.engineType !== undefined) data.engineType = dto.engineType;
    if (dto.acquisitionDate !== undefined) {
      const parsedAcqDate = dto.acquisitionDate ? new Date(dto.acquisitionDate) : null;
      data.acquisitionDate = parsedAcqDate;
      data.acquisitionYear = parsedAcqDate
        ? parsedAcqDate.getUTCFullYear()
        : (dto.acquisitionYear ?? null);
    } else if (dto.acquisitionYear !== undefined) {
      data.acquisitionYear = dto.acquisitionYear;
    }
    if (dto.productionDate !== undefined) {
      data.productionDate = dto.productionDate ? new Date(dto.productionDate) : null;
    }
    if (dto.currentKm !== undefined) data.currentKm = dto.currentKm;
    if (dto.currentFuelStock !== undefined) data.currentFuelStock = dto.currentFuelStock;
    if (dto.currentFuelAvgPrice !== undefined) data.currentFuelAvgPrice = dto.currentFuelAvgPrice;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.vehicle.update({
      where: { id },
      data,
      select: VEHICLE_SELECT,
    });

    return this.serializeVehicle(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.vehicle.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            spjOrders: true,
            fuelLogs: true,
            vehicleServices: true,
            gpsTracks: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data kendaraan tidak ditemukan.');
    }

    const totalRelations =
      existing._count.spjOrders +
      existing._count.fuelLogs +
      existing._count.vehicleServices +
      existing._count.gpsTracks;

    if (totalRelations > 0) {
      throw new BadRequestException(
        `Kendaraan "${existing.plateNumber}" sudah memiliki histori SPJ/BBM/Service. Nonaktifkan status kendaraan agar integritas histori tetap terjaga.`,
      );
    }

    await this.prisma.vehicle.delete({ where: { id } });
    return { deleted: true, id };
  }
}
