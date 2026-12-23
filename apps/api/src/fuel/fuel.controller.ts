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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateFuelLogDto, UpdateFuelLogDto } from './dto/fuel.dto';
import { FuelService } from './fuel.service';

interface AuthReq {
  user?: { userId?: number; role?: string };
}

const uploadOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
};

@UseGuards(JwtAuthGuard)
@Controller('fuel')
export class FuelController {
  constructor(private readonly fuelService: FuelService) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.fuelService.verifyPermission(req.user, 'canView');
    return this.fuelService.findAll();
  }

  @Get('options')
  async getFormOptions(@Req() req: AuthReq) {
    await this.fuelService.verifyPermission(req.user, 'canView');
    return this.fuelService.getFormOptions();
  }

  @Get('prices')
  async getLatestPrices(
    @Req() req: AuthReq,
    @Query('refresh') refresh?: string,
  ) {
    await this.fuelService.verifyPermission(req.user, 'canView');
    return this.fuelService.getLatestPrices(refresh === 'true');
  }

  @Post()
  @UseInterceptors(FileInterceptor('receiptPhoto', uploadOptions))
  async create(
    @Req() req: AuthReq,
    @Body() dto: CreateFuelLogDto,
    @UploadedFile() receiptPhoto?: Express.Multer.File,
  ) {
    await this.fuelService.verifyPermission(req.user, 'canCreate');
    return this.fuelService.create(req.user!.userId!, dto, receiptPhoto);
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('receiptPhoto', uploadOptions))
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFuelLogDto,
    @UploadedFile() receiptPhoto?: Express.Multer.File,
  ) {
    await this.fuelService.verifyPermission(req.user, 'canEdit');
    return this.fuelService.update(id, dto, receiptPhoto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.fuelService.verifyPermission(req.user, 'canDelete');
    return this.fuelService.remove(id);
  }
}
