import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async verifyPermission(
    user: { userId?: number; role?: string } | undefined,
  ) {
    if (!user?.userId) {
      throw new ForbiddenException('Sesi pengguna tidak valid.');
    }
    if (user.role === 'SUPER_ADMIN') return;

    const perm = await this.prisma.userMenuPermission.findFirst({
      where: { userId: user.userId, menu: { code: 'dashboard' } },
    });
    if (!perm || !perm.canView) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk melihat Dashboard.',
      );
    }
  }

  async getSummary() {
    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const endOfMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59),
    );

    const [
      vehicles,
      monthlyFuelAgg,
      allSpjStatuses,
      monthlySpjs,
      recentSpjRows,
      pendingSettlementRows,
    ] = await Promise.all([
      this.prisma.vehicle.findMany({
        orderBy: { vehicleCode: 'asc' },
        select: {
          id: true,
          vehicleCode: true,
          plateNumber: true,
          vehicleType: true,
          currentKm: true,
          currentFuelStock: true,
          currentFuelAvgPrice: true,
          lastLat: true,
          lastLng: true,
          lastSpeed: true,
          lastTrackedAt: true,
          isActive: true,
          spjOrders: {
            where: { status: { in: ['ON_TRIP', 'RETURNING_TO_HO'] as any } },
            select: {
              id: true,
              spjCode: true,
              customerName: true,
              destination: true,
              departDate: true,
              driver: { select: { id: true, name: true, phone: true } },
            },
            take: 1,
          },
        },
      }),
      this.prisma.fuelLog.aggregate({
        where: {
          refillDate: { gte: startOfMonth, lte: endOfMonth },
        },
        _sum: { totalRp: true, liters: true },
        _count: { id: true },
      }),
      this.prisma.spjOrder.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      this.prisma.spjOrder.findMany({
        where: {
          spjDate: { gte: startOfMonth, lte: endOfMonth },
        },
        select: {
          actualDistanceKm: true,
          fuelUsedLiter: true,
          kmPerLiter: true,
          cashAdvanceRp: true,
          totalFuelRp: true,
          totalAllowanceRp: true,
          totalOtherExpenseRp: true,
          totalServiceRp: true,
        },
      }),
      this.prisma.spjOrder.findMany({
        orderBy: [{ spjNumber: 'desc' }, { id: 'desc' }],
        take: 8,
        select: {
          id: true,
          spjNumber: true,
          spjCode: true,
          spjDate: true,
          customerName: true,
          destination: true,
          status: true,
          kmDepart: true,
          kmArrival: true,
          actualDistanceKm: true,
          cashAdvanceRp: true,
          totalFuelRp: true,
          totalAllowanceRp: true,
          totalOtherExpenseRp: true,
          totalServiceRp: true,
          balanceDifferenceRp: true,
          vehicle: {
            select: {
              id: true,
              vehicleCode: true,
              plateNumber: true,
              vehicleType: true,
            },
          },
          driver: { select: { id: true, name: true } },
          _count: { select: { gpsTracks: true } },
        },
      }),
      this.prisma.spjOrder.findMany({
        where: {
          status: { in: ['RETURNED_TO_HO', 'ARRIVED', 'VERIFIED_ACCOUNTING'] as any },
        },
        orderBy: [{ arrivalDate: 'asc' }, { id: 'asc' }],
        take: 6,
        select: {
          id: true,
          spjCode: true,
          customerName: true,
          destination: true,
          status: true,
          arrivalDate: true,
          cashAdvanceRp: true,
          balanceDifferenceRp: true,
          vehicle: { select: { plateNumber: true } },
          driver: { select: { name: true } },
        },
      }),
    ]);

    const statusBreakdown: Record<string, number> = {
      DRAFT: 0,
      ON_TRIP: 0,
      ARRIVED: 0,
      RETURNING_TO_HO: 0,
      RETURNED_TO_HO: 0,
      VERIFIED_ACCOUNTING: 0,
      CLOSED: 0,
    };
    for (const row of allSpjStatuses) {
      statusBreakdown[row.status] = row._count.id;
    }

    const activeVehicles = vehicles.filter((v) => v.isActive);
    const fleetOnTripCount = activeVehicles.filter(
      (v) => v.spjOrders.length > 0,
    ).length;
    const fleetReadyCount = activeVehicles.length - fleetOnTripCount;

    const totalFuelTankLiters = activeVehicles.reduce(
      (sum, v) => sum + Number(v.currentFuelStock ?? 0),
      0,
    );
    const totalFuelTankValueRp = activeVehicles.reduce(
      (sum, v) =>
        sum +
        Number(v.currentFuelStock ?? 0) * Number(v.currentFuelAvgPrice ?? 0),
      0,
    );

    const monthlyDistanceKm = monthlySpjs.reduce(
      (sum, s) => sum + Number(s.actualDistanceKm ?? 0),
      0,
    );
    const monthlyFuelUsedLiters = monthlySpjs.reduce(
      (sum, s) => sum + Number(s.fuelUsedLiter ?? 0),
      0,
    );
    const avgKmPerLiter =
      monthlyFuelUsedLiters > 0
        ? Math.round((monthlyDistanceKm / monthlyFuelUsedLiters) * 100) / 100
        : 0;
    const monthlyCashAdvanceRp = monthlySpjs.reduce(
      (sum, s) => sum + Number(s.cashAdvanceRp ?? 0),
      0,
    );
    const monthlyExpensesRp = monthlySpjs.reduce(
      (sum, s) =>
        sum +
        Number(s.totalFuelRp ?? 0) +
        Number(s.totalAllowanceRp ?? 0) +
        Number(s.totalOtherExpenseRp ?? 0) +
        Number(s.totalServiceRp ?? 0),
      0,
    );

    return {
      generatedAt: now.toISOString(),
      periodLabel: new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
      }).format(now),
      kpis: {
        activeTrips:
          (statusBreakdown.ON_TRIP ?? 0) + (statusBreakdown.RETURNING_TO_HO ?? 0),
        monthlyFuelSpendRp: Math.round(Number(monthlyFuelAgg._sum.totalRp ?? 0)),
        monthlyFuelLiters:
          Math.round(Number(monthlyFuelAgg._sum.liters ?? 0) * 100) / 100,
        monthlyFuelRefills: monthlyFuelAgg._count.id,
        fleetReady: fleetReadyCount,
        fleetTotal: activeVehicles.length,
        fleetOnTrip: fleetOnTripCount,
        pendingSettlement:
          (statusBreakdown.RETURNED_TO_HO ?? 0) +
          (statusBreakdown.ARRIVED ?? 0) +
          (statusBreakdown.VERIFIED_ACCOUNTING ?? 0),
        monthlyDistanceKm,
        avgKmPerLiter,
        monthlyCashAdvanceRp: Math.round(monthlyCashAdvanceRp),
        monthlyExpensesRp: Math.round(monthlyExpensesRp),
        totalFuelTankLiters: Math.round(totalFuelTankLiters * 100) / 100,
        totalFuelTankValueRp: Math.round(totalFuelTankValueRp),
      },
      statusBreakdown,
      fleetStatus: activeVehicles.map((v) => {
        const activeTrip = v.spjOrders[0] ?? null;
        return {
          vehicleId: v.id,
          vehicleCode: v.vehicleCode,
          plateNumber: v.plateNumber,
          vehicleType: v.vehicleType,
          currentKm: v.currentKm ?? 0,
          currentFuelStock: Number(v.currentFuelStock ?? 0),
          currentFuelAvgPrice: Number(v.currentFuelAvgPrice ?? 0),
          latitude: v.lastLat !== null ? Number(v.lastLat) : null,
          longitude: v.lastLng !== null ? Number(v.lastLng) : null,
          speedKmh: v.lastSpeed !== null ? Number(v.lastSpeed) : 0,
          lastTrackedAt: v.lastTrackedAt ? v.lastTrackedAt.toISOString() : null,
          status: activeTrip ? ('ON_TRIP' as const) : ('READY' as const),
          activeTrip: activeTrip
            ? {
                id: activeTrip.id,
                spjCode: activeTrip.spjCode,
                customerName: activeTrip.customerName,
                destination: activeTrip.destination,
                driverName: activeTrip.driver.name,
                driverPhone: activeTrip.driver.phone ?? null,
                departDate: activeTrip.departDate.toISOString().slice(0, 10),
              }
            : null,
        };
      }),
      recentSpj: recentSpjRows.map((s) => {
        const totalExpensesRp =
          Number(s.totalFuelRp ?? 0) +
          Number(s.totalAllowanceRp ?? 0) +
          Number(s.totalOtherExpenseRp ?? 0) +
          Number(s.totalServiceRp ?? 0);
        return {
          id: s.id,
          spjNumber: s.spjNumber,
          spjCode: s.spjCode,
          spjDate: s.spjDate.toISOString().slice(0, 10),
          customerName: s.customerName,
          destination: s.destination,
          status: s.status,
          kmDepart: s.kmDepart,
          kmArrival: s.kmArrival,
          actualDistanceKm: s.actualDistanceKm,
          cashAdvanceRp: Number(s.cashAdvanceRp ?? 0),
          totalExpensesRp,
          balanceDifferenceRp: Number(s.balanceDifferenceRp ?? 0),
          vehicle: s.vehicle,
          driverName: s.driver.name,
          gpsPointsCount: s._count.gpsTracks,
        };
      }),
      pendingSettlements: pendingSettlementRows.map((p) => ({
        id: p.id,
        spjCode: p.spjCode,
        customerName: p.customerName,
        destination: p.destination,
        status: p.status,
        arrivalDate: p.arrivalDate ? p.arrivalDate.toISOString().slice(0, 10) : null,
        plateNumber: p.vehicle.plateNumber,
        driverName: p.driver.name,
        cashAdvanceRp: Number(p.cashAdvanceRp ?? 0),
        balanceDifferenceRp: Number(p.balanceDifferenceRp ?? 0),
      })),
    };
  }
}
