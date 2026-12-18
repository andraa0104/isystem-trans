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
import { CreateVehicleDto, UpdateVehicleDto } from './dto/vehicle.dto';
import { VehiclesService } from './vehicles.service';

interface AuthReq {
  user?: {
    userId?: number;
    role?: string;
  };
}

@UseGuards(JwtAuthGuard)
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.vehiclesService.verifyPermission(req.user, 'canView');
    return this.vehiclesService.findAll();
  }

  @Get('next-code')
  async getNextCode(@Req() req: AuthReq) {
    await this.vehiclesService.verifyPermission(req.user, 'canView');
    return this.vehiclesService.getNextCode();
  }

  @Get(':id/next-spj-defaults')
  async getNextSpjDefaults(@Param('id', ParseIntPipe) id: number) {
    return this.vehiclesService.getNextSpjDefaults(id);
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() dto: CreateVehicleDto) {
    await this.vehiclesService.verifyPermission(req.user, 'canCreate');
    return this.vehiclesService.create(dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVehicleDto,
  ) {
    await this.vehiclesService.verifyPermission(req.user, 'canEdit');
    return this.vehiclesService.update(id, dto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.vehiclesService.verifyPermission(req.user, 'canDelete');
    return this.vehiclesService.remove(id);
  }
}
