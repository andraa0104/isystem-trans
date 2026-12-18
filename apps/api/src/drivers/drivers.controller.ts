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
import { DriversService } from './drivers.service';
import { CreateDriverDto, UpdateDriverDto } from './dto/driver.dto';

interface AuthReq {
  user?: {
    userId?: number;
    role?: string;
  };
}

@UseGuards(JwtAuthGuard)
@Controller('drivers')
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.driversService.verifyPermission(req.user, 'canView');
    return this.driversService.findAll();
  }

  @Get('next-nik')
  async getNextNik(@Req() req: AuthReq) {
    await this.driversService.verifyPermission(req.user, 'canView');
    return this.driversService.getNextNik();
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() dto: CreateDriverDto) {
    await this.driversService.verifyPermission(req.user, 'canCreate');
    return this.driversService.create(dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDriverDto,
  ) {
    await this.driversService.verifyPermission(req.user, 'canEdit');
    return this.driversService.update(id, dto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.driversService.verifyPermission(req.user, 'canDelete');
    return this.driversService.remove(id);
  }
}
