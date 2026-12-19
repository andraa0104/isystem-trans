import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  AddSettlementExpenseDto,
  ApproveSettlementDto,
  GenerateAllowancesDto,
  VerifySettlementDto,
} from './dto/settlement.dto';
import { SettlementsService } from './settlements.service';

interface AuthReq {
  user?: {
    userId?: number;
    role?: string;
  };
}

@UseGuards(JwtAuthGuard)
@Controller('settlements')
export class SettlementsController {
  constructor(private readonly settlementsService: SettlementsService) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.settlementsService.verifyPermission(req.user, 'canView');
    return this.settlementsService.findAll();
  }

  @Get(':spjId')
  async findOne(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
  ) {
    await this.settlementsService.verifyPermission(req.user, 'canView');
    return this.settlementsService.findOne(spjId);
  }

  @Post(':spjId/generate-allowances')
  async generateAllowances(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
    @Body() dto: GenerateAllowancesDto,
  ) {
    await this.settlementsService.verifyPermission(req.user, 'canEdit');
    return this.settlementsService.generateAllowances(spjId, dto);
  }

  @Post(':spjId/expenses')
  async addExpense(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
    @Body() dto: AddSettlementExpenseDto,
  ) {
    await this.settlementsService.verifyPermission(req.user, 'canCreate');
    return this.settlementsService.addExpense(spjId, req.user!.userId!, dto);
  }

  @Patch(':spjId/expenses/:expenseId')
  async updateExpense(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
    @Param('expenseId', ParseIntPipe) expenseId: number,
    @Body() dto: AddSettlementExpenseDto,
  ) {
    await this.settlementsService.verifyPermission(req.user, 'canEdit');
    return this.settlementsService.updateExpense(spjId, expenseId, dto);
  }

  @Delete(':spjId/expenses/:expenseId')
  async removeExpense(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
    @Param('expenseId', ParseIntPipe) expenseId: number,
  ) {
    await this.settlementsService.verifyPermission(req.user, 'canEdit');
    return this.settlementsService.removeExpense(spjId, expenseId);
  }

  @Post(':spjId/verify')
  async verifySettlement(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
    @Body() dto: VerifySettlementDto,
  ) {
    await this.settlementsService.verifyPermission(req.user, 'canEdit');
    return this.settlementsService.verifySettlement(
      spjId,
      req.user!.userId!,
      dto,
    );
  }

  @Post(':spjId/approve')
  async approveSettlement(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
    @Body() dto: ApproveSettlementDto,
  ) {
    await this.settlementsService.verifyPermission(req.user, 'canApprove');
    return this.settlementsService.approveAndCloseSettlement(
      spjId,
      req.user!.userId!,
      dto,
    );
  }
}
