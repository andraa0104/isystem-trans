import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DriverPosition, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAllowanceLogDto,
  GenerateSpjAllowancesDto,
  UpdateAllowanceLogDto,
} from './dto/allowance.dto';

const DEFAULT_MEAL_PER_DAY = 75000;
const DEFAULT_POCKET_PER_DAY = 50000;

const ALLOWANCE_INCLUDE = {
  spj: {
    select: {
      id: true,
      spjNumber: true,
      spjCode: true,
      spjDate: true,
      departDate: true,
      arrivalDate: true,
      estDays: true,
      actualDays: true,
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
    },
  },
  driver: {
    select: {
      id: true,
      nik: true,
      name: true,
      position: true,
      phone: true,
    },
  },
} as const;

@Injectable()
export class AllowancesService {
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
        menu: { code: 'allowance_calc' },
      },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada modul Uang Dinas.',
      );
    }
  }

  /**
   * Menghitung saran hari aktual sesuai PRD 01 Section 2.2:
   * actual_days = max(1, DATEDIFF(arrival_date, depart_date) + 1)
   */
  private computeSuggestedActualDays(spj: {
    departDate: Date;
    arrivalDate: Date | null;
    actualDays: number;
    estDays: number;
  }): number {
    if (spj.actualDays && spj.actualDays > 0) {
      return spj.actualDays;
    }
    if (spj.arrivalDate) {
      const depart = new Date(spj.departDate);
      const arrival = new Date(spj.arrivalDate);
      const diffMs = arrival.getTime() - depart.getTime();
      const diffDays = Math.floor(diffMs / 86_400_000) + 1;
      return Math.max(1, diffDays);
    }
    return Math.max(1, spj.estDays || 1);
  }

  private serializeAllowance(row: any) {
    return {
      id: row.id,
      spjId: row.spjId,
      driverId: row.driverId,
      roleType: row.roleType,
      daysData: Number(row.daysData ?? 1),
      daysActual: Number(row.daysActual ?? 1),
      mealAllowancePerDay: Number(row.mealAllowancePerDay ?? DEFAULT_MEAL_PER_DAY),
      totalMealRp: Number(row.totalMealRp ?? 0),
      pocketMoneyPerDay: Number(row.pocketMoneyPerDay ?? DEFAULT_POCKET_PER_DAY),
      totalPocketMoneyRp: Number(row.totalPocketMoneyRp ?? 0),
      totalAllowanceRp: Number(row.totalAllowanceRp ?? 0),
      createdAt: row.createdAt,
      driver: row.driver,
      spj: row.spj
        ? {
            id: row.spj.id,
            spjNumber: row.spj.spjNumber,
            spjCode: row.spj.spjCode,
            spjDate: row.spj.spjDate,
            departDate: row.spj.departDate,
            arrivalDate: row.spj.arrivalDate,
            estDays: row.spj.estDays,
            actualDays: row.spj.actualDays,
            customerName: row.spj.customerName,
            destination: row.spj.destination,
            status: row.spj.status,
            cashAdvanceRp: Number(row.spj.cashAdvanceRp ?? 0),
            vehicle: row.spj.vehicle,
          }
        : null,
      isLockedByClosedSpj: row.spj?.status === 'CLOSED',
    };
  }

  /**
   * Menjaga sinkronisasi `spj_orders.total_allowance_rp` dan `balance_difference_rp`
   * sesuai aturan Form Dinas PRD 01 Section 2.3 & 2.4.
   */
  private async syncSpjAllowanceTotals(
    tx: Prisma.TransactionClient,
    spjId: number,
    overrideActualDays?: number,
  ) {
    const [agg, spj] = await Promise.all([
      tx.allowanceLog.aggregate({
        where: { spjId },
        _sum: { totalAllowanceRp: true },
      }),
      tx.spjOrder.findUnique({
        where: { id: spjId },
        select: {
          cashAdvanceRp: true,
          totalFuelRp: true,
          totalOtherExpenseRp: true,
          totalServiceRp: true,
        },
      }),
    ]);

    if (!spj) return;

    const totalAllowanceRp = Number(agg._sum.totalAllowanceRp ?? 0);
    const totalExpensesRp =
      Number(spj.totalFuelRp ?? 0) +
      totalAllowanceRp +
      Number(spj.totalOtherExpenseRp ?? 0) +
      Number(spj.totalServiceRp ?? 0);
    const balanceDifferenceRp = Number(spj.cashAdvanceRp ?? 0) - totalExpensesRp;

    await tx.spjOrder.update({
      where: { id: spjId },
      data: {
        totalAllowanceRp,
        balanceDifferenceRp,
        ...(overrideActualDays !== undefined
          ? { actualDays: overrideActualDays }
          : {}),
      },
    });
  }

  async findAll() {
    const rows = await this.prisma.allowanceLog.findMany({
      orderBy: [
        { spj: { spjNumber: 'desc' } },
        { roleType: 'asc' },
        { id: 'asc' },
      ],
      include: ALLOWANCE_INCLUDE,
    });
    return rows.map((r) => this.serializeAllowance(r));
  }

  async getFormOptions() {
    const [allSpjs, drivers] = await Promise.all([
      this.prisma.spjOrder.findMany({
        orderBy: { spjNumber: 'desc' },
        select: {
          id: true,
          spjNumber: true,
          spjCode: true,
          spjDate: true,
          departDate: true,
          arrivalDate: true,
          estDays: true,
          actualDays: true,
          customerName: true,
          destination: true,
          status: true,
          cashAdvanceRp: true,
          totalAllowanceRp: true,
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
          assistantDriver: {
            select: {
              id: true,
              nik: true,
              name: true,
              position: true,
            },
          },
          _count: {
            select: { allowanceLogs: true },
          },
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
          phone: true,
        },
      }),
    ]);

    const serializedSpjs = allSpjs.map((s) => ({
      id: s.id,
      spjNumber: s.spjNumber,
      spjCode: s.spjCode,
      spjDate: s.spjDate,
      departDate: s.departDate,
      arrivalDate: s.arrivalDate,
      estDays: s.estDays,
      actualDays: s.actualDays,
      suggestedActualDays: this.computeSuggestedActualDays(s),
      customerName: s.customerName,
      destination: s.destination,
      status: s.status,
      cashAdvanceRp: Number(s.cashAdvanceRp ?? 0),
      totalAllowanceRp: Number(s.totalAllowanceRp ?? 0),
      allowanceCount: s._count.allowanceLogs,
      vehicle: s.vehicle,
      driver: s.driver,
      assistantDriver: s.assistantDriver,
    }));

    return {
      openSpjs: serializedSpjs.filter((s) => s.status !== 'CLOSED'),
      allSpjs: serializedSpjs,
      drivers,
      defaults: {
        mealAllowancePerDay: DEFAULT_MEAL_PER_DAY,
        pocketMoneyPerDay: DEFAULT_POCKET_PER_DAY,
      },
    };
  }

  /**
   * POST /api/v1/allowances/generate/:spjId
   * Menghitung & menghasilkan otomatis Uang Makan + Uang Saku untuk Driver Utama
   * dan Asisten Driver (bila ditugaskan pada SPJ) sesuai PRD 01 Section 2.3 & PRD 03 Section 5.3.
   */
  async generateForSpj(spjId: number, dto: GenerateSpjAllowancesDto) {
    const spj = await this.prisma.spjOrder.findUnique({
      where: { id: spjId },
    });

    if (!spj) {
      throw new NotFoundException('Dokumen SPJ tidak ditemukan.');
    }

    if (spj.status === 'CLOSED') {
      throw new BadRequestException(
        `SPJ ${spj.spjCode} sudah berstatus CLOSED (terkunci permanen) sehingga perhitungan Uang Dinas tidak dapat diubah.`,
      );
    }

    const daysActual =
      dto.daysActual ?? this.computeSuggestedActualDays(spj);
    const daysData = Math.max(1, spj.estDays || daysActual);

    const driverMealRate =
      dto.driverMealPerDay ?? dto.mealAllowancePerDay ?? DEFAULT_MEAL_PER_DAY;
    const driverPocketRate =
      dto.driverPocketPerDay ??
      dto.pocketMoneyPerDay ??
      DEFAULT_POCKET_PER_DAY;

    const assistantMealRate =
      dto.assistantMealPerDay ??
      dto.mealAllowancePerDay ??
      DEFAULT_MEAL_PER_DAY;
    const assistantPocketRate =
      dto.assistantPocketPerDay ??
      dto.pocketMoneyPerDay ??
      DEFAULT_POCKET_PER_DAY;

    const crewPlan: Array<{
      driverId: number;
      roleType: DriverPosition;
      mealRate: number;
      pocketRate: number;
    }> = [
      {
        driverId: spj.driverId,
        roleType: DriverPosition.DRIVER,
        mealRate: driverMealRate,
        pocketRate: driverPocketRate,
      },
    ];

    if (spj.assistantDriverId) {
      crewPlan.push({
        driverId: spj.assistantDriverId,
        roleType: DriverPosition.ASISTEN_DRIVER,
        mealRate: assistantMealRate,
        pocketRate: assistantPocketRate,
      });
    }

    const generated = await this.prisma.$transaction(async (tx) => {
      await tx.allowanceLog.deleteMany({ where: { spjId } });

      const createdRows: any[] = [];
      for (const c of crewPlan) {
        const totalMealRp = daysActual * c.mealRate;
        const totalPocketMoneyRp = daysActual * c.pocketRate;
        const totalAllowanceRp = totalMealRp + totalPocketMoneyRp;

        const row = await tx.allowanceLog.create({
          data: {
            spjId,
            driverId: c.driverId,
            roleType: c.roleType,
            daysData,
            daysActual,
            mealAllowancePerDay: c.mealRate,
            totalMealRp,
            pocketMoneyPerDay: c.pocketRate,
            totalPocketMoneyRp,
            totalAllowanceRp,
          },
          include: ALLOWANCE_INCLUDE,
        });
        createdRows.push(row);
      }

      await this.syncSpjAllowanceTotals(tx, spjId, daysActual);
      return createdRows;
    });

    return generated.map((r) => this.serializeAllowance(r));
  }

  /**
   * Menambah atau memperbarui perhitungan Uang Dinas untuk 1 personel crew pada suatu SPJ
   */
  async create(dto: CreateAllowanceLogDto) {
    const [spj, driver] = await Promise.all([
      this.prisma.spjOrder.findUnique({ where: { id: dto.spjId } }),
      this.prisma.driver.findUnique({ where: { id: dto.driverId } }),
    ]);

    if (!spj) {
      throw new NotFoundException('Dokumen SPJ tidak ditemukan.');
    }
    if (spj.status === 'CLOSED') {
      throw new BadRequestException(
        `SPJ ${spj.spjCode} sudah CLOSED dan terkunci permanen.`,
      );
    }
    if (!driver) {
      throw new NotFoundException('Data personel crew tidak ditemukan.');
    }

    const daysData = dto.daysData ?? Math.max(1, spj.estDays || dto.daysActual);
    const totalMealRp = dto.daysActual * dto.mealAllowancePerDay;
    const totalPocketMoneyRp = dto.daysActual * dto.pocketMoneyPerDay;
    const totalAllowanceRp = totalMealRp + totalPocketMoneyRp;

    const saved = await this.prisma.$transaction(async (tx) => {
      const existingSameCrew = await tx.allowanceLog.findFirst({
        where: {
          spjId: dto.spjId,
          driverId: dto.driverId,
          roleType: dto.roleType,
        },
      });

      const record = existingSameCrew
        ? await tx.allowanceLog.update({
            where: { id: existingSameCrew.id },
            data: {
              daysData,
              daysActual: dto.daysActual,
              mealAllowancePerDay: dto.mealAllowancePerDay,
              totalMealRp,
              pocketMoneyPerDay: dto.pocketMoneyPerDay,
              totalPocketMoneyRp,
              totalAllowanceRp,
            },
            include: ALLOWANCE_INCLUDE,
          })
        : await tx.allowanceLog.create({
            data: {
              spjId: dto.spjId,
              driverId: dto.driverId,
              roleType: dto.roleType,
              daysData,
              daysActual: dto.daysActual,
              mealAllowancePerDay: dto.mealAllowancePerDay,
              totalMealRp,
              pocketMoneyPerDay: dto.pocketMoneyPerDay,
              totalPocketMoneyRp,
              totalAllowanceRp,
            },
            include: ALLOWANCE_INCLUDE,
          });

      await this.syncSpjAllowanceTotals(tx, dto.spjId);
      return record;
    });

    return this.serializeAllowance(saved);
  }

  async update(id: number, dto: UpdateAllowanceLogDto) {
    const existing = await this.prisma.allowanceLog.findUnique({
      where: { id },
      include: {
        spj: { select: { id: true, spjCode: true, status: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data perhitungan Uang Dinas tidak ditemukan.');
    }

    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Perhitungan Uang Dinas ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED (terkunci permanen).`,
      );
    }

    const nextDaysData = dto.daysData ?? existing.daysData;
    const nextDaysActual = dto.daysActual ?? existing.daysActual;
    const nextMealRate =
      dto.mealAllowancePerDay !== undefined
        ? dto.mealAllowancePerDay
        : Number(existing.mealAllowancePerDay);
    const nextPocketRate =
      dto.pocketMoneyPerDay !== undefined
        ? dto.pocketMoneyPerDay
        : Number(existing.pocketMoneyPerDay);

    const totalMealRp = nextDaysActual * nextMealRate;
    const totalPocketMoneyRp = nextDaysActual * nextPocketRate;
    const totalAllowanceRp = totalMealRp + totalPocketMoneyRp;

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.allowanceLog.update({
        where: { id },
        data: {
          ...(dto.roleType !== undefined ? { roleType: dto.roleType } : {}),
          daysData: nextDaysData,
          daysActual: nextDaysActual,
          mealAllowancePerDay: nextMealRate,
          totalMealRp,
          pocketMoneyPerDay: nextPocketRate,
          totalPocketMoneyRp,
          totalAllowanceRp,
        },
        include: ALLOWANCE_INCLUDE,
      });

      await this.syncSpjAllowanceTotals(tx, existing.spjId);
      return record;
    });

    return this.serializeAllowance(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.allowanceLog.findUnique({
      where: { id },
      include: {
        spj: { select: { id: true, spjCode: true, status: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Data perhitungan Uang Dinas tidak ditemukan.');
    }

    if (existing.spj?.status === 'CLOSED') {
      throw new BadRequestException(
        `Perhitungan Uang Dinas ini terikat pada SPJ ${existing.spj.spjCode} yang sudah CLOSED sehingga tidak dapat dihapus.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.allowanceLog.delete({ where: { id } });
      await this.syncSpjAllowanceTotals(tx, existing.spjId);
    });

    return { deleted: true, id };
  }
}
