import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MediaStorageService } from '../media/media-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateVehicleServiceDto,
  UpdateVehicleServiceDto,
} from './dto/service.dto';

const SERVICE_INCLUDE = {
  vehicle: {
    select: {
      id: true,
      vehicleCode: true,
      plateNumber: true,
      vehicleType: true,
      brand: true,
      model: true,
      engineType: true,
      currentKm: true,
    },
  },
  driver: {
    select: {
      id: true,
      nik: true,
      name: true,
      position: true,
    },
  },
  spj: {
    select: {
      id: true,
      spjCode: true,
      destination: true,
      status: true,
    },
  },
  creator: {
    select: {
      id: true,
      name: true,
      username: true,
    },
  },
} as const;

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaStorage: MediaStorageService,
  ) {}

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
        menu: { code: 'service_history' },
      },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada Riwayat Service.',
      );
    }
  }

  private normalizeParts(
    raw: unknown,
  ): Array<{ name: string; action: 'GANTI' | 'PERBAIKI' }> | null {
    if (raw === undefined || raw === null || raw === '') return null;
    let parsed: unknown = raw;
    if (typeof raw === 'string') {
      try {
        parsed = JSON.parse(raw);
      } catch {
        return null;
      }
    }
    if (!Array.isArray(parsed)) return null;
    const cleaned = parsed
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const name = String((item as any).name ?? '').trim();
        if (!name) return null;
        const action = (item as any).action === 'PERBAIKI' ? 'PERBAIKI' : 'GANTI';
        return { name: name.slice(0, 100), action } as {
          name: string;
          action: 'GANTI' | 'PERBAIKI';
        };
      })
      .filter((x): x is { name: string; action: 'GANTI' | 'PERBAIKI' } => x !== null);
    return cleaned.length > 0 ? cleaned : null;
  }

  private serializeService(row: any) {
    return {
      id: row.id,
      spjId: row.spjId,
      vehicleId: row.vehicleId,
      driverId: row.driverId,
      serviceDate: row.serviceDate,
      odometerKm: row.odometerKm,
      description: row.description,
      replacedParts: Array.isArray(row.replacedParts) ? row.replacedParts : [],
      workshopName: row.workshopName,
      invoiceNumber: row.invoiceNumber,
      amountRp: Number(row.amountRp ?? 0),
      invoicePhotoUrl: row.invoicePhotoUrl,
      createdAt: row.createdAt,
      vehicle: row.vehicle,
      driver: row.driver,
      spj: row.spj,
      creator: row.creator,
      isInTrip: row.spjId !== null,
      isLockedByClosedSpj: row.spj?.status === 'CLOSED',
    };
  }

  /**
   * Menjaga sinkronisasi `spj_orders.total_service_rp` (yang masuk ke kolom LAIN_LAIN pada Form Dinas)
   */
  private async syncSpjServiceTotal(
    tx: Prisma.TransactionClient,
    spjId: number | null | undefined,
  ) {
    if (!spjId) return;
    const agg = await tx.vehicleService.aggregate({
      where: { spjId },
      _sum: { amountRp: true },
    });
    await tx.spjOrder.update({
      where: { id: spjId },
      data: {
        totalServiceRp: agg._sum.amountRp ?? 0,
      },
    });
  }

  async findAll() {
    const rows = await this.prisma.vehicleService.findMany({
      orderBy: [{ serviceDate: 'desc' }, { id: 'desc' }],
      include: SERVICE_INCLUDE,
    });
    return rows.map((r) => this.serializeService(r));
  }

  async getFormOptions() {
    const [vehicles, drivers, openSpjs] = await Promise.all([
      this.prisma.vehicle.findMany({
        orderBy: { vehicleCode: 'asc' },
        select: {
          id: true,
          vehicleCode: true,
          plateNumber: true,
          vehicleType: true,
          brand: true,
          model: true,
          engineType: true,
          currentKm: true,
          isActive: true,
        },
      }),
      this.prisma.driver.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          nik: true,
          name: true,
          position: true,
        },
      }),
      this.prisma.spjOrder.findMany({
        where: {
          status: { not: 'CLOSED' },
        },
        orderBy: { spjNumber: 'desc' },
        select: {
          id: true,
          spjCode: true,
          destination: true,
          status: true,
          vehicleId: true,
          driverId: true,
        },
      }),
    ]);

    return { vehicles, drivers, openSpjs };
  }

  async create(
    userId: number,
    dto: CreateVehicleServiceDto,
    invoiceFile?: Express.Multer.File,
  ) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: dto.vehicleId },
    });
    if (!vehicle) {
      throw new NotFoundException('Kendaraan tidak ditemukan.');
    }

    if (dto.spjId) {
      const spj = await this.prisma.spjOrder.findUnique({
        where: { id: dto.spjId },
      });
      if (!spj) {
        throw new NotFoundException('Dokumen SPJ tidak ditemukan.');
      }
      if (spj.status === 'CLOSED') {
        throw new BadRequestException(
          `SPJ ${spj.spjCode} sudah berstatus CLOSED (terkunci) sehingga tidak dapat ditambahkan biaya service baru.`,
        );
      }
    }

    let invoicePhotoUrl: string | null = null;
    if (invoiceFile) {
      invoicePhotoUrl = await this.mediaStorage.saveCompressedImage(
        invoiceFile,
        'services',
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const record = await tx.vehicleService.create({
        data: {
          vehicleId: dto.vehicleId,
          spjId: dto.spjId ?? null,
          driverId: dto.driverId ?? null,
          serviceDate: new Date(dto.serviceDate),
          odometerKm: dto.odometerKm ?? null,
          description: dto.description.trim(),
          replacedParts: this.normalizeParts(dto.replacedParts) ?? Prisma.JsonNull,
          workshopName: dto.workshopName?.trim() || null,
          invoiceNumber: dto.invoiceNumber?.trim() || null,
          amountRp: dto.amountRp,
          invoicePhotoUrl,
          createdBy: userId,
        },
        include: SERVICE_INCLUDE,
      });

      if (record.spjId) {
        await this.syncSpjServiceTotal(tx, record.spjId);
      }

      return record;
    });

    return this.serializeService(created);
  }

  async update(
    id: number,
    dto: UpdateVehicleServiceDto,
    invoiceFile?: Express.Multer.File,
  ) {
    const existing = await this.prisma.vehicleService.findUnique({
      where: { id },
      include: { spj: { select: { id: true, spjCode: true, status: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Data riwayat service tidak ditemukan.');
    }

    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Riwayat service ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED (terkunci permanen).`,
      );
    }

    if (dto.spjId) {
      const targetSpj = await this.prisma.spjOrder.findUnique({
        where: { id: dto.spjId },
      });
      if (!targetSpj) {
        throw new NotFoundException('Dokumen SPJ tujuan tidak ditemukan.');
      }
      if (targetSpj.status === 'CLOSED') {
        throw new BadRequestException(
          `Tidak dapat menautkan service ke SPJ ${targetSpj.spjCode} yang sudah CLOSED.`,
        );
      }
    }

    let nextPhotoUrl = existing.invoicePhotoUrl;
    let oldPhotoToDelete: string | null = null;

    if (invoiceFile) {
      nextPhotoUrl = await this.mediaStorage.saveCompressedImage(
        invoiceFile,
        'services',
      );
      oldPhotoToDelete = existing.invoicePhotoUrl;
    } else if (dto.removePhoto) {
      nextPhotoUrl = null;
      oldPhotoToDelete = existing.invoicePhotoUrl;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.vehicleService.update({
        where: { id },
        data: {
          ...(dto.vehicleId !== undefined ? { vehicleId: dto.vehicleId } : {}),
          ...(dto.spjId !== undefined ? { spjId: dto.spjId } : {}),
          ...(dto.driverId !== undefined ? { driverId: dto.driverId } : {}),
          ...(dto.serviceDate !== undefined
            ? { serviceDate: new Date(dto.serviceDate) }
            : {}),
          ...(dto.odometerKm !== undefined ? { odometerKm: dto.odometerKm } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.replacedParts !== undefined
            ? {
                replacedParts:
                  this.normalizeParts(dto.replacedParts) ?? Prisma.JsonNull,
              }
            : {}),
          ...(dto.workshopName !== undefined
            ? { workshopName: dto.workshopName?.trim() || null }
            : {}),
          ...(dto.invoiceNumber !== undefined
            ? { invoiceNumber: dto.invoiceNumber?.trim() || null }
            : {}),
          ...(dto.amountRp !== undefined ? { amountRp: dto.amountRp } : {}),
          invoicePhotoUrl: nextPhotoUrl,
        },
        include: SERVICE_INCLUDE,
      });

      if (existing.spjId) {
        await this.syncSpjServiceTotal(tx, existing.spjId);
      }
      if (record.spjId && record.spjId !== existing.spjId) {
        await this.syncSpjServiceTotal(tx, record.spjId);
      }

      return record;
    });

    if (oldPhotoToDelete) {
      await this.mediaStorage.deleteImageIfLocal(oldPhotoToDelete);
    }

    return this.serializeService(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.vehicleService.findUnique({
      where: { id },
      include: { spj: { select: { id: true, spjCode: true, status: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Data riwayat service tidak ditemukan.');
    }

    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Riwayat service ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED sehingga tidak dapat dihapus.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.vehicleService.delete({ where: { id } });
      if (existing.spjId) {
        await this.syncSpjServiceTotal(tx, existing.spjId);
      }
    });

    if (existing.invoicePhotoUrl) {
      await this.mediaStorage.deleteImageIfLocal(existing.invoicePhotoUrl);
    }

    return { deleted: true, id };
  }
}
