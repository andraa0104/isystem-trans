import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DriverPosition } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddSettlementExpenseDto,
  ApproveSettlementDto,
  GenerateAllowancesDto,
  VerifySettlementDto,
} from './dto/settlement.dto';

export interface FormDinasBuckets {
  transportasiRp: number;
  hotelRp: number;
  makanRp: number;
  lainLainRp: number;
  uangSakuRp: number;
  totalFuelRp: number;
  totalAllowanceRp: number;
  totalOtherExpenseRp: number;
  totalServiceRp: number;
  totalExpensesRp: number;
  cashAdvanceRp: number;
  balanceDifferenceRp: number;
}

const SPJ_SETTLEMENT_INCLUDE = {
  vehicle: {
    select: {
      id: true,
      vehicleCode: true,
      plateNumber: true,
      vehicleType: true,
      currentKm: true,
      currentFuelStock: true,
      currentFuelAvgPrice: true,
    },
  },
  driver: {
    select: { id: true, nik: true, name: true, position: true, phone: true },
  },
  assistantDriver: {
    select: { id: true, nik: true, name: true, position: true, phone: true },
  },
  verifier: {
    select: { id: true, name: true, username: true, role: { select: { name: true, code: true } } },
  },
  approver: {
    select: { id: true, name: true, username: true, role: { select: { name: true, code: true } } },
  },
  fuelLogs: {
    orderBy: { refillDate: 'asc' as const },
  },
  allowanceLogs: {
    include: {
      driver: { select: { id: true, nik: true, name: true, position: true } },
    },
    orderBy: { id: 'asc' as const },
  },
  tripExpenses: {
    orderBy: { expenseDate: 'asc' as const },
  },
  vehicleServices: {
    orderBy: { serviceDate: 'asc' as const },
  },
} as const;

@Injectable()
export class SettlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async verifyPermission(
    user: { userId?: number; role?: string } | undefined,
    action: 'canView' | 'canCreate' | 'canEdit' | 'canDelete' | 'canApprove',
  ) {
    if (!user?.userId) {
      throw new ForbiddenException('Sesi pengguna tidak valid.');
    }
    if (user.role === 'SUPER_ADMIN') return;

    const perm = await this.prisma.userMenuPermission.findFirst({
      where: {
        userId: user.userId,
        menu: { code: 'form_dinas' },
      },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada Form Dinas & Settlement.',
      );
    }
  }

  /**
   * Sesuai PRD 01 Section 2.1, 2.2, dan 2.4:
   * Mengelompokkan seluruh biaya perjalanan SPJ ke dalam 5 kolom standar Form Dinas:
   * 1. TRANSPORTASI = sum(fuel_logs.total_rp) + trip_expenses(TRANSPORTASI)
   * 2. HOTEL        = trip_expenses(HOTEL)
   * 3. MAKAN        = sum(allowance_logs.total_meal_rp) + trip_expenses(MAKAN)
   * 4. LAIN_LAIN    = trip_expenses(LAIN_LAIN) + sum(vehicle_services.amount_rp)
   * 5. UANG_SAKU    = sum(allowance_logs.total_pocket_money_rp) + trip_expenses(UANG_SAKU)
   */
  computeBuckets(spj: any): FormDinasBuckets {
    const fuelLogs = spj.fuelLogs ?? [];
    const allowanceLogs = spj.allowanceLogs ?? [];
    const tripExpenses = spj.tripExpenses ?? [];
    const vehicleServices = spj.vehicleServices ?? [];

    const totalFuelRp = fuelLogs.reduce(
      (sum: number, f: any) => sum + Number(f.totalRp ?? 0),
      0,
    );

    const totalMealAllowanceRp = allowanceLogs.reduce(
      (sum: number, a: any) => sum + Number(a.totalMealRp ?? 0),
      0,
    );
    const totalPocketAllowanceRp = allowanceLogs.reduce(
      (sum: number, a: any) => sum + Number(a.totalPocketMoneyRp ?? 0),
      0,
    );
    const totalAllowanceRp = allowanceLogs.reduce(
      (sum: number, a: any) => sum + Number(a.totalAllowanceRp ?? 0),
      0,
    );

    let expTransportasi = 0;
    let expHotel = 0;
    let expMakan = 0;
    let expLainLain = 0;
    let expUangSaku = 0;

    for (const e of tripExpenses) {
      const amt = Number(e.amountRp ?? 0);
      switch (e.expenseGroup) {
        case 'TRANSPORTASI':
          expTransportasi += amt;
          break;
        case 'HOTEL':
          expHotel += amt;
          break;
        case 'MAKAN':
          expMakan += amt;
          break;
        case 'UANG_SAKU':
          expUangSaku += amt;
          break;
        default:
          expLainLain += amt;
          break;
      }
    }

    const totalOtherExpenseRp =
      expTransportasi + expHotel + expMakan + expLainLain + expUangSaku;

    const totalServiceRp = vehicleServices.reduce(
      (sum: number, s: any) => sum + Number(s.amountRp ?? 0),
      0,
    );

    const transportasiRp = totalFuelRp + expTransportasi;
    const hotelRp = expHotel;
    const makanRp = totalMealAllowanceRp + expMakan;
    const lainLainRp = expLainLain + totalServiceRp;
    const uangSakuRp = totalPocketAllowanceRp + expUangSaku;

    const totalExpensesRp =
      transportasiRp + hotelRp + makanRp + lainLainRp + uangSakuRp;
    const cashAdvanceRp = Number(spj.cashAdvanceRp ?? 0);
    const balanceDifferenceRp = cashAdvanceRp - totalExpensesRp;

    return {
      transportasiRp,
      hotelRp,
      makanRp,
      lainLainRp,
      uangSakuRp,
      totalFuelRp,
      totalAllowanceRp,
      totalOtherExpenseRp,
      totalServiceRp,
      totalExpensesRp,
      cashAdvanceRp,
      balanceDifferenceRp,
    };
  }

  /**
   * Menghitung Weighted Average Fuel Price & Fuel Efficiency sesuai PRD 01 Section 2.1 & 2.2
   */
  computeFuelAndDistanceMetrics(
    spj: any,
    overrides?: {
      arrivalDate?: Date | null;
      kmArrival?: number | null;
      fuelStockRemaining?: number | null;
      actualDays?: number | null;
    },
  ) {
    const fuelLogs = spj.fuelLogs ?? [];
    const fuelStockInitial = Number(spj.fuelStockInitial ?? 0);
    const fuelPriceInitial = Number(spj.fuelPriceInitial ?? 0);

    let homeLiters = 0;
    let goLiters = 0;
    let refillCostSum = 0;

    for (const f of fuelLogs) {
      const l = Number(f.liters ?? 0);
      const p = Number(f.pricePerLiter ?? 0);
      if (f.category === 'HOME') homeLiters += l;
      else goLiters += l;
      refillCostSum += l * p;
    }

    const totalLitersPool = fuelStockInitial + homeLiters + goLiters;
    const fuelAvgPrice =
      totalLitersPool > 0
        ? (fuelStockInitial * fuelPriceInitial + refillCostSum) / totalLitersPool
        : Number(spj.fuelAvgPrice ?? 0);

    const fuelStockDepart = fuelStockInitial + homeLiters;
    const fuelTotalRpDepart = fuelStockDepart * fuelAvgPrice;

    const kmDepart = Number(spj.kmDepart ?? 0);
    const kmArrival =
      overrides?.kmArrival !== undefined
        ? overrides.kmArrival
        : spj.kmArrival !== null && spj.kmArrival !== undefined
          ? Number(spj.kmArrival)
          : null;

    const kmReturnArrival =
      spj.kmReturnArrival !== null && spj.kmReturnArrival !== undefined
        ? Number(spj.kmReturnArrival)
        : null;
    const finalKm = kmReturnArrival ?? kmArrival;
    const actualDistanceKm =
      finalKm !== null ? Math.max(0, finalKm - kmDepart) : Number(spj.actualDistanceKm ?? 0);

    const fuelStockRemaining =
      overrides?.fuelStockRemaining !== undefined
        ? overrides.fuelStockRemaining
        : spj.fuelStockRemaining !== null && spj.fuelStockRemaining !== undefined
          ? Number(spj.fuelStockRemaining)
          : null;

    const fuelUsedLiter =
      fuelStockRemaining !== null
        ? Math.max(0, fuelStockDepart + goLiters - fuelStockRemaining)
        : Number(spj.fuelUsedLiter ?? 0);

    const kmPerLiter =
      fuelUsedLiter > 0 ? actualDistanceKm / fuelUsedLiter : 0;

    const departDate = new Date(spj.departDate);
    const arrivalDate =
      overrides?.arrivalDate !== undefined
        ? overrides.arrivalDate
        : spj.arrivalDate
          ? new Date(spj.arrivalDate)
          : null;

    let computedDays = Number(spj.actualDays ?? 0) || Number(spj.estDays ?? 1) || 1;
    if (overrides?.actualDays) {
      computedDays = overrides.actualDays;
    } else if (arrivalDate) {
      const diffMs = arrivalDate.getTime() - departDate.getTime();
      const diffDays = Math.floor(diffMs / 86_400_000) + 1;
      computedDays = Math.max(1, diffDays);
    }

    return {
      fuelStockDepart,
      fuelAvgPrice: Number(fuelAvgPrice.toFixed(2)),
      fuelTotalRpDepart: Number(fuelTotalRpDepart.toFixed(2)),
      kmArrival,
      actualDistanceKm,
      fuelStockRemaining,
      fuelUsedLiter: Number(fuelUsedLiter.toFixed(4)),
      kmPerLiter: Number(kmPerLiter.toFixed(4)),
      actualDays: computedDays,
      arrivalDate,
    };
  }

  /**
   * Membangun baris rincian buku besar 5 kolom (seperti lembar FORM DINAS.xlsx)
   */
  private buildLedgerItems(spj: any) {
    const items: Array<{
      uid: string;
      sourceType: 'FUEL' | 'ALLOWANCE' | 'EXPENSE' | 'SERVICE';
      sourceId: number;
      date: string | Date;
      description: string;
      receiptNumber: string | null;
      receiptPhotoUrl: string | null;
      canDelete: boolean;
      transportasiRp: number;
      hotelRp: number;
      makanRp: number;
      lainLainRp: number;
      uangSakuRp: number;
      rowTotalRp: number;
    }> = [];

    for (const f of spj.fuelLogs ?? []) {
      const amt = Number(f.totalRp ?? 0);
      items.push({
        uid: `fuel-${f.id}`,
        sourceType: 'FUEL',
        sourceId: f.id,
        date: f.refillDate,
        description: `BBM ${f.fuelType} (${f.category}) — ${Number(f.liters).toFixed(2)} L @ Rp ${Number(f.pricePerLiter).toLocaleString('id-ID')}`,
        receiptNumber: null,
        receiptPhotoUrl: f.receiptPhotoUrl ?? null,
        canDelete: false,
        transportasiRp: amt,
        hotelRp: 0,
        makanRp: 0,
        lainLainRp: 0,
        uangSakuRp: 0,
        rowTotalRp: amt,
      });
    }

    for (const a of spj.allowanceLogs ?? []) {
      const meal = Number(a.totalMealRp ?? 0);
      const pocket = Number(a.totalPocketMoneyRp ?? 0);
      const roleLabel = a.roleType === 'DRIVER' ? 'Driver Utama' : 'Asisten Driver';
      items.push({
        uid: `allow-${a.id}`,
        sourceType: 'ALLOWANCE',
        sourceId: a.id,
        date: spj.arrivalDate ?? spj.departDate,
        description: `Uang Dinas ${roleLabel}: ${a.driver?.name ?? ''} (${a.daysActual} hari)`,
        receiptNumber: null,
        receiptPhotoUrl: null,
        canDelete: false,
        transportasiRp: 0,
        hotelRp: 0,
        makanRp: meal,
        lainLainRp: 0,
        uangSakuRp: pocket,
        rowTotalRp: meal + pocket,
      });
    }

    for (const e of spj.tripExpenses ?? []) {
      const amt = Number(e.amountRp ?? 0);
      items.push({
        uid: `exp-${e.id}`,
        sourceType: 'EXPENSE',
        sourceId: e.id,
        date: e.expenseDate,
        description: e.description,
        receiptNumber: e.receiptNumber ?? null,
        receiptPhotoUrl: e.receiptPhotoUrl ?? null,
        canDelete: spj.status !== 'CLOSED',
        transportasiRp: e.expenseGroup === 'TRANSPORTASI' ? amt : 0,
        hotelRp: e.expenseGroup === 'HOTEL' ? amt : 0,
        makanRp: e.expenseGroup === 'MAKAN' ? amt : 0,
        lainLainRp: e.expenseGroup === 'LAIN_LAIN' ? amt : 0,
        uangSakuRp: e.expenseGroup === 'UANG_SAKU' ? amt : 0,
        rowTotalRp: amt,
      });
    }

    for (const s of spj.vehicleServices ?? []) {
      const amt = Number(s.amountRp ?? 0);
      items.push({
        uid: `srv-${s.id}`,
        sourceType: 'SERVICE',
        sourceId: s.id,
        date: s.serviceDate,
        description: `Service Kendaraan: ${s.description}${s.workshopName ? ` (${s.workshopName})` : ''}`,
        receiptNumber: s.invoiceNumber ?? null,
        receiptPhotoUrl: s.invoicePhotoUrl ?? null,
        canDelete: false,
        transportasiRp: 0,
        hotelRp: 0,
        makanRp: 0,
        lainLainRp: amt,
        uangSakuRp: 0,
        rowTotalRp: amt,
      });
    }

    return items;
  }

  private serializeSettlement(spj: any, includeDetails = false) {
    const buckets = this.computeBuckets(spj);
    const metrics = this.computeFuelAndDistanceMetrics(spj);

    const receiptPhotosCount =
      (spj.departOdometerPhotoUrl ? 1 : 0) +
      (spj.arrivalOdometerPhotoUrl ? 1 : 0) +
      (spj.fuelLogs ?? []).filter((f: any) => !!f.receiptPhotoUrl).length +
      (spj.tripExpenses ?? []).filter((e: any) => !!e.receiptPhotoUrl).length +
      (spj.vehicleServices ?? []).filter((s: any) => !!s.invoicePhotoUrl).length;

    const base = {
      id: spj.id,
      spjNumber: spj.spjNumber,
      spjCode: spj.spjCode,
      spjDate: spj.spjDate,
      customerName: spj.customerName,
      destination: spj.destination,
      status: spj.status,
      departDate: spj.departDate,
      arrivalDate: spj.arrivalDate,
      settlementDate: spj.settlementDate,
      estDays: spj.estDays,
      actualDays: metrics.actualDays,
      kmInitial: spj.kmInitial,
      kmDepart: spj.kmDepart,
      kmArrival: spj.kmArrival,
      kmReturnDepart: spj.kmReturnDepart ?? null,
      kmReturnArrival: spj.kmReturnArrival ?? null,
      returnArrivalOdometerPhotoUrl: spj.returnArrivalOdometerPhotoUrl ?? null,
      actualDistanceKm: metrics.actualDistanceKm,
      departAiDetectedKm: spj.departAiDetectedKm,
      departAiConfidence:
        spj.departAiConfidence !== null ? Number(spj.departAiConfidence) : null,
      departIsManualOverride: spj.departIsManualOverride,
      departOdometerPhotoUrl: spj.departOdometerPhotoUrl,
      arrivalAiDetectedKm: spj.arrivalAiDetectedKm,
      arrivalAiConfidence:
        spj.arrivalAiConfidence !== null ? Number(spj.arrivalAiConfidence) : null,
      arrivalIsManualOverride: spj.arrivalIsManualOverride,
      arrivalOdometerPhotoUrl: spj.arrivalOdometerPhotoUrl,
      fuelStockInitial: Number(spj.fuelStockInitial ?? 0),
      fuelPriceInitial: Number(spj.fuelPriceInitial ?? 0),
      fuelStockDepart: metrics.fuelStockDepart,
      fuelAvgPrice: metrics.fuelAvgPrice,
      fuelStockRemaining:
        spj.fuelStockRemaining !== null ? Number(spj.fuelStockRemaining) : null,
      fuelUsedLiter: metrics.fuelUsedLiter,
      kmPerLiter: metrics.kmPerLiter,
      notes: spj.notes,
      vehicle: {
        id: spj.vehicle.id,
        vehicleCode: spj.vehicle.vehicleCode,
        plateNumber: spj.vehicle.plateNumber,
        vehicleType: spj.vehicle.vehicleType,
        currentKm: spj.vehicle.currentKm,
        currentFuelStock: Number(spj.vehicle.currentFuelStock ?? 0),
        currentFuelAvgPrice: Number(spj.vehicle.currentFuelAvgPrice ?? 0),
      },
      driver: spj.driver,
      assistantDriver: spj.assistantDriver,
      verifier: spj.verifier,
      approver: spj.approver,
      receiptPhotosCount,
      buckets,
    };

    if (!includeDetails) return base;

    return {
      ...base,
      ledgerItems: this.buildLedgerItems(spj),
      allowanceLogs: (spj.allowanceLogs ?? []).map((a: any) => ({
        id: a.id,
        driverId: a.driverId,
        driverName: a.driver?.name ?? '',
        driverNik: a.driver?.nik ?? '',
        roleType: a.roleType,
        daysData: a.daysData,
        daysActual: a.daysActual,
        mealAllowancePerDay: Number(a.mealAllowancePerDay ?? 75000),
        totalMealRp: Number(a.totalMealRp ?? 0),
        pocketMoneyPerDay: Number(a.pocketMoneyPerDay ?? 50000),
        totalPocketMoneyRp: Number(a.totalPocketMoneyRp ?? 0),
        totalAllowanceRp: Number(a.totalAllowanceRp ?? 0),
      })),
    };
  }

  async findAll() {
    const rows = await this.prisma.spjOrder.findMany({
      where: {
        status: {
          in: [
            'ON_TRIP',
            'ARRIVED',
            'RETURNING_TO_HO',
            'RETURNED_TO_HO',
            'VERIFIED_ACCOUNTING',
            'CLOSED',
          ] as any,
        },
      },
      orderBy: [{ spjNumber: 'desc' }],
      include: SPJ_SETTLEMENT_INCLUDE,
    });

    return rows.map((spj) => this.serializeSettlement(spj, false));
  }

  async findOne(spjId: number) {
    const [spj, defaultApprover] = await Promise.all([
      this.prisma.spjOrder.findUnique({
        where: { id: spjId },
        include: SPJ_SETTLEMENT_INCLUDE,
      }),
      this.prisma.user.findFirst({
        where: { isActive: true, role: { code: 'MANAGER' } },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          name: true,
          username: true,
          role: { select: { name: true, code: true } },
        },
      }),
    ]);

    if (!spj) {
      throw new NotFoundException(`SPJ dengan ID ${spjId} tidak ditemukan.`);
    }

    return {
      ...this.serializeSettlement(spj, true),
      defaultApprover,
    };
  }

  /**
   * Generate / Recalculate Uang Dinas (Uang Makan & Uang Saku) untuk Driver & Asisten Driver
   * Sesuai PRD 01 Section 2.3 (Default: Makan Rp 75.000/hari, Saku Rp 50.000/hari)
   */
  async generateAllowances(spjId: number, dto: GenerateAllowancesDto) {
    const spj = await this.prisma.spjOrder.findUnique({
      where: { id: spjId },
      include: SPJ_SETTLEMENT_INCLUDE,
    });

    if (!spj) {
      throw new NotFoundException('Data SPJ tidak ditemukan.');
    }
    if (spj.status === 'CLOSED') {
      throw new BadRequestException('SPJ sudah CLOSED dan terkunci (tidak dapat diubah).');
    }

    const metrics = this.computeFuelAndDistanceMetrics(spj, {
      actualDays: dto.daysActual,
    });
    const daysActual = dto.daysActual ?? metrics.actualDays;
    const mealRate = dto.mealAllowancePerDay ?? 75000;
    const pocketRate = dto.pocketMoneyPerDay ?? 50000;

    const crewEntries: Array<{ driverId: number; roleType: DriverPosition }> = [
      { driverId: spj.driverId, roleType: DriverPosition.DRIVER },
    ];
    if (spj.assistantDriverId) {
      crewEntries.push({
        driverId: spj.assistantDriverId,
        roleType: DriverPosition.ASISTEN_DRIVER,
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.allowanceLog.deleteMany({ where: { spjId } });

      let totalAllowanceSum = 0;
      for (const c of crewEntries) {
        const totalMealRp = daysActual * mealRate;
        const totalPocketMoneyRp = daysActual * pocketRate;
        const totalAllowanceRp = totalMealRp + totalPocketMoneyRp;
        totalAllowanceSum += totalAllowanceRp;

        await tx.allowanceLog.create({
          data: {
            spjId,
            driverId: c.driverId,
            roleType: c.roleType,
            daysData: spj.estDays || daysActual,
            daysActual,
            mealAllowancePerDay: mealRate,
            totalMealRp,
            pocketMoneyPerDay: pocketRate,
            totalPocketMoneyRp,
            totalAllowanceRp,
          },
        });
      }

      const nextTotalExpenses =
        Number(spj.totalFuelRp ?? 0) +
        totalAllowanceSum +
        Number(spj.totalOtherExpenseRp ?? 0) +
        Number(spj.totalServiceRp ?? 0);

      await tx.spjOrder.update({
        where: { id: spjId },
        data: {
          actualDays: daysActual,
          totalAllowanceRp: totalAllowanceSum,
          balanceDifferenceRp: Number(spj.cashAdvanceRp ?? 0) - nextTotalExpenses,
        },
      });
    });

    return this.findOne(spjId);
  }

  private async syncOtherExpenseAggregate(spjId: number) {
    const [agg, spj] = await Promise.all([
      this.prisma.tripExpense.aggregate({
        where: { spjId },
        _sum: { amountRp: true },
      }),
      this.prisma.spjOrder.findUnique({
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
    await this.prisma.spjOrder.update({
      where: { id: spjId },
      data: {
        totalOtherExpenseRp,
        balanceDifferenceRp: Number(spj.cashAdvanceRp ?? 0) - totalExpensesRp,
      },
    });
  }

  async addExpense(spjId: number, userId: number, dto: AddSettlementExpenseDto) {
    const spj = await this.prisma.spjOrder.findUnique({ where: { id: spjId } });
    if (!spj) throw new NotFoundException('Data SPJ tidak ditemukan.');
    if (spj.status === 'CLOSED') {
      throw new BadRequestException('SPJ sudah CLOSED dan tidak dapat ditambah biaya baru.');
    }

    await this.prisma.tripExpense.create({
      data: {
        spjId,
        expenseDate: new Date(dto.expenseDate),
        expenseGroup: dto.expenseGroup,
        description: dto.description.trim(),
        receiptNumber: dto.receiptNumber?.trim() || null,
        amountRp: dto.amountRp,
        receiptPhotoUrl: dto.receiptPhotoUrl?.trim() || null,
        createdBy: userId,
      },
    });

    await this.syncOtherExpenseAggregate(spjId);
    return this.findOne(spjId);
  }

  async updateExpense(
    spjId: number,
    expenseId: number,
    dto: AddSettlementExpenseDto,
  ) {
    const spj = await this.prisma.spjOrder.findUnique({ where: { id: spjId } });
    if (!spj) throw new NotFoundException('Data SPJ tidak ditemukan.');
    if (spj.status === 'CLOSED') {
      throw new BadRequestException('SPJ sudah CLOSED dan terkunci.');
    }

    const expense = await this.prisma.tripExpense.findFirst({
      where: { id: expenseId, spjId },
    });
    if (!expense) {
      throw new NotFoundException('Item biaya tidak ditemukan pada SPJ ini.');
    }

    await this.prisma.tripExpense.update({
      where: { id: expenseId },
      data: {
        expenseDate: new Date(dto.expenseDate),
        expenseGroup: dto.expenseGroup,
        description: dto.description.trim(),
        receiptNumber: dto.receiptNumber?.trim() || null,
        amountRp: dto.amountRp,
      },
    });

    await this.syncOtherExpenseAggregate(spjId);
    return this.findOne(spjId);
  }

  async removeExpense(spjId: number, expenseId: number) {
    const spj = await this.prisma.spjOrder.findUnique({ where: { id: spjId } });
    if (!spj) throw new NotFoundException('Data SPJ tidak ditemukan.');
    if (spj.status === 'CLOSED') {
      throw new BadRequestException('SPJ sudah CLOSED dan terkunci.');
    }

    const expense = await this.prisma.tripExpense.findFirst({
      where: { id: expenseId, spjId },
    });
    if (!expense) {
      throw new NotFoundException('Item biaya perjalanan tidak ditemukan pada SPJ ini.');
    }

    await this.prisma.tripExpense.delete({ where: { id: expenseId } });
    await this.syncOtherExpenseAggregate(spjId);
    return this.findOne(spjId);
  }

  /**
   * Tahap 4 PRD: Verifikasi Accounting (status -> VERIFIED_ACCOUNTING)
   */
  async verifySettlement(spjId: number, userId: number, dto: VerifySettlementDto) {
    const spj = await this.prisma.spjOrder.findUnique({
      where: { id: spjId },
      include: SPJ_SETTLEMENT_INCLUDE,
    });

    if (!spj) throw new NotFoundException('Data SPJ tidak ditemukan.');
    if (spj.status === 'CLOSED') {
      throw new BadRequestException('SPJ sudah CLOSED dan terkunci.');
    }

    if (dto.kmArrival !== undefined && dto.kmArrival < spj.kmDepart) {
      throw new BadRequestException(
        `KM Tiba (${dto.kmArrival}) tidak boleh lebih kecil dari KM Berangkat (${spj.kmDepart}).`,
      );
    }

    const metrics = this.computeFuelAndDistanceMetrics(spj, {
      arrivalDate: dto.arrivalDate ? new Date(dto.arrivalDate) : undefined,
      kmArrival: dto.kmArrival,
      fuelStockRemaining: dto.fuelStockRemaining,
      actualDays: dto.actualDays,
    });
    const buckets = this.computeBuckets(spj);

    await this.prisma.spjOrder.update({
      where: { id: spjId },
      data: {
        arrivalDate: metrics.arrivalDate ?? new Date(),
        kmArrival: metrics.kmArrival,
        actualDays: metrics.actualDays,
        actualDistanceKm: metrics.actualDistanceKm,
        fuelStockDepart: metrics.fuelStockDepart,
        fuelAvgPrice: metrics.fuelAvgPrice,
        fuelTotalRpDepart: metrics.fuelTotalRpDepart,
        fuelStockRemaining: metrics.fuelStockRemaining,
        fuelUsedLiter: metrics.fuelUsedLiter,
        kmPerLiter: metrics.kmPerLiter,
        totalFuelRp: buckets.totalFuelRp,
        totalAllowanceRp: buckets.totalAllowanceRp,
        totalOtherExpenseRp: buckets.totalOtherExpenseRp,
        totalServiceRp: buckets.totalServiceRp,
        balanceDifferenceRp: buckets.balanceDifferenceRp,
        notes: dto.notes !== undefined ? dto.notes : spj.notes,
        verifiedBy: userId,
        status: 'VERIFIED_ACCOUNTING',
      },
    });

    return this.findOne(spjId);
  }

  /**
   * Tahap 5 PRD (CRITICAL RULE #5):
   * Atomic Prisma $transaction dengan row-level locking `FOR UPDATE` pada `spj_orders` & `vehicles`.
   * Mengunci SPJ menjadi `CLOSED` dan meng-update `vehicles.current_km`, `current_fuel_stock`, `current_fuel_avg_price`.
   */
  async approveAndCloseSettlement(
    spjId: number,
    userId: number,
    dto: ApproveSettlementDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      // 1. Row-level lock pada spj_orders (FOR UPDATE)
      const lockedSpjRows = await tx.$queryRaw<Array<{ id: number; vehicle_id: number; status: string }>>`
        SELECT id, vehicle_id, status FROM spj_orders WHERE id = ${spjId} FOR UPDATE
      `;
      if (!lockedSpjRows || lockedSpjRows.length === 0) {
        throw new NotFoundException('Data SPJ tidak ditemukan.');
      }
      if (lockedSpjRows[0].status === 'CLOSED') {
        throw new BadRequestException('SPJ ini sudah berstatus CLOSED.');
      }

      const vehicleId = lockedSpjRows[0].vehicle_id;

      // 2. Row-level lock pada vehicles (FOR UPDATE)
      await tx.$queryRaw`
        SELECT id FROM vehicles WHERE id = ${vehicleId} FOR UPDATE
      `;

      // 3. Muat data lengkap di dalam transaksi terkunci
      const spj = await tx.spjOrder.findUniqueOrThrow({
        where: { id: spjId },
        include: SPJ_SETTLEMENT_INCLUDE,
      });

      const metrics = this.computeFuelAndDistanceMetrics(spj, {
        arrivalDate: dto.arrivalDate ? new Date(dto.arrivalDate) : undefined,
        kmArrival: dto.kmArrival,
        fuelStockRemaining: dto.fuelStockRemaining,
        actualDays: dto.actualDays,
      });

      if (metrics.kmArrival === null || metrics.kmArrival === undefined) {
        throw new BadRequestException(
          'KM Tiba (km_arrival) wajib diisi sebelum menutup SPJ untuk memperbarui rantai odometer kendaraan.',
        );
      }
      if (metrics.kmArrival < spj.kmDepart) {
        throw new BadRequestException(
          `KM Tiba (${metrics.kmArrival}) tidak boleh lebih kecil dari KM Berangkat (${spj.kmDepart}).`,
        );
      }
      if (
        metrics.fuelStockRemaining === null ||
        metrics.fuelStockRemaining === undefined
      ) {
        throw new BadRequestException(
          'Sisa stok BBM tangki (fuel_stock_remaining) wajib diisi sebelum menutup SPJ.',
        );
      }

      const buckets = this.computeBuckets(spj);
      const settlementDate = dto.settlementDate
        ? new Date(dto.settlementDate)
        : new Date();

      // 4. Kunci SPJ menjadi CLOSED (immutable)
      await tx.spjOrder.update({
        where: { id: spjId },
        data: {
          arrivalDate: metrics.arrivalDate ?? new Date(),
          kmArrival: metrics.kmArrival,
          actualDays: metrics.actualDays,
          actualDistanceKm: metrics.actualDistanceKm,
          fuelStockDepart: metrics.fuelStockDepart,
          fuelAvgPrice: metrics.fuelAvgPrice,
          fuelTotalRpDepart: metrics.fuelTotalRpDepart,
          fuelStockRemaining: metrics.fuelStockRemaining,
          fuelUsedLiter: metrics.fuelUsedLiter,
          kmPerLiter: metrics.kmPerLiter,
          totalFuelRp: buckets.totalFuelRp,
          totalAllowanceRp: buckets.totalAllowanceRp,
          totalOtherExpenseRp: buckets.totalOtherExpenseRp,
          totalServiceRp: buckets.totalServiceRp,
          balanceDifferenceRp: buckets.balanceDifferenceRp,
          settlementDate,
          notes: dto.notes !== undefined ? dto.notes : spj.notes,
          verifiedBy: spj.verifiedBy ?? userId,
          approvedBy: userId,
          status: 'CLOSED',
        },
      });

      // 5. Update atomik rantai odometer & stok BBM master kendaraan untuk SPJ berikutnya
      const finalOdometerKm = (spj as any).kmReturnArrival ?? metrics.kmArrival;
      await tx.vehicle.update({
        where: { id: vehicleId },
        data: {
          currentKm: finalOdometerKm,
          currentFuelStock: metrics.fuelStockRemaining,
          currentFuelAvgPrice: metrics.fuelAvgPrice,
        },
      });
    });

    return this.findOne(spjId);
  }
}
