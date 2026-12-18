import { ExpenseGroup } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

function emptyToNull({ value }: { value: unknown }) {
  if (
    value === '' ||
    value === 'null' ||
    value === 'undefined' ||
    value === undefined
  ) {
    return null;
  }
  return value;
}

function optionalFloat({ value }: { value: unknown }) {
  if (
    value === '' ||
    value === null ||
    value === 'null' ||
    value === 'undefined' ||
    value === undefined
  ) {
    return null;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? value : parsed;
}

export class CreateTripExpenseDto {
  @Type(() => Number)
  @IsInt({ message: 'Dokumen SPJ wajib dipilih' })
  spjId!: number;

  @IsDateString({}, { message: 'Tanggal biaya tidak valid (YYYY-MM-DD)' })
  expenseDate!: string;

  @IsEnum(ExpenseGroup, {
    message:
      'Kelompok biaya harus salah satu dari TRANSPORTASI, HOTEL, MAKAN, LAIN_LAIN, atau UANG_SAKU',
  })
  expenseGroup!: ExpenseGroup;

  @IsString()
  @IsNotEmpty({ message: 'Keterangan biaya perjalanan wajib diisi' })
  @MaxLength(255, { message: 'Keterangan maksimal 255 karakter' })
  description!: string;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(100, { message: 'Nomor nota maksimal 100 karakter' })
  receiptNumber?: string | null;

  @Type(() => Number)
  @IsNumber({}, { message: 'Nominal biaya harus berupa angka' })
  @Min(0, { message: 'Nominal biaya tidak boleh negatif' })
  amountRp!: number;

  @IsOptional()
  @Transform(optionalFloat)
  @IsNumber({}, { message: 'Koordinat latitude tidak valid' })
  lat?: number | null;

  @IsOptional()
  @Transform(optionalFloat)
  @IsNumber({}, { message: 'Koordinat longitude tidak valid' })
  lng?: number | null;
}

export class UpdateTripExpenseDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID SPJ tidak valid' })
  spjId?: number;

  @IsOptional()
  @IsDateString({}, { message: 'Tanggal biaya tidak valid (YYYY-MM-DD)' })
  expenseDate?: string;

  @IsOptional()
  @IsEnum(ExpenseGroup, {
    message:
      'Kelompok biaya harus salah satu dari TRANSPORTASI, HOTEL, MAKAN, LAIN_LAIN, atau UANG_SAKU',
  })
  expenseGroup?: ExpenseGroup;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Keterangan biaya perjalanan tidak boleh kosong' })
  @MaxLength(255, { message: 'Keterangan maksimal 255 karakter' })
  description?: string;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(100, { message: 'Nomor nota maksimal 100 karakter' })
  receiptNumber?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Nominal biaya harus berupa angka' })
  @Min(0, { message: 'Nominal biaya tidak boleh negatif' })
  amountRp?: number;

  @IsOptional()
  @Transform(optionalFloat)
  @IsNumber({}, { message: 'Koordinat latitude tidak valid' })
  lat?: number | null;

  @IsOptional()
  @Transform(optionalFloat)
  @IsNumber({}, { message: 'Koordinat longitude tidak valid' })
  lng?: number | null;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  removePhoto?: boolean;
}
