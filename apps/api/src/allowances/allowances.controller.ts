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
import { AllowancesService } from './allowances.service';
import {
  CreateAllowanceLogDto,
  GenerateSpjAllowancesDto,
  UpdateAllowanceLogDto,
} from './dto/allowance.dto';

interface AuthReq {
  user?: {
    userId?: number;
    role?: string;
  };
}

@UseGuards(JwtAuthGuard)
@Controller('allowances')
export class AllowancesController {
  constructor(private readonly allowancesService: AllowancesService) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.allowancesService.verifyPermission(req.user, 'canView');
    return this.allowancesService.findAll();
  }

  @Get('options')
  async getFormOptions(@Req() req: AuthReq) {
    await this.allowancesService.verifyPermission(req.user, 'canView');
    return this.allowancesService.getFormOptions();
  }

  @Post('generate/:spjId')
  async generateForSpj(
    @Req() req: AuthReq,
    @Param('spjId', ParseIntPipe) spjId: number,
    @Body() dto: GenerateSpjAllowancesDto,
  ) {
    await this.allowancesService.verifyPermission(req.user, 'canCreate');
    return this.allowancesService.generateForSpj(spjId, dto);
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() dto: CreateAllowanceLogDto) {
    await this.allowancesService.verifyPermission(req.user, 'canCreate');
    return this.allowancesService.create(dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAllowanceLogDto,
  ) {
    await this.allowancesService.verifyPermission(req.user, 'canEdit');
    return this.allowancesService.update(id, dto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.allowancesService.verifyPermission(req.user, 'canDelete');
    return this.allowancesService.remove(id);
  }
}
