import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SpjStatus } from '@prisma/client';
import { MediaStorageService } from '../media/media-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ArriveSpjDto,
  CreateSpjDto,
  DepartSpjDto,
  ReturnArriveSpjDto,
  ReturnDepartSpjDto,
  UpdateSpjDto,
} from './dto/spj.dto';

const SPJ_LIST_INCLUDE = {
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
    select: { id: true, nik: true, name: true, position: true, phone: true, baseSalary: true },
  },
  assistantDriver: {
    select: { id: true, nik: true, name: true, position: true, phone: true, baseSalary: true },
  },
  creator: { select: { id: true, name: true, username: true } },
  verifier: { select: { id: true, name: true, username: true } },
  approver: { select: { id: true, name: true, username: true } },
  fuelLogs: {
    select: { category: true, liters: true },
  },
  _count: {
    select: {
      fuelLogs: true,
      allowanceLogs: true,
      tripExpenses: true,
      vehicleServices: true,
      gpsTracks: true,
    },
  },
} as const;

@Injectable()
export class SpjService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaStorage: MediaStorageService,
  ) {}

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
        menu: { code: 'spj_list' },
      },
    });

    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada Daftar SPJ.',
      );
    }
  }

  private clampAccuracy(val?: number | null): number | null {
    if (val === undefined || val === null || !Number.isFinite(Number(val))) {
      return null;
    }
    return Math.min(9999.99, Math.max(0, Math.round(Number(val) * 100) / 100));
  }

  private parseTimeToDate(timeStr?: string): Date {
    const clean = (timeStr ?? '08:00').trim();
    const match = clean.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    const hours = match ? Math.min(23, Math.max(0, Number(match[1]))) : 8;
    const mins = match ? Math.min(59, Math.max(0, Number(match[2]))) : 0;
    const secs = match && match[3] ? Math.min(59, Math.max(0, Number(match[3]))) : 0;
    return new Date(Date.UTC(1970, 0, 1, hours, mins, secs));
  }

  private formatTimeFromDate(val: Date | string | null | undefined): string | null {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) return null;
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  private formatDateOnly(val: Date | string | null | undefined): string | null {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }

  private serializeSummary(row: any) {
    const cashAdvanceRp = Number(row.cashAdvanceRp ?? 0);
    const totalFuelRp = Number(row.totalFuelRp ?? 0);
    const totalAllowanceRp = Number(row.totalAllowanceRp ?? 0);
    const totalOtherExpenseRp = Number(row.totalOtherExpenseRp ?? 0);
    const totalServiceRp = Number(row.totalServiceRp ?? 0);
    const totalExpensesRp =
      totalFuelRp + totalAllowanceRp + totalOtherExpenseRp + totalServiceRp;
    const fuelList: Array<{ category: string; liters: unknown }> = Array.isArray(
      row.fuelLogs,
    )
      ? row.fuelLogs
      : [];
    const homeFuelLiters = fuelList
      .filter((f) => f.category === 'HOME')
      .reduce((sum, f) => sum + Number(f.liters ?? 0), 0);
    const goFuelLiters = fuelList
      .filter((f) => f.category === 'GO')
      .reduce((sum, f) => sum + Number(f.liters ?? 0), 0);

    return {
      id: row.id,
      spjNumber: row.spjNumber,
      spjCode: row.spjCode,
      spjDate: this.formatDateOnly(row.spjDate),
      customerName: row.customerName,
      destination: row.destination,
      status: row.status as SpjStatus,
      kmInitial: row.kmInitial ?? 0,
      kmDepart: row.kmDepart ?? 0,
      departAiDetectedKm: row.departAiDetectedKm ?? null,
      departAiConfidence:
        row.departAiConfidence !== null && row.departAiConfidence !== undefined
          ? Number(row.departAiConfidence)
          : null,
      departIsManualOverride: Boolean(row.departIsManualOverride),
      departOdometerPhotoUrl: row.departOdometerPhotoUrl ?? null,
      fuelStockInitial: Number(row.fuelStockInitial ?? 0),
      fuelPriceInitial: Number(row.fuelPriceInitial ?? 0),
      homeFuelLiters,
      goFuelLiters,
      fuelStockDepart: Number(row.fuelStockDepart ?? 0),
      fuelAvgPrice: Number(row.fuelAvgPrice ?? 0),
      fuelTotalRpDepart: Number(row.fuelTotalRpDepart ?? 0),
      departDate: this.formatDateOnly(row.departDate),
      departTime: this.formatTimeFromDate(row.departTime),
      estDistanceKm: row.estDistanceKm ?? 0,
      originLat: row.originLat !== null && row.originLat !== undefined ? Number(row.originLat) : null,
      originLng: row.originLng !== null && row.originLng !== undefined ? Number(row.originLng) : null,
      destLat: row.destLat !== null && row.destLat !== undefined ? Number(row.destLat) : null,
      destLng: row.destLng !== null && row.destLng !== undefined ? Number(row.destLng) : null,
      estDays: row.estDays ?? 1,
      cashAdvanceRp,
      arrivalDate: this.formatDateOnly(row.arrivalDate),
      arrivalTime: this.formatTimeFromDate(row.arrivalTime),
      actualDays: row.actualDays ?? 0,
      kmArrival: row.kmArrival ?? null,
      outboundDistanceKm: row.outboundDistanceKm ?? 0,
      arrivalAiDetectedKm: row.arrivalAiDetectedKm ?? null,
      arrivalAiConfidence:
        row.arrivalAiConfidence !== null && row.arrivalAiConfidence !== undefined
          ? Number(row.arrivalAiConfidence)
          : null,
      arrivalIsManualOverride: Boolean(row.arrivalIsManualOverride),
      arrivalOdometerPhotoUrl: row.arrivalOdometerPhotoUrl ?? null,
      returnDepartDate: this.formatDateOnly(row.returnDepartDate),
      returnDepartTime: this.formatTimeFromDate(row.returnDepartTime),
      kmReturnDepart: row.kmReturnDepart ?? null,
      returnArrivalDate: this.formatDateOnly(row.returnArrivalDate),
      returnArrivalTime: this.formatTimeFromDate(row.returnArrivalTime),
      kmReturnArrival: row.kmReturnArrival ?? null,
      returnDistanceKm: row.returnDistanceKm ?? 0,
      returnArrivalAiDetectedKm: row.returnArrivalAiDetectedKm ?? null,
      returnArrivalAiConfidence:
        row.returnArrivalAiConfidence !== null &&
        row.returnArrivalAiConfidence !== undefined
          ? Number(row.returnArrivalAiConfidence)
          : null,
      returnArrivalIsManualOverride: Boolean(row.returnArrivalIsManualOverride),
      returnArrivalOdometerPhotoUrl: row.returnArrivalOdometerPhotoUrl ?? null,
      actualDistanceKm: row.actualDistanceKm ?? 0,
      fuelStockRemaining:
        row.fuelStockRemaining !== null && row.fuelStockRemaining !== undefined
          ? Number(row.fuelStockRemaining)
          : null,
      fuelUsedLiter: Number(row.fuelUsedLiter ?? 0),
      kmPerLiter: Number(row.kmPerLiter ?? 0),
      totalFuelRp,
      totalAllowanceRp,
      totalOtherExpenseRp,
      totalServiceRp,
      totalExpensesRp,
      balanceDifferenceRp: Number(
        row.balanceDifferenceRp ?? cashAdvanceRp - totalExpensesRp,
      ),
      settlementDate: this.formatDateOnly(row.settlementDate),
      notes: row.notes ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      vehicle: row.vehicle
        ? {
            id: row.vehicle.id,
            vehicleCode: row.vehicle.vehicleCode,
            plateNumber: row.vehicle.plateNumber,
            vehicleType: row.vehicle.vehicleType,
            currentKm: row.vehicle.currentKm ?? 0,
            currentFuelStock: Number(row.vehicle.currentFuelStock ?? 0),
            currentFuelAvgPrice: Number(row.vehicle.currentFuelAvgPrice ?? 0),
          }
        : null,
      driver: {
        ...row.driver,
        baseSalary: Number(row.driver.baseSalary ?? 0),
      },
      assistantDriver: row.assistantDriver
        ? {
            ...row.assistantDriver,
            baseSalary: Number(row.assistantDriver.baseSalary ?? 0),
          }
        : null,
      creator: row.creator ?? null,
      verifier: row.verifier ?? null,
      approver: row.approver ?? null,
      counts: {
        fuelLogs: row._count?.fuelLogs ?? 0,
        allowanceLogs: row._count?.allowanceLogs ?? 0,
        tripExpenses: row._count?.tripExpenses ?? 0,
        vehicleServices: row._count?.vehicleServices ?? 0,
        gpsTracks: row._count?.gpsTracks ?? 0,
      },
    };
  }

  async findAll() {
    const rows = await this.prisma.spjOrder.findMany({
      orderBy: [{ spjNumber: 'desc' }, { id: 'desc' }],
      include: SPJ_LIST_INCLUDE,
    });
    return rows.map((r) => this.serializeSummary(r));
  }

  async getFormOptions() {
    const [latestSpj, vehicles, drivers, managerUser] = await Promise.all([
      this.prisma.spjOrder.findFirst({
        orderBy: { spjNumber: 'desc' },
        select: { spjNumber: true },
      }),
      this.prisma.vehicle.findMany({
        where: { isActive: true },
        orderBy: { vehicleCode: 'asc' },
        select: {
          id: true,
          vehicleCode: true,
          plateNumber: true,
          vehicleType: true,
          currentKm: true,
          currentFuelStock: true,
          currentFuelAvgPrice: true,
          spjOrders: {
            where: { status: 'ON_TRIP' },
            select: { id: true, spjCode: true, destination: true },
            take: 1,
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
          primarySpjOrders: {
            where: { status: 'ON_TRIP' },
            select: { id: true, spjCode: true },
            take: 1,
          },
        },
      }),
      this.prisma.user.findFirst({
        where: { isActive: true, role: { code: 'MANAGER' } },
        orderBy: { id: 'asc' },
        select: { name: true },
      }),
    ]);

    const nextSpjNumber = (latestSpj?.spjNumber ?? 0) + 1;
    const nextSpjCode = `SPJ/SJT - ${nextSpjNumber}`;

    return {
      nextSpjNumber,
      nextSpjCode,
      managerName: managerUser?.name ?? null,
      fuelTypes: ['DEXLITE', 'SOLAR', 'PERTAMINA DEX', 'PERTALITE', 'PERTAMAX'],
      vehicles: vehicles.map((v) => ({
        id: v.id,
        vehicleCode: v.vehicleCode,
        plateNumber: v.plateNumber,
        vehicleType: v.vehicleType,
        currentKm: v.currentKm ?? 0,
        currentFuelStock: Number(v.currentFuelStock ?? 0),
        currentFuelAvgPrice: Number(v.currentFuelAvgPrice ?? 0),
        activeTrip: v.spjOrders[0] ?? null,
      })),
      drivers: drivers.map((d) => ({
        id: d.id,
        nik: d.nik,
        name: d.name,
        position: d.position,
        phone: d.phone,
        activeTrip: d.primarySpjOrders[0] ?? null,
      })),
    };
  }

  async findOne(id: number) {
    const row = await this.prisma.spjOrder.findUnique({
      where: { id },
      include: {
        ...SPJ_LIST_INCLUDE,
        fuelLogs: {
          orderBy: [{ refillDate: 'asc' }, { id: 'asc' }],
          include: {
            driver: { select: { id: true, nik: true, name: true } },
          },
        },
        allowanceLogs: {
          orderBy: { id: 'asc' },
          include: {
            driver: { select: { id: true, nik: true, name: true, position: true } },
          },
        },
        tripExpenses: {
          orderBy: [{ expenseDate: 'asc' }, { id: 'asc' }],
        },
        vehicleServices: {
          orderBy: [{ serviceDate: 'asc' }, { id: 'asc' }],
        },
        gpsTracks: {
          orderBy: { recordedAt: 'asc' },
          take: 200,
        },
      },
    });

    if (!row) {
      throw new NotFoundException('Data SPJ tidak ditemukan.');
    }

    const summary = this.serializeSummary(row);

    return {
      ...summary,
      fuelLogs: row.fuelLogs.map((f) => ({
        id: f.id,
        refillDate: this.formatDateOnly(f.refillDate),
        fuelType: f.fuelType,
        liters: Number(f.liters ?? 0),
        pricePerLiter: Number(f.pricePerLiter ?? 0),
        totalRp: Number(f.totalRp ?? 0),
        category: f.category,
        receiptPhotoUrl: f.receiptPhotoUrl ?? null,
        driver: f.driver,
      })),
      allowanceLogs: row.allowanceLogs.map((a) => ({
        id: a.id,
        driverId: a.driverId,
        driverName: a.driver.name,
        driverNik: a.driver.nik,
        roleType: a.roleType,
        daysData: a.daysData,
        daysActual: a.daysActual,
        mealAllowancePerDay: Number(a.mealAllowancePerDay ?? 0),
        totalMealRp: Number(a.totalMealRp ?? 0),
        pocketMoneyPerDay: Number(a.pocketMoneyPerDay ?? 0),
        totalPocketMoneyRp: Number(a.totalPocketMoneyRp ?? 0),
        totalAllowanceRp: Number(a.totalAllowanceRp ?? 0),
      })),
      tripExpenses: row.tripExpenses.map((e) => ({
        id: e.id,
        expenseDate: this.formatDateOnly(e.expenseDate),
        expenseGroup: e.expenseGroup,
        description: e.description,
        receiptNumber: e.receiptNumber ?? null,
        amountRp: Number(e.amountRp ?? 0),
        receiptPhotoUrl: e.receiptPhotoUrl ?? null,
      })),
      vehicleServices: row.vehicleServices.map((s) => ({
        id: s.id,
        serviceDate: this.formatDateOnly(s.serviceDate),
        odometerKm: s.odometerKm ?? null,
        description: s.description,
        workshopName: s.workshopName ?? null,
        invoiceNumber: s.invoiceNumber ?? null,
        amountRp: Number(s.amountRp ?? 0),
        invoicePhotoUrl: s.invoicePhotoUrl ?? null,
      })),
      gpsTracks: row.gpsTracks.map((g) => ({
        id: String(g.id),
        latitude: Number(g.latitude),
        longitude: Number(g.longitude),
        speedKmh: Number(g.speedKmh ?? 0),
        accuracyMeters:
          g.accuracyMeters !== null && g.accuracyMeters !== undefined
            ? Number(g.accuracyMeters)
            : null,
        eventType: g.eventType,
        recordedAt: g.recordedAt,
      })),
    };
  }

  /**
   * Penerbitan SPJ baru secara atomik sesuai PRD 01 Section 2.1:
   * - Lock baris vehicle (FOR UPDATE)
   * - Auto-generate spj_number & spj_code (SPJ/SJT - [Number])
   * - Auto-populate km_initial, fuel_stock_initial, fuel_price_initial
   * - Opsional isi BBM awal (HOME) -> hitung weighted average fuel_avg_price
   */
  async create(userId: number, dto: CreateSpjDto) {
    if (dto.assistantDriverId && dto.assistantDriverId === dto.driverId) {
      throw new BadRequestException(
        'Driver utama dan Asisten Driver tidak boleh orang yang sama.',
      );
    }

    const createdId = await this.prisma.$transaction(async (tx) => {
      // Row-level lock pada kendaraan (PRD 01 Section 5)
      const lockedVehicles = await tx.$queryRaw<
        Array<{
          id: number;
          is_active: number | boolean;
          current_km: number;
          current_fuel_stock: Prisma.Decimal;
          current_fuel_avg_price: Prisma.Decimal;
        }>
      >`SELECT id, is_active, current_km, current_fuel_stock, current_fuel_avg_price FROM vehicles WHERE id = ${dto.vehicleId} FOR UPDATE`;

      const vehicle = lockedVehicles[0];
      if (!vehicle) {
        throw new NotFoundException('Kendaraan yang dipilih tidak ditemukan.');
      }
      if (!vehicle.is_active) {
        throw new BadRequestException('Kendaraan sedang nonaktif dan tidak dapat diterbitkan SPJ.');
      }

      const driver = await tx.driver.findUnique({ where: { id: dto.driverId } });
      if (!driver || !driver.isActive) {
        throw new BadRequestException('Driver utama tidak ditemukan atau nonaktif.');
      }

      if (dto.assistantDriverId) {
        const assistant = await tx.driver.findUnique({
          where: { id: dto.assistantDriverId },
        });
        if (!assistant || !assistant.isActive) {
          throw new BadRequestException('Asisten Driver tidak ditemukan atau nonaktif.');
        }
      }

      const latestSpj = await tx.spjOrder.findFirst({
        orderBy: { spjNumber: 'desc' },
        select: { spjNumber: true },
      });

      const spjNumber = (latestSpj?.spjNumber ?? 0) + 1;
      const spjCode = `SPJ/SJT - ${spjNumber}`;

      const kmInitial = Number(vehicle.current_km ?? 0);
      const kmDepart = Math.max(0, Math.round(Number(dto.kmDepart ?? kmInitial)));
      const fuelStockInitial = Number(vehicle.current_fuel_stock ?? 0);
      const fuelPriceInitial = Number(vehicle.current_fuel_avg_price ?? 0);

      const homeLiters = Math.max(0, Number(dto.homeFuelLiters ?? 0));
      const homePrice = Math.max(0, Number(dto.homeFuelPricePerLiter ?? 0));
      const homeTotalRp = Math.round(homeLiters * homePrice * 100) / 100;

      const fuelStockDepart = fuelStockInitial + homeLiters;
      const weightedFuelValue =
        fuelStockInitial * fuelPriceInitial + homeLiters * homePrice;
      const fuelAvgPrice =
        fuelStockDepart > 0
          ? Math.round((weightedFuelValue / fuelStockDepart) * 100) / 100
          : 0;
      const fuelTotalRpDepart =
        Math.round(fuelStockDepart * fuelAvgPrice * 100) / 100;

      const cashAdvanceRp = Math.max(0, Number(dto.cashAdvanceRp ?? 0));
      const totalFuelRp = homeTotalRp;
      const balanceDifferenceRp = cashAdvanceRp - totalFuelRp;

      const spj = await tx.spjOrder.create({
        data: {
          spjNumber,
          spjCode,
          spjDate: new Date(dto.spjDate),
          customerName: dto.customerName.trim(),
          destination: dto.destination.trim(),
          vehicleId: dto.vehicleId,
          driverId: dto.driverId,
          assistantDriverId: dto.assistantDriverId ?? null,
          kmInitial,
          kmDepart,
          fuelStockInitial,
          fuelPriceInitial,
          fuelStockDepart,
          fuelAvgPrice,
          fuelTotalRpDepart,
          departDate: new Date(dto.departDate),
          departTime: this.parseTimeToDate(dto.departTime),
          estDistanceKm: Math.max(0, Math.round(Number(dto.estDistanceKm ?? 0))),
          originLat:
            dto.originLat !== undefined && dto.originLat !== null
              ? Number(dto.originLat)
              : null,
          originLng:
            dto.originLng !== undefined && dto.originLng !== null
              ? Number(dto.originLng)
              : null,
          destLat:
            dto.destLat !== undefined && dto.destLat !== null
              ? Number(dto.destLat)
              : null,
          destLng:
            dto.destLng !== undefined && dto.destLng !== null
              ? Number(dto.destLng)
              : null,
          estDays: Math.max(1, Math.round(Number(dto.estDays ?? 1))),
          cashAdvanceRp,
          totalFuelRp,
          balanceDifferenceRp,
          status: 'DRAFT',
          notes: dto.notes?.trim() || null,
          createdBy: userId,
        },
      });

      if (homeLiters > 0 && homePrice > 0) {
        await tx.fuelLog.create({
          data: {
            spjId: spj.id,
            vehicleId: dto.vehicleId,
            driverId: dto.driverId,
            refillDate: new Date(dto.departDate),
            fuelType: (dto.homeFuelType?.trim() || 'DEXLITE').toUpperCase(),
            liters: homeLiters,
            pricePerLiter: homePrice,
            totalRp: homeTotalRp,
            category: 'HOME',
            createdBy: userId,
          },
        });
      }

      return spj.id;
    });

    return this.findOne(createdId);
  }

  async update(id: number, dto: UpdateSpjDto) {
    const existing = await this.prisma.spjOrder.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Data SPJ tidak ditemukan.');
    }
    if (existing.status === 'CLOSED') {
      throw new BadRequestException(
        'SPJ berstatus CLOSED bersifat permanen dan tidak dapat diubah.',
      );
    }
    if (
      dto.assistantDriverId &&
      dto.assistantDriverId === (dto.driverId ?? existing.driverId)
    ) {
      throw new BadRequestException(
        'Driver utama dan Asisten Driver tidak boleh orang yang sama.',
      );
    }

    const nextCashAdvance =
      dto.cashAdvanceRp !== undefined
        ? Math.max(0, Number(dto.cashAdvanceRp))
        : Number(existing.cashAdvanceRp ?? 0);

    const totalExpenses =
      Number(existing.totalFuelRp ?? 0) +
      Number(existing.totalAllowanceRp ?? 0) +
      Number(existing.totalOtherExpenseRp ?? 0) +
      Number(existing.totalServiceRp ?? 0);

    const nextKmDepart =
      dto.kmDepart !== undefined
        ? Math.max(0, Math.round(Number(dto.kmDepart)))
        : existing.kmDepart;

    const nextActualDistance =
      existing.kmArrival !== null
        ? Math.max(0, existing.kmArrival - nextKmDepart)
        : existing.actualDistanceKm;

    await this.prisma.spjOrder.update({
      where: { id },
      data: {
        ...(dto.spjDate ? { spjDate: new Date(dto.spjDate) } : {}),
        ...(dto.customerName !== undefined
          ? { customerName: dto.customerName.trim() }
          : {}),
        ...(dto.destination !== undefined
          ? { destination: dto.destination.trim() }
          : {}),
        ...(dto.driverId !== undefined ? { driverId: dto.driverId } : {}),
        ...(dto.assistantDriverId !== undefined
          ? { assistantDriverId: dto.assistantDriverId }
          : {}),
        kmDepart: nextKmDepart,
        actualDistanceKm: nextActualDistance,
        ...(dto.departDate ? { departDate: new Date(dto.departDate) } : {}),
        ...(dto.departTime
          ? { departTime: this.parseTimeToDate(dto.departTime) }
          : {}),
        ...(dto.estDistanceKm !== undefined
          ? { estDistanceKm: Math.max(0, Math.round(Number(dto.estDistanceKm))) }
          : {}),
        ...(dto.originLat !== undefined ? { originLat: dto.originLat } : {}),
        ...(dto.originLng !== undefined ? { originLng: dto.originLng } : {}),
        ...(dto.destLat !== undefined ? { destLat: dto.destLat } : {}),
        ...(dto.destLng !== undefined ? { destLng: dto.destLng } : {}),
        ...(dto.estDays !== undefined
          ? { estDays: Math.max(1, Math.round(Number(dto.estDays))) }
          : {}),
        cashAdvanceRp: nextCashAdvance,
        balanceDifferenceRp: nextCashAdvance - totalExpenses,
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
      },
    });

    return this.findOne(id);
  }

  /** Transisi DRAFT -> ON_TRIP (PRD 03 Section 5.2: POST /api/v1/spj/:id/depart) */
  async depart(
    id: number,
    dto: DepartSpjDto,
    odometerPhoto?: Express.Multer.File,
  ) {
    const existing = await this.prisma.spjOrder.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Data SPJ tidak ditemukan.');
    }
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        `Hanya SPJ berstatus DRAFT yang dapat diberangkatkan (status saat ini: ${existing.status}).`,
      );
    }

    const activeOnVehicle = await this.prisma.spjOrder.findFirst({
      where: {
        vehicleId: existing.vehicleId,
        status: 'ON_TRIP',
        id: { not: id },
      },
      select: { spjCode: true },
    });
    if (activeOnVehicle) {
      throw new ConflictException(
        `Kendaraan ini masih sedang ON_TRIP pada ${activeOnVehicle.spjCode}. Selesaikan kedatangan terlebih dahulu.`,
      );
    }

    let photoUrl = existing.departOdometerPhotoUrl;
    if (odometerPhoto) {
      photoUrl = await this.mediaStorage.saveCompressedImage(
        odometerPhoto,
        'odometer',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.spjOrder.update({
        where: { id },
        data: {
          status: 'ON_TRIP',
          kmDepart: Math.max(0, Math.round(Number(dto.kmDepart))),
          ...(dto.departDate ? { departDate: new Date(dto.departDate) } : {}),
          ...(dto.departTime
            ? { departTime: this.parseTimeToDate(dto.departTime) }
            : {}),
          ...(dto.departAiDetectedKm !== undefined
            ? { departAiDetectedKm: dto.departAiDetectedKm }
            : {}),
          ...(dto.departAiConfidence !== undefined
            ? { departAiConfidence: dto.departAiConfidence }
            : {}),
          ...(dto.departIsManualOverride !== undefined
            ? { departIsManualOverride: dto.departIsManualOverride }
            : {}),
          departOdometerPhotoUrl: photoUrl,
          ...(dto.notes !== undefined
            ? { notes: dto.notes?.trim() || null }
            : {}),
        },
      });

      // PRD 03 Section 5.2: Log DEPART GPS point jika koordinat tersedia
      if (
        dto.lat !== undefined &&
        dto.lng !== undefined &&
        Number.isFinite(dto.lat) &&
        Number.isFinite(dto.lng)
      ) {
        const now = new Date();
        await tx.gpsTrack.create({
          data: {
            spjId: id,
            vehicleId: existing.vehicleId,
            driverId: existing.driverId,
            latitude: dto.lat,
            longitude: dto.lng,
            speedKmh: 0,
            accuracyMeters: this.clampAccuracy(dto.accuracyMeters),
            eventType: 'DEPART',
            recordedAt: now,
          },
        });

        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: {
            lastLat: dto.lat,
            lastLng: dto.lng,
            lastSpeed: 0,
            lastTrackedAt: now,
          },
        });
      }
    });

    return this.findOne(id);
  }

  /** Transisi ON_TRIP -> ARRIVED (PRD 03 Section 5.2: POST /api/v1/spj/:id/arrive) */
  async arrive(
    id: number,
    dto: ArriveSpjDto,
    odometerPhoto?: Express.Multer.File,
  ) {
    try {
      return await this.executeArrive(id, dto, odometerPhoto);
    } catch (err) {
      if (
        err instanceof BadRequestException ||
        err instanceof NotFoundException ||
        err instanceof ConflictException ||
        err instanceof ForbiddenException
      ) {
        throw err;
      }
      console.error('[SPJ ARRIVE ERROR]', err);
      const msg = err instanceof Error ? err.message : String(err);
      throw new InternalServerErrorException(msg);
    }
  }

  private async executeArrive(
    id: number,
    dto: ArriveSpjDto,
    odometerPhoto?: Express.Multer.File,
  ) {
    const existing = await this.prisma.spjOrder.findUnique({
      where: { id },
      include: { fuelLogs: true, allowanceLogs: true },
    });
    if (!existing) {
      throw new NotFoundException('Data SPJ tidak ditemukan.');
    }
    if (existing.status !== 'ON_TRIP') {
      throw new BadRequestException(
        `Hanya SPJ berstatus ON_TRIP yang dapat dicatat kedatangannya (status saat ini: ${existing.status}).`,
      );
    }

    const kmArrival = Math.max(0, Math.round(Number(dto.kmArrival)));
    if (kmArrival < existing.kmDepart) {
      throw new BadRequestException(
        `KM Tiba (${kmArrival}) tidak boleh lebih kecil dari KM Berangkat (${existing.kmDepart}).`,
      );
    }

    let photoUrl = existing.arrivalOdometerPhotoUrl;
    if (odometerPhoto) {
      photoUrl = await this.mediaStorage.saveCompressedImage(
        odometerPhoto,
        'odometer',
      );
    }

    const arrivalDateObj = new Date(dto.arrivalDate);
    const departDateObj = new Date(existing.departDate);
    const diffDays =
      Math.floor(
        (arrivalDateObj.getTime() - departDateObj.getTime()) /
          (1000 * 60 * 60 * 24),
      ) + 1;
    const actualDays = dto.actualDays
      ? Math.max(1, Math.round(Number(dto.actualDays)))
      : Math.max(1, diffDays);

    const actualDistanceKm = Math.max(0, kmArrival - existing.kmDepart);
    const outboundDistanceKm = actualDistanceKm;

    // Recalculate exact weighted average fuel cost (PRD 01 Section 2.1 & 2.2)
    const stockInitial = Number(existing.fuelStockInitial ?? 0);
    const priceInitial = Number(existing.fuelPriceInitial ?? 0);
    const homeLiters = existing.fuelLogs
      .filter((f) => f.category === 'HOME')
      .reduce((sum, f) => sum + Number(f.liters ?? 0), 0);
    const goLiters = existing.fuelLogs
      .filter((f) => f.category === 'GO')
      .reduce((sum, f) => sum + Number(f.liters ?? 0), 0);
    const totalRefillLiters = homeLiters + goLiters;
    const totalRefillValue = existing.fuelLogs.reduce(
      (sum, f) => sum + Number(f.liters ?? 0) * Number(f.pricePerLiter ?? 0),
      0,
    );
    const fuelStockDepart = stockInitial + homeLiters;
    const totalPoolLiters = stockInitial + totalRefillLiters;
    const fuelAvgPrice =
      totalPoolLiters > 0
        ? Math.round(
            ((stockInitial * priceInitial + totalRefillValue) / totalPoolLiters) *
              100,
          ) / 100
        : 0;
    const fuelTotalRpDepart =
      Math.round(fuelStockDepart * fuelAvgPrice * 100) / 100;

    const fuelStockRemaining =
      dto.fuelStockRemaining !== undefined
        ? Math.max(0, Number(dto.fuelStockRemaining))
        : null;
    const fuelUsedLiter =
      fuelStockRemaining !== null
        ? Math.max(
            0,
            Math.round(
              (fuelStockDepart + goLiters - fuelStockRemaining) * 10000,
            ) / 10000,
          )
        : 0;
    const kmPerLiterRaw =
      fuelUsedLiter > 0
        ? Math.round((actualDistanceKm / fuelUsedLiter) * 10000) / 10000
        : 0;
    const kmPerLiter = Number.isFinite(kmPerLiterRaw)
      ? Math.min(9999.9999, Math.max(0, kmPerLiterRaw))
      : 0;

    await this.prisma.$transaction(async (tx) => {
      let nextTotalAllowanceRp = Number(existing.totalAllowanceRp ?? 0);

      // Pada ARRIVED (tiba di tujuan), auto-allowance hanya jika diminta eksplisit;
      // perhitungan utama Uang Dinas dilakukan saat RETURNED_TO_HO (PP lengkap).
      const shouldAutoAllowance =
        dto.autoGenerateAllowances === true && existing.allowanceLogs.length === 0;

      if (shouldAutoAllowance) {
        const defaultMeal = 75000;
        const defaultPocket = 50000;
        const crewList: Array<{ driverId: number; roleType: 'DRIVER' | 'ASISTEN_DRIVER' }> = [
          { driverId: existing.driverId, roleType: 'DRIVER' },
        ];
        if (existing.assistantDriverId) {
          crewList.push({
            driverId: existing.assistantDriverId,
            roleType: 'ASISTEN_DRIVER',
          });
        }

        let generatedSum = 0;
        for (const c of crewList) {
          const totalMealRp = actualDays * defaultMeal;
          const totalPocketMoneyRp = actualDays * defaultPocket;
          const totalAllowanceRp = totalMealRp + totalPocketMoneyRp;
          generatedSum += totalAllowanceRp;

          await tx.allowanceLog.create({
            data: {
              spjId: id,
              driverId: c.driverId,
              roleType: c.roleType,
              daysData: existing.estDays || actualDays,
              daysActual: actualDays,
              mealAllowancePerDay: defaultMeal,
              totalMealRp,
              pocketMoneyPerDay: defaultPocket,
              totalPocketMoneyRp,
              totalAllowanceRp,
            },
          });
        }
        nextTotalAllowanceRp = generatedSum;
      }

      const totalExpensesRp =
        Number(existing.totalFuelRp ?? 0) +
        nextTotalAllowanceRp +
        Number(existing.totalOtherExpenseRp ?? 0) +
        Number(existing.totalServiceRp ?? 0);
      const balanceDifferenceRp =
        Number(existing.cashAdvanceRp ?? 0) - totalExpensesRp;

      await tx.spjOrder.update({
        where: { id },
        data: {
          status: 'ARRIVED',
          arrivalDate: arrivalDateObj,
          arrivalTime: this.parseTimeToDate(dto.arrivalTime ?? '17:00'),
          actualDays,
          kmArrival,
          outboundDistanceKm,
          actualDistanceKm,
          fuelStockDepart,
          fuelAvgPrice,
          fuelTotalRpDepart,
          ...(fuelStockRemaining !== null ? { fuelStockRemaining } : {}),
          fuelUsedLiter,
          kmPerLiter,
          totalAllowanceRp: nextTotalAllowanceRp,
          balanceDifferenceRp,
          ...(dto.arrivalAiDetectedKm !== undefined
            ? { arrivalAiDetectedKm: dto.arrivalAiDetectedKm }
            : {}),
          ...(dto.arrivalAiConfidence !== undefined
            ? { arrivalAiConfidence: dto.arrivalAiConfidence }
            : {}),
          ...(dto.arrivalIsManualOverride !== undefined
            ? { arrivalIsManualOverride: dto.arrivalIsManualOverride }
            : {}),
          arrivalOdometerPhotoUrl: photoUrl,
          ...(dto.notes !== undefined
            ? { notes: dto.notes?.trim() || null }
            : {}),
        },
      });

      // Log ARRIVE GPS point jika koordinat tersedia
      if (
        dto.lat !== undefined &&
        dto.lng !== undefined &&
        Number.isFinite(dto.lat) &&
        Number.isFinite(dto.lng)
      ) {
        const now = new Date();
        await tx.gpsTrack.create({
          data: {
            spjId: id,
            vehicleId: existing.vehicleId,
            driverId: existing.driverId,
            latitude: dto.lat,
            longitude: dto.lng,
            speedKmh: 0,
            accuracyMeters: this.clampAccuracy(dto.accuracyMeters),
            eventType: 'ARRIVE',
            recordedAt: now,
          },
        });

        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: {
            lastLat: dto.lat,
            lastLng: dto.lng,
            lastSpeed: 0,
            lastTrackedAt: now,
          },
        });
      }
    });

    return this.findOne(id);
  }

  /** Tahap 4 — Transisi ARRIVED -> RETURNING_TO_HO (POST /api/v1/spj/:id/return-depart) */
  async returnDepart(id: number, dto: ReturnDepartSpjDto) {
    try {
      return await this.executeReturnDepart(id, dto);
    } catch (err) {
      if (
        err instanceof BadRequestException ||
        err instanceof NotFoundException ||
        err instanceof ConflictException ||
        err instanceof ForbiddenException
      ) {
        throw err;
      }
      console.error('[SPJ RETURN_DEPART ERROR]', err);
      const msg = err instanceof Error ? err.message : String(err);
      throw new InternalServerErrorException(msg);
    }
  }

  private async executeReturnDepart(id: number, dto: ReturnDepartSpjDto) {
    const existing = await this.prisma.spjOrder.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Data SPJ tidak ditemukan.');
    }
    if (existing.status !== 'ARRIVED') {
      throw new BadRequestException(
        `Hanya SPJ berstatus ARRIVED yang dapat memulai perjalanan kembali ke Head Office (status saat ini: ${existing.status}).`,
      );
    }

    const kmReturnDepart = Math.max(
      0,
      Math.round(Number(dto.kmReturnDepart ?? existing.kmArrival ?? existing.kmDepart)),
    );
    if (existing.kmArrival !== null && kmReturnDepart < existing.kmArrival) {
      throw new BadRequestException(
        `KM Berangkat Kembali (${kmReturnDepart}) tidak boleh lebih kecil dari KM Tiba Tujuan (${existing.kmArrival}).`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.spjOrder.update({
        where: { id },
        data: {
          status: 'RETURNING_TO_HO' as SpjStatus,
          returnDepartDate: new Date(dto.returnDepartDate),
          returnDepartTime: this.parseTimeToDate(dto.returnDepartTime ?? '08:00'),
          kmReturnDepart,
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        } as any,
      });

      if (
        dto.lat !== undefined &&
        dto.lng !== undefined &&
        Number.isFinite(dto.lat) &&
        Number.isFinite(dto.lng)
      ) {
        const now = new Date();
        await tx.gpsTrack.create({
          data: {
            spjId: id,
            vehicleId: existing.vehicleId,
            driverId: existing.driverId,
            latitude: dto.lat,
            longitude: dto.lng,
            speedKmh: 0,
            accuracyMeters: this.clampAccuracy(dto.accuracyMeters),
            eventType: 'RETURN_DEPART' as any,
            recordedAt: now,
          },
        });
        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: {
            lastLat: dto.lat,
            lastLng: dto.lng,
            lastSpeed: 0,
            lastTrackedAt: now,
          },
        });
      }
    });

    return this.findOne(id);
  }

  /** Tahap 5 — Transisi RETURNING_TO_HO -> RETURNED_TO_HO (POST /api/v1/spj/:id/return-arrive) */
  async returnArrive(
    id: number,
    dto: ReturnArriveSpjDto,
    odometerPhoto?: Express.Multer.File,
  ) {
    try {
      const existing: any = await this.prisma.spjOrder.findUnique({
        where: { id },
        include: { fuelLogs: true, allowanceLogs: true },
      });
      if (!existing) {
        throw new NotFoundException('Data SPJ tidak ditemukan.');
      }
      if (existing.status !== 'RETURNING_TO_HO') {
        throw new BadRequestException(
          `Hanya SPJ berstatus RETURNING_TO_HO yang dapat dicatat tiba di Head Office (status saat ini: ${existing.status}).`,
        );
      }

      const baseReturnKm =
        existing.kmReturnDepart ?? existing.kmArrival ?? existing.kmDepart;
      const kmReturnArrival = Math.max(0, Math.round(Number(dto.kmReturnArrival)));
      if (kmReturnArrival < baseReturnKm) {
        throw new BadRequestException(
          `KM Tiba Head Office (${kmReturnArrival}) tidak boleh lebih kecil dari KM Berangkat Kembali (${baseReturnKm}).`,
        );
      }

      let photoUrl = existing.returnArrivalOdometerPhotoUrl ?? null;
      if (odometerPhoto) {
        photoUrl = await this.mediaStorage.saveCompressedImage(
          odometerPhoto,
          'odometer',
        );
      }

      const returnArrivalDateObj = new Date(dto.returnArrivalDate);
      const departDateObj = new Date(existing.departDate);
      const diffDays =
        Math.floor(
          (returnArrivalDateObj.getTime() - departDateObj.getTime()) /
            (1000 * 60 * 60 * 24),
        ) + 1;
      const actualDays = dto.actualDays
        ? Math.max(1, Math.round(Number(dto.actualDays)))
        : Math.max(1, diffDays);

      const outboundDistanceKm =
        existing.kmArrival !== null
          ? Math.max(0, existing.kmArrival - existing.kmDepart)
          : Number(existing.outboundDistanceKm ?? 0);
      const returnDistanceKm = Math.max(0, kmReturnArrival - baseReturnKm);
      const actualDistanceKm = Math.max(0, kmReturnArrival - existing.kmDepart);

      // Recalculate exact round-trip weighted average fuel cost (PRD 01 Section 2.1 & 2.2)
      const stockInitial = Number(existing.fuelStockInitial ?? 0);
      const priceInitial = Number(existing.fuelPriceInitial ?? 0);
      const homeLiters = existing.fuelLogs
        .filter((f: any) => f.category === 'HOME')
        .reduce((sum: number, f: any) => sum + Number(f.liters ?? 0), 0);
      const goLiters = existing.fuelLogs
        .filter((f: any) => f.category === 'GO')
        .reduce((sum: number, f: any) => sum + Number(f.liters ?? 0), 0);
      const totalRefillLiters = homeLiters + goLiters;
      const totalRefillValue = existing.fuelLogs.reduce(
        (sum: number, f: any) =>
          sum + Number(f.liters ?? 0) * Number(f.pricePerLiter ?? 0),
        0,
      );
      const fuelStockDepart = stockInitial + homeLiters;
      const totalPoolLiters = stockInitial + totalRefillLiters;
      const fuelAvgPrice =
        totalPoolLiters > 0
          ? Math.round(
              ((stockInitial * priceInitial + totalRefillValue) / totalPoolLiters) *
                100,
            ) / 100
          : 0;
      const fuelTotalRpDepart =
        Math.round(fuelStockDepart * fuelAvgPrice * 100) / 100;

      const fuelStockRemaining = Math.max(0, Number(dto.fuelStockRemaining ?? 0));
      const fuelUsedLiter = Math.max(
        0,
        Math.round((fuelStockDepart + goLiters - fuelStockRemaining) * 10000) /
          10000,
      );
      const kmPerLiterRaw =
        fuelUsedLiter > 0
          ? Math.round((actualDistanceKm / fuelUsedLiter) * 10000) / 10000
          : 0;
      const kmPerLiter = Number.isFinite(kmPerLiterRaw)
        ? Math.min(9999.9999, Math.max(0, kmPerLiterRaw))
        : 0;

      await this.prisma.$transaction(async (tx) => {
        let nextTotalAllowanceRp = Number(existing.totalAllowanceRp ?? 0);

        const shouldAutoAllowance = dto.autoGenerateAllowances !== false;
        if (shouldAutoAllowance) {
          await tx.allowanceLog.deleteMany({ where: { spjId: id } });
          const defaultMeal = 75000;
          const defaultPocket = 50000;
          const crewList: Array<{
            driverId: number;
            roleType: 'DRIVER' | 'ASISTEN_DRIVER';
          }> = [{ driverId: existing.driverId, roleType: 'DRIVER' }];
          if (existing.assistantDriverId) {
            crewList.push({
              driverId: existing.assistantDriverId,
              roleType: 'ASISTEN_DRIVER',
            });
          }

          let generatedSum = 0;
          for (const c of crewList) {
            const totalMealRp = actualDays * defaultMeal;
            const totalPocketMoneyRp = actualDays * defaultPocket;
            const totalAllowanceRp = totalMealRp + totalPocketMoneyRp;
            generatedSum += totalAllowanceRp;

            await tx.allowanceLog.create({
              data: {
                spjId: id,
                driverId: c.driverId,
                roleType: c.roleType,
                daysData: existing.estDays || actualDays,
                daysActual: actualDays,
                mealAllowancePerDay: defaultMeal,
                totalMealRp,
                pocketMoneyPerDay: defaultPocket,
                totalPocketMoneyRp,
                totalAllowanceRp,
              },
            });
          }
          nextTotalAllowanceRp = generatedSum;
        }

        const totalExpensesRp =
          Number(existing.totalFuelRp ?? 0) +
          nextTotalAllowanceRp +
          Number(existing.totalOtherExpenseRp ?? 0) +
          Number(existing.totalServiceRp ?? 0);
        const balanceDifferenceRp =
          Number(existing.cashAdvanceRp ?? 0) - totalExpensesRp;

        await tx.spjOrder.update({
          where: { id },
          data: {
            status: 'RETURNED_TO_HO' as SpjStatus,
            returnArrivalDate: returnArrivalDateObj,
            returnArrivalTime: this.parseTimeToDate(dto.returnArrivalTime ?? '17:00'),
            kmReturnArrival,
            outboundDistanceKm,
            returnDistanceKm,
            actualDistanceKm,
            actualDays,
            fuelStockDepart,
            fuelAvgPrice,
            fuelTotalRpDepart,
            fuelStockRemaining,
            fuelUsedLiter,
            kmPerLiter,
            totalAllowanceRp: nextTotalAllowanceRp,
            balanceDifferenceRp,
            ...(dto.returnArrivalAiDetectedKm !== undefined
              ? { returnArrivalAiDetectedKm: dto.returnArrivalAiDetectedKm }
              : {}),
            ...(dto.returnArrivalAiConfidence !== undefined
              ? { returnArrivalAiConfidence: dto.returnArrivalAiConfidence }
              : {}),
            ...(dto.returnArrivalIsManualOverride !== undefined
              ? { returnArrivalIsManualOverride: dto.returnArrivalIsManualOverride }
              : {}),
            returnArrivalOdometerPhotoUrl: photoUrl,
            ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
          } as any,
        });

        if (
          dto.lat !== undefined &&
          dto.lng !== undefined &&
          Number.isFinite(dto.lat) &&
          Number.isFinite(dto.lng)
        ) {
          const now = new Date();
          await tx.gpsTrack.create({
            data: {
              spjId: id,
              vehicleId: existing.vehicleId,
              driverId: existing.driverId,
              latitude: dto.lat,
              longitude: dto.lng,
              speedKmh: 0,
              accuracyMeters: this.clampAccuracy(dto.accuracyMeters),
              eventType: 'RETURN_ARRIVE' as any,
              recordedAt: now,
            },
          });
          await tx.vehicle.update({
            where: { id: existing.vehicleId },
            data: {
              lastLat: dto.lat,
              lastLng: dto.lng,
              lastSpeed: 0,
              lastTrackedAt: now,
            },
          });
        }
      });

      return this.findOne(id);
    } catch (err) {
      if (
        err instanceof BadRequestException ||
        err instanceof NotFoundException ||
        err instanceof ConflictException ||
        err instanceof ForbiddenException
      ) {
        throw err;
      }
      console.error('[SPJ RETURN_ARRIVE ERROR]', err);
      const msg = err instanceof Error ? err.message : String(err);
      throw new InternalServerErrorException(msg);
    }
  }

  async remove(id: number) {
    const existing = await this.prisma.spjOrder.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Data SPJ tidak ditemukan.');
    }
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        'Hanya SPJ berstatus DRAFT yang dapat dihapus. SPJ yang sudah berjalan/selesai tersimpan sebagai arsip audit.',
      );
    }

    await this.prisma.spjOrder.delete({ where: { id } });
    return { deleted: true, id };
  }
}
