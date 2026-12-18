import { ExpenseGroup } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class GenerateAllowancesDto {
  @IsOptional()
  @IsInt({ message: 'Hari aktual harus berupa bilangan bulat' })
  @Min(1, { message: 'Hari aktual minimal 1 hari' })
  daysActual?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Uang makan per hari harus berupa angka' })
  @Min(0)
  mealAllowancePerDay?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Uang saku per hari harus berupa angka' })
  @Min(0)
  pocketMoneyPerDay?: number;
}

export class AddSettlementExpenseDto {
  @IsDateString({}, { message: 'Tanggal biaya tidak valid (YYYY-MM-DD)' })
  expenseDate!: string;

  @IsEnum(ExpenseGroup, {
    message: 'Kelompok biaya harus TRANSPORTASI, HOTEL, MAKAN, LAIN_LAIN, atau UANG_SAKU',
  })
  expenseGroup!: ExpenseGroup;

  @IsString()
  @IsNotEmpty({ message: 'Keterangan biaya wajib diisi' })
  description!: string;

  @IsOptional()
  @IsString()
  receiptNumber?: string | null;

  @IsNumber({}, { message: 'Nominal biaya harus berupa angka' })
  @Min(0, { message: 'Nominal biaya tidak boleh negatif' })
  amountRp!: number;

  @IsOptional()
  @IsString()
  receiptPhotoUrl?: string | null;
}

export class VerifySettlementDto {
  @IsOptional()
  @IsDateString()
  arrivalDate?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  kmArrival?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fuelStockRemaining?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  actualDays?: number;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class ApproveSettlementDto extends VerifySettlementDto {
  @IsOptional()
  @IsDateString()
  settlementDate?: string;
}
