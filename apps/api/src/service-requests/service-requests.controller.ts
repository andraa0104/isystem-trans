import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateServiceRequestDto,
  ListQueryDto,
  MarkInvoicedDto,
  MarkPaidDto,
  PayVendorDto,
  UpdateServiceRequestDto,
} from './dto/service-request.dto';
import { ServiceRequestsService } from './service-requests.service';

interface AuthReq {
  user?: { userId?: number; role?: string };
}

@UseGuards(JwtAuthGuard)
@Controller('service-requests')
export class ServiceRequestsController {
  constructor(private readonly service: ServiceRequestsService) {}

  @Get()
  async findAll(@Req() req: AuthReq, @Query() query: ListQueryDto) {
    await this.service.verifyPermission(req.user, 'canView');
    return this.service.findAll(query.month, query.year);
  }

  @Get('options')
  async options(@Req() req: AuthReq) {
    await this.service.verifyPermission(req.user, 'canView');
    return this.service.getFormOptions();
  }

  @Get(':id')
  async findOne(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.service.verifyPermission(req.user, 'canView');
    return this.service.findOne(id);
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() dto: CreateServiceRequestDto) {
    await this.service.verifyPermission(req.user, 'canCreate');
    return this.service.create(req.user!.userId!, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateServiceRequestDto,
  ) {
    await this.service.verifyPermission(req.user, 'canEdit');
    return this.service.update(id, dto, req.user!.userId!);
  }

  @Post(':id/invoice')
  async issueInvoice(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MarkInvoicedDto,
  ) {
    await this.service.verifyPermission(req.user, 'canApprove');
    return this.service.issueInvoice(id, dto.invoiceDate, req.user!.userId!);
  }

  @Post(':id/mark-paid')
  async markPaid(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MarkPaidDto,
  ) {
    await this.service.verifyPermission(req.user, 'canApprove');
    return this.service.markPaid(
      id,
      dto.paymentNumber,
      dto.paymentMethod,
      dto.paidDate,
      req.user!.userId!,
      dto.customerName,
    );
  }

  @Post(':id/vendor-payment')
  async payVendor(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayVendorDto,
  ) {
    await this.service.verifyPermission(req.user, 'canApprove');
    return this.service.payVendor(id, dto, req.user!.userId!);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.service.verifyPermission(req.user, 'canDelete');
    return this.service.remove(id);
  }
}
