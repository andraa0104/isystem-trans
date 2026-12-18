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
  CreateTripExpenseDto,
  UpdateTripExpenseDto,
} from './dto/expense.dto';

const EXPENSE_INCLUDE = {
  spj: {
    select: {
      id: true,
      spjNumber: true,
      spjCode: true,
      spjDate: true,
      customerName: true,
      destination: true,
      status: true,
      cashAdvanceRp: true,
      vehicle: {
        select: {
          id: true,
          vehicleCode: true,
          plateNumber: true,
          vehicleType: true,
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
export class ExpensesService {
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
        menu: { code: 'trip_expenses' },
      },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada Biaya Perjalanan.',
      );
    }
  }

  private serializeExpense(row: any) {
    return {
      id: row.id,
      spjId: row.spjId,
      expenseDate: row.expenseDate,
      expenseGroup: row.expenseGroup,
      description: row.description,
      receiptNumber: row.receiptNumber,
      amountRp: Number(row.amountRp ?? 0),
      receiptPhotoUrl: row.receiptPhotoUrl,
      lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
      lng: row.lng !== null && row.lng !== undefined ? Number(row.lng) : null,
      createdAt: row.createdAt,
      spj: row.spj
        ? {
            id: row.spj.id,
            spjNumber: row.spj.spjNumber,
            spjCode: row.spj.spjCode,
            spjDate: row.spj.spjDate,
            customerName: row.spj.customerName,
            destination: row.spj.destination,
            status: row.spj.status,
            cashAdvanceRp: Number(row.spj.cashAdvanceRp ?? 0),
            vehicle: row.spj.vehicle,
            driver: row.spj.driver,
          }
        : null,
      creator: row.creator,
      isLockedByClosedSpj: row.spj?.status === 'CLOSED',
    };
  }

  /**
   * Menjaga sinkronisasi `spj_orders.total_other_expense_rp` dan `balance_difference_rp`
   * sesuai aturan 5 kolom Form Dinas pada PRD 01 Section 2.4.
   */
  private async syncSpjExpenseTotals(
    tx: Prisma.TransactionClient,
    spjId: number,
  ) {
    const [agg, spj] = await Promise.all([
      tx.tripExpense.aggregate({
        where: { spjId },
        _sum: { amountRp: true },
      }),
      tx.spjOrder.findUnique({
        where: { id: spjId },
        select: {
          cashAdvanceRp: true,
          totalFuelRp: true,
          totalAllowanceRp: true,
          totalServiceRp: true,
        },
      }),
    ]);

    if (!spj) return;

    const totalOtherExpenseRp = Number(agg._sum.amountRp ?? 0);
    const totalExpensesRp =
      Number(spj.totalFuelRp ?? 0) +
      Number(spj.totalAllowanceRp ?? 0) +
      totalOtherExpenseRp +
      Number(spj.totalServiceRp ?? 0);
    const balanceDifferenceRp = Number(spj.cashAdvanceRp ?? 0) - totalExpensesRp;

    await tx.spjOrder.update({
      where: { id: spjId },
      data: {
        totalOtherExpenseRp,
        balanceDifferenceRp,
      },
    });
  }

  async findAll() {
    const rows = await this.prisma.tripExpense.findMany({
      orderBy: [{ expenseDate: 'desc' }, { id: 'desc' }],
      include: EXPENSE_INCLUDE,
    });
    return rows.map((r) => this.serializeExpense(r));
  }

  async getFormOptions() {
    const allSpjs = await this.prisma.spjOrder.findMany({
      orderBy: { spjNumber: 'desc' },
      select: {
        id: true,
        spjNumber: true,
        spjCode: true,
        spjDate: true,
        departDate: true,
        customerName: true,
        destination: true,
        status: true,
        cashAdvanceRp: true,
        vehicle: {
          select: {
            id: true,
            vehicleCode: true,
            plateNumber: true,
            vehicleType: true,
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
      },
    });

    const serialized = allSpjs.map((s) => ({
      ...s,
      cashAdvanceRp: Number(s.cashAdvanceRp ?? 0),
    }));

    return {
      openSpjs: serialized.filter((s) => s.status !== 'CLOSED'),
      allSpjs: serialized,
    };
  }

  async create(
    userId: number,
    dto: CreateTripExpenseDto,
    receiptFile?: Express.Multer.File,
  ) {
    const spj = await this.prisma.spjOrder.findUnique({
      where: { id: dto.spjId },
    });

    if (!spj) {
      throw new NotFoundException('Dokumen SPJ tidak ditemukan.');
    }

    if (spj.status === 'CLOSED') {
      throw new BadRequestException(
        `SPJ ${spj.spjCode} sudah berstatus CLOSED (terkunci permanen) sehingga tidak dapat ditambahkan biaya perjalanan baru.`,
      );
    }

    let receiptPhotoUrl: string | null = null;
    if (receiptFile) {
      receiptPhotoUrl = await this.mediaStorage.saveCompressedImage(
        receiptFile,
        'expenses',
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const record = await tx.tripExpense.create({
        data: {
          spjId: dto.spjId,
          expenseDate: new Date(dto.expenseDate),
          expenseGroup: dto.expenseGroup,
          description: dto.description.trim(),
          receiptNumber: dto.receiptNumber?.trim() || null,
          amountRp: dto.amountRp,
          receiptPhotoUrl,
          lat: dto.lat ?? null,
          lng: dto.lng ?? null,
          createdBy: userId,
        },
        include: EXPENSE_INCLUDE,
      });

      await this.syncSpjExpenseTotals(tx, record.spjId);
      return record;
    });

    return this.serializeExpense(created);
  }

  async update(
    id: number,
    dto: UpdateTripExpenseDto,
    receiptFile?: Express.Multer.File,
  ) {
    const existing = await this.prisma.tripExpense.findUnique({
      where: { id },
      include: {
        spj: { select: { id: true, spjCode: true, status: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data biaya perjalanan tidak ditemukan.');
    }

    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Biaya perjalanan ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED (terkunci permanen).`,
      );
    }

    if (dto.spjId !== undefined && dto.spjId !== existing.spjId) {
      const targetSpj = await this.prisma.spjOrder.findUnique({
        where: { id: dto.spjId },
      });
      if (!targetSpj) {
        throw new NotFoundException('Dokumen SPJ tujuan tidak ditemukan.');
      }
      if (targetSpj.status === 'CLOSED') {
        throw new BadRequestException(
          `Tidak dapat memindahkan biaya perjalanan ke SPJ ${targetSpj.spjCode} yang sudah CLOSED.`,
        );
      }
    }

    let nextPhotoUrl = existing.receiptPhotoUrl;
    let oldPhotoToDelete: string | null = null;

    if (receiptFile) {
      nextPhotoUrl = await this.mediaStorage.saveCompressedImage(
        receiptFile,
        'expenses',
      );
      oldPhotoToDelete = existing.receiptPhotoUrl;
    } else if (dto.removePhoto) {
      nextPhotoUrl = null;
      oldPhotoToDelete = existing.receiptPhotoUrl;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.tripExpense.update({
        where: { id },
        data: {
          ...(dto.spjId !== undefined ? { spjId: dto.spjId } : {}),
          ...(dto.expenseDate !== undefined
            ? { expenseDate: new Date(dto.expenseDate) }
            : {}),
          ...(dto.expenseGroup !== undefined
            ? { expenseGroup: dto.expenseGroup }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.receiptNumber !== undefined
            ? { receiptNumber: dto.receiptNumber?.trim() || null }
            : {}),
          ...(dto.amountRp !== undefined ? { amountRp: dto.amountRp } : {}),
          ...(dto.lat !== undefined ? { lat: dto.lat } : {}),
          ...(dto.lng !== undefined ? { lng: dto.lng } : {}),
          receiptPhotoUrl: nextPhotoUrl,
        },
        include: EXPENSE_INCLUDE,
      });

      await this.syncSpjExpenseTotals(tx, existing.spjId);
      if (record.spjId !== existing.spjId) {
        await this.syncSpjExpenseTotals(tx, record.spjId);
      }

      return record;
    });

    if (oldPhotoToDelete) {
      await this.mediaStorage.deleteImageIfLocal(oldPhotoToDelete);
    }

    return this.serializeExpense(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.tripExpense.findUnique({
      where: { id },
      include: {
        spj: { select: { id: true, spjCode: true, status: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data biaya perjalanan tidak ditemukan.');
    }

    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Biaya perjalanan ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED sehingga tidak dapat dihapus.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.tripExpense.delete({ where: { id } });
      await this.syncSpjExpenseTotals(tx, existing.spjId);
    });

    if (existing.receiptPhotoUrl) {
      await this.mediaStorage.deleteImageIfLocal(existing.receiptPhotoUrl);
    }

    return { deleted: true, id };
  }
}
