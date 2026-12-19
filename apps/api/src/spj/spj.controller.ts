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
  ArriveSpjDto,
  CreateSpjDto,
  DepartSpjDto,
  ReturnArriveSpjDto,
  ReturnDepartSpjDto,
  UpdateSpjDto,
} from './dto/spj.dto';
import { SpjService } from './spj.service';

interface AuthReq {
  user?: { userId?: number; role?: string };
}

const uploadOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
};

@UseGuards(JwtAuthGuard)
@Controller('spj')
export class SpjController {
  constructor(private readonly spjService: SpjService) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.spjService.verifyPermission(req.user, 'canView');
    return this.spjService.findAll();
  }

  @Get('options')
  async getFormOptions(@Req() req: AuthReq) {
    await this.spjService.verifyPermission(req.user, 'canView');
    return this.spjService.getFormOptions();
  }

  @Get(':id')
  async findOne(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.spjService.verifyPermission(req.user, 'canView');
    return this.spjService.findOne(id);
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() dto: CreateSpjDto) {
    await this.spjService.verifyPermission(req.user, 'canCreate');
    return this.spjService.create(req.user!.userId!, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSpjDto,
  ) {
    await this.spjService.verifyPermission(req.user, 'canEdit');
    return this.spjService.update(id, dto);
  }

  @Post(':id/depart')
  @UseInterceptors(FileInterceptor('odometerPhoto', uploadOptions))
  async depart(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DepartSpjDto,
    @UploadedFile() odometerPhoto?: Express.Multer.File,
  ) {
    await this.spjService.verifyPermission(req.user, 'canEdit');
    return this.spjService.depart(id, dto, odometerPhoto);
  }

  @Post(':id/arrive')
  @UseInterceptors(FileInterceptor('odometerPhoto', uploadOptions))
  async arrive(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ArriveSpjDto,
    @UploadedFile() odometerPhoto?: Express.Multer.File,
  ) {
    await this.spjService.verifyPermission(req.user, 'canEdit');
    return this.spjService.arrive(id, dto, odometerPhoto);
  }

  @Post(':id/return-depart')
  async returnDepart(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReturnDepartSpjDto,
  ) {
    await this.spjService.verifyPermission(req.user, 'canEdit');
    return this.spjService.returnDepart(id, dto);
  }

  @Post(':id/return-arrive')
  @UseInterceptors(FileInterceptor('odometerPhoto', uploadOptions))
  async returnArrive(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReturnArriveSpjDto,
    @UploadedFile() odometerPhoto?: Express.Multer.File,
  ) {
    await this.spjService.verifyPermission(req.user, 'canEdit');
    return this.spjService.returnArrive(id, dto, odometerPhoto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.spjService.verifyPermission(req.user, 'canDelete');
    return this.spjService.remove(id);
  }
}
