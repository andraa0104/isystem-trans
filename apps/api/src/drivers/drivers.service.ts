import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDriverDto, UpdateDriverDto } from './dto/driver.dto';

const DRIVER_SELECT = {
  id: true,
  nik: true,
  name: true,
  position: true,
  baseSalary: true,
  phone: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  users: {
    select: {
      id: true,
      username: true,
      name: true,
      isActive: true,
      role: { select: { id: true, code: true, name: true } },
    },
  },
  primarySpjOrders: {
    where: { status: 'ON_TRIP' as const },
    select: { id: true, spjCode: true, destination: true },
    take: 1,
  },
  assistantSpjOrder: {
    where: { status: 'ON_TRIP' as const },
    select: { id: true, spjCode: true, destination: true },
    take: 1,
  },
  _count: {
    select: {
      primarySpjOrders: true,
      assistantSpjOrder: true,
    },
  },
} as const;

@Injectable()
export class DriversService {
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
        menu: { code: 'master_drivers' },
      },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException('Anda tidak memiliki hak akses untuk aksi ini pada Master Driver & Crew.');
    }
  }

  private serializeDriver(d: any) {
    const activeTrip = d.primarySpjOrders?.[0] ?? d.assistantSpjOrder?.[0] ?? null;
    const totalTrips = (d._count?.primarySpjOrders ?? 0) + (d._count?.assistantSpjOrder ?? 0);
    return {
      id: d.id,
      nik: d.nik,
      name: d.name,
      position: d.position,
      baseSalary: Number(d.baseSalary ?? 0),
      phone: d.phone,
      isActive: d.isActive,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      linkedUsers: d.users ?? [],
      activeTrip,
      totalTrips,
    };
  }

  async findAll() {
    const rows = await this.prisma.driver.findMany({
      orderBy: { nik: 'asc' },
      select: DRIVER_SELECT,
    });
    return rows.map((r) => this.serializeDriver(r));
  }

  async getNextNik() {
    const drivers = await this.prisma.driver.findMany({
      select: { nik: true },
    });

    let maxNum = 0;
    for (const d of drivers) {
      const match = d.nik.match(/(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    const nextNumber = maxNum + 1;
    const nextNik = `SJTK${String(nextNumber).padStart(4, '0')}`;
    return { nextNik };
  }

  async create(dto: CreateDriverDto) {
    const cleanNik = dto.nik.trim().toUpperCase();
    const existing = await this.prisma.driver.findUnique({
      where: { nik: cleanNik },
    });
    if (existing) {
      throw new ConflictException(`NIK "${cleanNik}" sudah terdaftar pada crew lain.`);
    }

    const created = await this.prisma.driver.create({
      data: {
        nik: cleanNik,
        name: dto.name.trim(),
        position: dto.position,
        baseSalary: dto.baseSalary ?? 0,
        phone: dto.phone?.trim() || null,
        isActive: dto.isActive ?? true,
      },
      select: DRIVER_SELECT,
    });

    return this.serializeDriver(created);
  }

  async update(id: number, dto: UpdateDriverDto) {
    const existing = await this.prisma.driver.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Data crew / driver tidak ditemukan.');
    }

    if (dto.nik !== undefined) {
      const cleanNik = dto.nik.trim().toUpperCase();
      const duplicate = await this.prisma.driver.findUnique({
        where: { nik: cleanNik },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(`NIK "${cleanNik}" sudah digunakan oleh crew lain.`);
      }
    }

    const data: Record<string, unknown> = {};
    if (dto.nik !== undefined) data.nik = dto.nik.trim().toUpperCase();
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.position !== undefined) data.position = dto.position;
    if (dto.baseSalary !== undefined) data.baseSalary = dto.baseSalary;
    if (dto.phone !== undefined) data.phone = dto.phone?.trim() || null;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.driver.update({
      where: { id },
      data,
      select: DRIVER_SELECT,
    });

    return this.serializeDriver(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.driver.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            primarySpjOrders: true,
            assistantSpjOrder: true,
            fuelLogs: true,
            allowanceLogs: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data crew / driver tidak ditemukan.');
    }

    const totalRelations =
      existing._count.primarySpjOrders +
      existing._count.assistantSpjOrder +
      existing._count.fuelLogs +
      existing._count.allowanceLogs;

    if (totalRelations > 0) {
      throw new BadRequestException(
        `Crew "${existing.name}" sudah memiliki riwayat transaksi SPJ/BBM. Nonaktifkan status crew agar histori tetap terjaga.`,
      );
    }

    await this.prisma.driver.delete({ where: { id } });
    return { deleted: true, id };
  }
}
