import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateServiceRequestDto,
  PayVendorDto,
  ServiceRequestItemDto,
  UpdateServiceRequestDto,
} from './dto/service-request.dto';

const REQUEST_INCLUDE = {
  creator: { select: { id: true, name: true, username: true } },
  items: {
    orderBy: { lineNo: 'asc' as const },
    include: {
      vehicle: { select: { id: true, plateNumber: true, vehicleType: true } },
      driver: { select: { id: true, name: true } },
    },
  },
  histories: {
    orderBy: { createdAt: 'desc' as const },
    include: {
      actor: { select: { id: true, name: true, username: true } },
    },
  },
  payments: {
    orderBy: { paidDate: 'desc' as const },
  },
  vendorPayments: {
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.ServiceRequestInclude;

type RequestWithRelations = Prisma.ServiceRequestGetPayload<{
  include: typeof REQUEST_INCLUDE;
}>;

@Injectable()
export class ServiceRequestsService {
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
      where: { userId: user.userId, menu: { code: 'service_requests' } },
    });
    if (!perm || !perm[action]) {
      throw new ForbiddenException(
        'Anda tidak memiliki hak akses untuk aksi ini pada menu Request Jasa.',
      );
    }
  }

  private dateOnly(val: Date | null | undefined): string | null {
    return val ? val.toISOString().slice(0, 10) : null;
  }

  private formatCode(num: number, year: number) {
    return `${String(num).padStart(4, '0')} - SJT/${year}`;
  }

  private toDate(val?: string | null): Date | null {
    if (!val) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  private serialize(row: RequestWithRelations) {
    const items = row.items.map((it) => ({
      id: it.id,
      lineNo: it.lineNo,
      departDate: this.dateOnly(it.departDate),
      arrivalDate: this.dateOnly(it.arrivalDate),
      vehicleId: it.vehicleId,
      plateNumber: it.vehicle?.plateNumber ?? it.vehicleName ?? null,
      driverId: it.driverId,
      driverName: it.driver?.name ?? it.driverName ?? null,
      customerName: it.customerName,
      reference: it.reference ?? null,
      destination: it.destination,
      qty: Number(it.qty),
      unit: it.unit,
      price: Number(it.price),
      amountRp: Number(it.amountRp),
      shippingCostRp: Number(it.shippingCostRp),
    }));

    const totalAmountRp = items.reduce((s, i) => s + i.amountRp, 0);
    const totalShippingCostRp = items.reduce((s, i) => s + i.shippingCostRp, 0);
    const customers = Array.from(new Set(items.map((i) => i.customerName)));

    return {
      id: row.id,
      requestYear: row.requestYear,
      requestNumber: row.requestNumber,
      requestCode: row.requestCode,
      periodMonth: row.periodMonth,
      requestDate: this.dateOnly(row.requestDate),
      status: row.status,
      invoiceNumber: row.invoiceNumber,
      invoiceDate: this.dateOnly(row.invoiceDate),
      paidDate: this.dateOnly(row.paidDate),
      paymentNumber: row.paymentNumber,
      paymentMethod: row.paymentMethod,
      pphPercent: Number(row.pphPercent ?? 0),
      notes: row.notes,
      creator: row.creator,
      createdAt: row.createdAt,
      itemCount: items.length,
      customers,
      totalAmountRp,
      totalShippingCostRp,
      marginRp: totalAmountRp - totalShippingCostRp,
      items,
      histories: row.histories.map((h) => ({
        id: h.id,
        action: h.action,
        description: h.description,
        referenceNumber: h.referenceNumber,
        actor: h.actor,
        createdAt: h.createdAt,
      })),
      payments: (row.payments ?? []).map((p) => ({
        id: p.id,
        customerName: p.customerName,
        paymentNumber: p.paymentNumber,
        paymentMethod: p.paymentMethod,
        paidDate: this.dateOnly(p.paidDate),
        createdAt: p.createdAt,
      })),
      vendorPayments: (row.vendorPayments ?? []).map((vp) => ({
        id: vp.id,
        vendorName: vp.vendorName,
        paymentMethod: vp.paymentMethod,
        amountRp: Number(vp.amountRp),
        bankName: vp.bankName,
        accountNumber: vp.accountNumber,
        accountHolder: vp.accountHolder,
        paidDate: this.dateOnly(vp.paidDate),
        notes: vp.notes,
        createdAt: vp.createdAt,
      })),
    };
  }

  private normalizeItems(items: ServiceRequestItemDto[]) {
    return items.map((it, idx) => {
      const qty = Math.round(Number(it.qty) * 100) / 100;
      const price = Math.round(Number(it.price) * 100) / 100;
      if (!it.customerName?.trim()) {
        throw new BadRequestException(`Baris ${idx + 1}: nama customer wajib diisi.`);
      }
      if (!it.destination?.trim()) {
        throw new BadRequestException(`Baris ${idx + 1}: tujuan wajib diisi.`);
      }
      const depart = this.toDate(it.departDate);
      const arrival = this.toDate(it.arrivalDate);
      if (depart && arrival && arrival < depart) {
        throw new BadRequestException(
          `Baris ${idx + 1}: tanggal kedatangan tidak boleh sebelum tanggal keberangkatan.`,
        );
      }
      return {
        lineNo: idx + 1,
        departDate: depart,
        arrivalDate: arrival,
        vehicleId: it.vehicleId ?? null,
        vehicleName: it.vehicleName?.trim() || null,
        driverId: it.driverId ?? null,
        driverName: it.driverName?.trim() || null,
        customerName: it.customerName.trim(),
        reference: it.reference?.trim() || null,
        destination: it.destination.trim(),
        qty,
        unit: (it.unit || 'RIT').trim().toUpperCase(),
        price,
        amountRp: Math.round(qty * price * 100) / 100,
        shippingCostRp: Math.round(Number(it.shippingCostRp ?? 0) * 100) / 100,
      };
    });
  }

  async findAll(month?: number, year?: number) {
    const rows = await this.prisma.serviceRequest.findMany({
      where: {
        ...(year ? { requestYear: year } : {}),
        ...(month ? { periodMonth: month } : {}),
      },
      orderBy: [{ requestYear: 'desc' }, { requestNumber: 'desc' }],
      include: REQUEST_INCLUDE,
    });
    return rows.map((r) => this.serialize(r));
  }

  async getFormOptions() {
    const year = new Date().getFullYear();
    const [last, vehicles, drivers, customerRows] = await Promise.all([
      this.prisma.serviceRequest.findFirst({
        where: { requestYear: year },
        orderBy: { requestNumber: 'desc' },
        select: { requestNumber: true },
      }),
      this.prisma.vehicle.findMany({
        where: { isActive: true },
        orderBy: { vehicleCode: 'asc' },
        select: { id: true, plateNumber: true, vehicleType: true },
      }),
      this.prisma.driver.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, position: true },
      }),
      this.prisma.serviceRequestItem.findMany({
        distinct: ['customerName'],
        select: { customerName: true },
        orderBy: { customerName: 'asc' },
        take: 200,
      }),
    ]);

    const nextNumber = (last?.requestNumber ?? 0) + 1;
    return {
      nextCode: this.formatCode(nextNumber, year),
      vehicles,
      drivers,
      customers: customerRows.map((c) => c.customerName),
      units: ['RIT', 'KG', 'TON', 'UNIT', 'KOLI'],
    };
  }

  async findOne(id: number) {
    const row = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: REQUEST_INCLUDE,
    });
    if (!row) throw new NotFoundException('Data request jasa tidak ditemukan.');
    return this.serialize(row);
  }

  async create(userId: number, dto: CreateServiceRequestDto) {
    const items = this.normalizeItems(dto.items);
    const requestDate = this.toDate(dto.requestDate) ?? new Date();
    const requestYear = requestDate.getUTCFullYear();
    const periodMonth = requestDate.getUTCMonth() + 1;

    const id = await this.prisma.$transaction(async (tx) => {
      // Serialisasi penomoran per tahun agar tidak bentrok saat input bersamaan
      await tx.$queryRaw`SELECT id FROM service_requests WHERE request_year = ${requestYear} ORDER BY request_number DESC LIMIT 1 FOR UPDATE`;
      const last = await tx.serviceRequest.findFirst({
        where: { requestYear },
        orderBy: { requestNumber: 'desc' },
        select: { requestNumber: true },
      });
      const requestNumber = (last?.requestNumber ?? 0) + 1;

      const requestCode = this.formatCode(requestNumber, requestYear);
      const created = await tx.serviceRequest.create({
        data: {
          requestYear,
          requestNumber,
          requestCode,
          periodMonth,
          requestDate,
          pphPercent: dto.pphPercent ?? 0,
          notes: dto.notes?.trim() || null,
          createdBy: userId,
          items: { create: items },
          histories: {
            create: {
              action: 'CREATED',
              description: `Membuat request jasa ${requestCode} dengan ${items.length} baris data.`,
              referenceNumber: requestCode,
              actorId: userId,
            },
          },
        },
      });
      return created.id;
    });

    return this.findOne(id);
  }

  async update(id: number, dto: UpdateServiceRequestDto, userId?: number) {
    const existing = await this.prisma.serviceRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Data request jasa tidak ditemukan.');
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        'Hanya request jasa berstatus DRAFT yang dapat diubah. Invoice yang sudah terbit terkunci.',
      );
    }
    const items = this.normalizeItems(dto.items);
    const requestDate = this.toDate(dto.requestDate) ?? existing.requestDate;

    await this.prisma.$transaction(async (tx) => {
      await tx.serviceRequestItem.deleteMany({ where: { requestId: id } });
      await tx.serviceRequest.update({
        where: { id },
        data: {
          requestDate,
          periodMonth: requestDate.getUTCMonth() + 1,
          pphPercent: dto.pphPercent ?? 0,
          notes: dto.notes?.trim() || null,
          items: { create: items },
        },
      });
      await tx.serviceRequestHistory.create({
        data: {
          requestId: id,
          action: 'UPDATED',
          description: `Memperbarui data request jasa ${existing.requestCode} (${items.length} baris data).`,
          referenceNumber: existing.requestCode,
          actorId: userId ?? null,
        },
      });
    });

    return this.findOne(id);
  }

  /** Terbitkan invoice: DRAFT -> INVOICED + nomor invoice berurutan per tahun. */
  async issueInvoice(id: number, invoiceDate?: string, userId?: number) {
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: { items: { select: { id: true } } },
    });
    if (!existing) throw new NotFoundException('Data request jasa tidak ditemukan.');
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        `Invoice sudah diterbitkan untuk request ini (status: ${existing.status}).`,
      );
    }
    if (existing.items.length === 0) {
      throw new BadRequestException('Request jasa belum memiliki baris tagihan.');
    }

    const date = this.toDate(invoiceDate) ?? new Date();
    const invoiceNumber = `INV ${existing.requestCode}`;
    await this.prisma.$transaction(async (tx) => {
      await tx.serviceRequest.update({
        where: { id },
        data: {
          status: 'INVOICED',
          invoiceDate: date,
          invoiceNumber,
        },
      });
      await tx.serviceRequestHistory.create({
        data: {
          requestId: id,
          action: 'INVOICED',
          description: `Menerbitkan invoice ${invoiceNumber}. Rekap dikunci.`,
          referenceNumber: invoiceNumber,
          actorId: userId ?? null,
        },
      });
    });
    return this.findOne(id);
  }

  async markPaid(
    id: number,
    paymentNumber: string,
    paymentMethod: 'CASH' | 'TRANSFER',
    paidDate?: string,
    userId?: number,
    customerName?: string,
  ) {
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: { items: { select: { customerName: true } }, payments: true },
    });
    if (!existing) throw new NotFoundException('Data request jasa tidak ditemukan.');
    const allCustomers = Array.from(new Set(existing.items.map((i) => i.customerName)));
    const paidBeforeSet = new Set(existing.payments.map((p) => p.customerName));
    const hasUnpaidCustomers = allCustomers.some((c) => !paidBeforeSet.has(c));

    if (
      existing.status !== 'INVOICED' &&
      !(existing.status === 'PAID' && allCustomers.length > 1 && hasUnpaidCustomers)
    ) {
      throw new BadRequestException(
        'Hanya request jasa yang belum lunas penuh yang dapat ditandai lunas.',
      );
    }
    const cleanPaymentNumber = paymentNumber?.trim();
    if (!cleanPaymentNumber) {
      throw new BadRequestException('Nomor pembayaran wajib diisi.');
    }

    const targetCustomer = customerName?.trim() || (allCustomers.length === 1 ? allCustomers[0] : '');
    if (allCustomers.length > 1 && !targetCustomer) {
      throw new BadRequestException('Pilih customer yang sudah melakukan pembayaran.');
    }
    if (targetCustomer && !allCustomers.includes(targetCustomer)) {
      throw new BadRequestException('Customer tidak ditemukan pada rekap ini.');
    }

    const methodLabel = paymentMethod === 'CASH' ? 'Cash' : 'Transfer';
    const date = this.toDate(paidDate) ?? new Date();
    await this.prisma.$transaction(async (tx) => {
      if (targetCustomer) {
        await tx.serviceRequestPayment.upsert({
          where: {
            requestId_customerName: {
              requestId: id,
              customerName: targetCustomer,
            },
          },
          create: {
            requestId: id,
            customerName: targetCustomer,
            paymentNumber: cleanPaymentNumber,
            paymentMethod,
            paidDate: date,
          },
          update: {
            paymentNumber: cleanPaymentNumber,
            paymentMethod,
            paidDate: date,
          },
        });
      }

      const paidCustomerSet = new Set([
        ...existing.payments.map((p) => p.customerName),
        ...(targetCustomer ? [targetCustomer] : allCustomers),
      ]);
      const allPaid = allCustomers.every((c) => paidCustomerSet.has(c));

      if (allPaid) {
        await tx.serviceRequest.update({
          where: { id },
          data: {
            status: 'PAID',
            paidDate: date,
            paymentNumber: cleanPaymentNumber,
            paymentMethod,
          },
        });
      }

      await tx.serviceRequestHistory.create({
        data: {
          requestId: id,
          action: 'PAID',
          description: `Pelunasan invoice ${existing.invoiceNumber ?? existing.requestCode}${targetCustomer ? ` untuk ${targetCustomer}` : ''} melalui ${methodLabel} dengan no. pembayaran ${cleanPaymentNumber}.`,
          referenceNumber: cleanPaymentNumber,
          actorId: userId ?? null,
        },
      });
    });
    return this.findOne(id);
  }

  async payVendor(id: number, dto: PayVendorDto, userId?: number) {
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: { items: true, payments: true },
    });
    if (!existing) throw new NotFoundException('Data request jasa tidak ditemukan.');

    const hasCustomerPayment =
      existing.status === 'PAID' || (existing.payments?.length ?? 0) > 0;
    if (!hasCustomerPayment) {
      throw new BadRequestException(
        'Pembayaran ke rekanan hanya dapat dilakukan setelah ada pelunasan dari customer.',
      );
    }

    const vendorName = dto.vendorName?.trim();
    if (!vendorName) {
      throw new BadRequestException('Nama rekanan wajib diisi.');
    }

    if (dto.paymentMethod === 'TRANSFER') {
      if (!dto.bankName?.trim() || !dto.accountNumber?.trim() || !dto.accountHolder?.trim()) {
        throw new BadRequestException(
          'Untuk metode Transfer, Nama Bank, Nomor Rekening, dan Atas Nama wajib diisi.',
        );
      }
    }

    const date = this.toDate(dto.paidDate) ?? new Date();
    const methodLabel = dto.paymentMethod === 'CASH' ? 'Cash' : 'Transfer';

    await this.prisma.$transaction(async (tx) => {
      await tx.serviceRequestVendorPayment.create({
        data: {
          requestId: id,
          vendorName,
          paymentMethod: dto.paymentMethod,
          amountRp: Math.max(0, Number(dto.amountRp) || 0),
          bankName: dto.paymentMethod === 'TRANSFER' ? dto.bankName?.trim() || null : null,
          accountNumber:
            dto.paymentMethod === 'TRANSFER' ? dto.accountNumber?.trim() || null : null,
          accountHolder:
            dto.paymentMethod === 'TRANSFER' ? dto.accountHolder?.trim() || null : null,
          paidDate: date,
          notes: dto.notes?.trim() || null,
        },
      });

      await tx.serviceRequestHistory.create({
        data: {
          requestId: id,
          action: 'PAID',
          description: `Pembayaran ongkir ke rekanan/vendor ${vendorName} sebesar Rp ${Math.round(Number(dto.amountRp) || 0).toLocaleString('id-ID')} melalui ${methodLabel}${dto.paymentMethod === 'TRANSFER' ? ` (${dto.bankName?.trim()} ${dto.accountNumber?.trim()} a/n ${dto.accountHolder?.trim()})` : ''}.`,
          referenceNumber: dto.paymentMethod === 'TRANSFER' ? dto.accountNumber?.trim() || null : null,
          actorId: userId ?? null,
        },
      });
    });

    return this.findOne(id);
  }

  async remove(id: number) {
    const existing = await this.prisma.serviceRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Data request jasa tidak ditemukan.');
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        'Hanya request jasa berstatus DRAFT yang dapat dihapus.',
      );
    }
    await this.prisma.serviceRequest.delete({ where: { id } });
    return { deleted: true, id };
  }
}
