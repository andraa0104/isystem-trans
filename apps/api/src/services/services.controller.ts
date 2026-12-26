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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateVehicleServiceDto,
  UpdateVehicleServiceDto,
} from './dto/service.dto';
import { MaintenanceAiService } from './maintenance-ai.service';
import { ServicesService } from './services.service';

interface AuthReq {
  user?: {
    userId?: number;
    role?: string;
  };
}

const uploadOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // Max 10MB sesuai PRD 03 Section 2
};

@UseGuards(JwtAuthGuard)
@Controller('services')
export class ServicesController {
  constructor(
    private readonly servicesService: ServicesService,
    private readonly maintenanceAiService: MaintenanceAiService,
  ) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.servicesService.verifyPermission(req.user, 'canView');
    return this.servicesService.findAll();
  }

  @Get('options')
  async getFormOptions(@Req() req: AuthReq) {
    await this.servicesService.verifyPermission(req.user, 'canView');
    return this.servicesService.getFormOptions();
  }

  @Get('recommendations')
  async getAiRecommendations(@Req() req: AuthReq) {
    await this.servicesService.verifyPermission(req.user, 'canView');
    return this.maintenanceAiService.getAiRecommendations();
  }

  @Post()
  @UseInterceptors(FileInterceptor('invoicePhoto', uploadOptions))
  async create(
    @Req() req: AuthReq,
    @Body() dto: CreateVehicleServiceDto,
    @UploadedFile() invoicePhoto?: Express.Multer.File,
  ) {
    await this.servicesService.verifyPermission(req.user, 'canCreate');
    return this.servicesService.create(req.user!.userId!, dto, invoicePhoto);
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('invoicePhoto', uploadOptions))
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVehicleServiceDto,
    @UploadedFile() invoicePhoto?: Express.Multer.File,
  ) {
    await this.servicesService.verifyPermission(req.user, 'canEdit');
    return this.servicesService.update(id, dto, invoicePhoto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.servicesService.verifyPermission(req.user, 'canDelete');
    return this.servicesService.remove(id);
  }
}
