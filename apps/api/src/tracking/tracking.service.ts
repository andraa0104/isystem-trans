import {
  BadRequestException,
  Injectable,
  MessageEvent,
  NotFoundException,
} from '@nestjs/common';
import { GpsEventType } from '@prisma/client';
import {
  Observable,
  Subject,
  concat,
  from,
  interval,
  map,
  merge,
} from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { BatchGpsDto } from './dto/tracking.dto';

export interface FleetPositionPayload {
  vehicleId: number;
  vehicleCode: string;
  plateNumber: string;
  vehicleType: string;
  latitude: number | null;
  longitude: number | null;
  speedKmh: number;
  lastTrackedAt: string | null;
  status: 'ON_TRIP' | 'READY' | 'INACTIVE';
  activeTrip: {
    id: number;
    spjCode: string;
    customerName: string;
    destination: string;
    driverName: string;
  } | null;
}

@Injectable()
export class TrackingService {
  private readonly stream$ = new Subject<{
    type: 'position_update';
    payload: FleetPositionPayload;
  }>();

  constructor(private readonly prisma: PrismaService) {}

  async getFleetSnapshot(): Promise<FleetPositionPayload[]> {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { isActive: true },
      orderBy: { vehicleCode: 'asc' },
      select: {
        id: true,
        vehicleCode: true,
        plateNumber: true,
        vehicleType: true,
        lastLat: true,
        lastLng: true,
        lastSpeed: true,
        lastTrackedAt: true,
        isActive: true,
        spjOrders: {
          where: { status: 'ON_TRIP' },
          select: {
            id: true,
            spjCode: true,
            customerName: true,
            destination: true,
            driver: { select: { name: true } },
          },
          take: 1,
        },
      },
    });

    return vehicles.map((v) => {
      const active = v.spjOrders[0] ?? null;
      return {
        vehicleId: v.id,
        vehicleCode: v.vehicleCode,
        plateNumber: v.plateNumber,
        vehicleType: v.vehicleType,
        latitude: v.lastLat !== null ? Number(v.lastLat) : null,
        longitude: v.lastLng !== null ? Number(v.lastLng) : null,
        speedKmh: v.lastSpeed !== null ? Number(v.lastSpeed) : 0,
        lastTrackedAt: v.lastTrackedAt ? v.lastTrackedAt.toISOString() : null,
        status: !v.isActive ? 'INACTIVE' : active ? 'ON_TRIP' : 'READY',
        activeTrip: active
          ? {
              id: active.id,
              spjCode: active.spjCode,
              customerName: active.customerName,
              destination: active.destination,
              driverName: active.driver.name,
            }
          : null,
      };
    });
  }

  /**
   * PRD 03 Section 5.5: GET /api/v1/tracking/stream (@Sse)
   * Mengirim snapshot awal posisi seluruh armada + stream update real-time + heartbeat 25 detik.
   */
  getStreamObservable(): Observable<MessageEvent> {
    const initialSnapshot$ = from(this.getFleetSnapshot()).pipe(
      map(
        (fleet): MessageEvent => ({
          type: 'snapshot',
          data: {
            timestamp: new Date().toISOString(),
            fleet,
          },
        }),
      ),
    );

    const liveUpdates$ = this.stream$.asObservable().pipe(
      map(
        (evt): MessageEvent => ({
          type: evt.type,
          data: {
            timestamp: new Date().toISOString(),
            vehicle: evt.payload,
          },
        }),
      ),
    );

    const heartbeat$ = interval(25000).pipe(
      map(
        (): MessageEvent => ({
          type: 'heartbeat',
          data: { timestamp: new Date().toISOString() },
        }),
      ),
    );

    return concat(initialSnapshot$, merge(liveUpdates$, heartbeat$));
  }

  /**
   * PRD 03 Section 5.5: POST /api/v1/tracking/batch
   * Menerima batch titik GPS offline/online dari Driver Mobile App, update vehicles.last_lat/lng,
   * lalu broadcast ke semua Admin Dashboard yang tersambung ke SSE.
   */
  async ingestBatch(dto: BatchGpsDto) {
    if (!dto.points || dto.points.length === 0) {
      throw new BadRequestException('Daftar titik GPS tidak boleh kosong.');
    }

    const spjIds = Array.from(new Set(dto.points.map((p) => p.spjId)));
    const spjRows = await this.prisma.spjOrder.findMany({
      where: { id: { in: spjIds } },
      select: {
        id: true,
        spjCode: true,
        customerName: true,
        destination: true,
        status: true,
        vehicleId: true,
        driverId: true,
        vehicle: {
          select: {
            id: true,
            vehicleCode: true,
            plateNumber: true,
            vehicleType: true,
            isActive: true,
          },
        },
        driver: { select: { name: true } },
      },
    });

    const spjMap = new Map(spjRows.map((s) => [s.id, s]));
    const validRecords: Array<{
      spjId: number;
      vehicleId: number;
      driverId: number;
      latitude: number;
      longitude: number;
      speedKmh: number;
      accuracyMeters: number | null;
      eventType: GpsEventType;
      recordedAt: Date;
    }> = [];

    const latestPerVehicle = new Map<
      number,
      {
        spj: (typeof spjRows)[number];
        latitude: number;
        longitude: number;
        speedKmh: number;
        recordedAt: Date;
      }
    >();

    for (const pt of dto.points) {
      const spj = spjMap.get(pt.spjId);
      if (!spj) continue;
      const recordedAt = new Date(pt.recordedAt);
      if (Number.isNaN(recordedAt.getTime())) continue;

      const speedKmh = Math.max(0, Number(pt.speedKmh ?? 0));
      validRecords.push({
        spjId: spj.id,
        vehicleId: spj.vehicleId,
        driverId: spj.driverId,
        latitude: pt.latitude,
        longitude: pt.longitude,
        speedKmh,
        accuracyMeters: pt.accuracyMeters ?? null,
        eventType: pt.eventType ?? GpsEventType.INTERVAL,
        recordedAt,
      });

      const prev = latestPerVehicle.get(spj.vehicleId);
      if (!prev || recordedAt.getTime() >= prev.recordedAt.getTime()) {
        latestPerVehicle.set(spj.vehicleId, {
          spj,
          latitude: pt.latitude,
          longitude: pt.longitude,
          speedKmh,
          recordedAt,
        });
      }
    }

    if (validRecords.length === 0) {
      throw new BadRequestException('Tidak ada titik GPS valid yang cocok dengan SPJ.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.gpsTrack.createMany({ data: validRecords });

      for (const [vehicleId, latest] of latestPerVehicle.entries()) {
        await tx.vehicle.update({
          where: { id: vehicleId },
          data: {
            lastLat: latest.latitude,
            lastLng: latest.longitude,
            lastSpeed: latest.speedKmh,
            lastTrackedAt: latest.recordedAt,
          },
        });
      }
    });

    // Broadcast real-time SSE ke Dashboard Admin
    for (const [, latest] of latestPerVehicle.entries()) {
      const { spj } = latest;
      this.stream$.next({
        type: 'position_update',
        payload: {
          vehicleId: spj.vehicle.id,
          vehicleCode: spj.vehicle.vehicleCode,
          plateNumber: spj.vehicle.plateNumber,
          vehicleType: spj.vehicle.vehicleType,
          latitude: latest.latitude,
          longitude: latest.longitude,
          speedKmh: latest.speedKmh,
          lastTrackedAt: latest.recordedAt.toISOString(),
          status: spj.status === 'ON_TRIP' ? 'ON_TRIP' : 'READY',
          activeTrip:
            spj.status === 'ON_TRIP'
              ? {
                  id: spj.id,
                  spjCode: spj.spjCode,
                  customerName: spj.customerName,
                  destination: spj.destination,
                  driverName: spj.driver.name,
                }
              : null,
        },
      });
    }

    return {
      inserted: validRecords.length,
      vehiclesUpdated: latestPerVehicle.size,
    };
  }

  /** PRD 03 Section 5.5: GET /api/v1/tracking/spj/:spjId/route */
  async getSpjRoute(spjId: number) {
    const spj = await this.prisma.spjOrder.findUnique({
      where: { id: spjId },
      select: {
        id: true,
        spjCode: true,
        customerName: true,
        destination: true,
        status: true,
        vehicle: { select: { plateNumber: true, vehicleType: true } },
        driver: { select: { name: true } },
      },
    });
    if (!spj) {
      throw new NotFoundException('SPJ tidak ditemukan.');
    }

    const tracks = await this.prisma.gpsTrack.findMany({
      where: { spjId },
      orderBy: { recordedAt: 'asc' },
      take: 500,
    });

    return {
      spj: {
        id: spj.id,
        spjCode: spj.spjCode,
        customerName: spj.customerName,
        destination: spj.destination,
        status: spj.status,
        plateNumber: spj.vehicle.plateNumber,
        vehicleType: spj.vehicle.vehicleType,
        driverName: spj.driver.name,
      },
      points: tracks.map((t) => ({
        id: String(t.id),
        latitude: Number(t.latitude),
        longitude: Number(t.longitude),
        speedKmh: Number(t.speedKmh ?? 0),
        accuracyMeters: t.accuracyMeters !== null ? Number(t.accuracyMeters) : null,
        eventType: t.eventType,
        recordedAt: t.recordedAt.toISOString(),
      })),
    };
  }
}
