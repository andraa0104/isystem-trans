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
  CreateTripExpenseDto,
  UpdateTripExpenseDto,
} from './dto/expense.dto';
import { ExpensesService } from './expenses.service';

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
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  async findAll(@Req() req: AuthReq) {
    await this.expensesService.verifyPermission(req.user, 'canView');
    return this.expensesService.findAll();
  }

  @Get('options')
  async getFormOptions(@Req() req: AuthReq) {
    await this.expensesService.verifyPermission(req.user, 'canView');
    return this.expensesService.getFormOptions();
  }

  @Post()
  @UseInterceptors(FileInterceptor('receiptPhoto', uploadOptions))
  async create(
    @Req() req: AuthReq,
    @Body() dto: CreateTripExpenseDto,
    @UploadedFile() receiptPhoto?: Express.Multer.File,
  ) {
    await this.expensesService.verifyPermission(req.user, 'canCreate');
    return this.expensesService.create(req.user!.userId!, dto, receiptPhoto);
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('receiptPhoto', uploadOptions))
  async update(
    @Req() req: AuthReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTripExpenseDto,
    @UploadedFile() receiptPhoto?: Express.Multer.File,
  ) {
    await this.expensesService.verifyPermission(req.user, 'canEdit');
    return this.expensesService.update(id, dto, receiptPhoto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id', ParseIntPipe) id: number) {
    await this.expensesService.verifyPermission(req.user, 'canDelete');
    return this.expensesService.remove(id);
  }
}
