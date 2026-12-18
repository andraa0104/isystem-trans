import { FuelCategory } from '@prisma/client';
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

function optionalNumber({ value }: { value: unknown }) {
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

export class CreateFuelLogDto {
  @Type(() => Number)
  @IsInt({ message: 'Dokumen SPJ wajib dipilih' })
  spjId!: number;

  @IsOptional()
  @Transform(optionalNumber)
  @IsInt({ message: 'ID Driver tidak valid' })
  driverId?: number | null;

  @IsDateString({}, { message: 'Tanggal pengisian tidak valid (YYYY-MM-DD)' })
  refillDate!: string;

  @IsString()
  @IsNotEmpty({ message: 'Jenis BBM wajib diisi' })
  @MaxLength(50, { message: 'Jenis BBM maksimal 50 karakter' })
  fuelType!: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'Jumlah liter harus berupa angka' })
  @Min(0.0001, { message: 'Jumlah liter harus lebih dari 0' })
  liters!: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'Harga per liter harus berupa angka' })
  @Min(0, { message: 'Harga per liter tidak boleh negatif' })
  pricePerLiter!: number;

  @IsEnum(FuelCategory, { message: 'Kategori harus HOME atau GO' })
  category!: FuelCategory;

  @IsOptional()
  @Transform(optionalNumber)
  @IsNumber({}, { message: 'Koordinat latitude tidak valid' })
  lat?: number | null;

  @IsOptional()
  @Transform(optionalNumber)
  @IsNumber({}, { message: 'Koordinat longitude tidak valid' })
  lng?: number | null;
}

export class UpdateFuelLogDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID SPJ tidak valid' })
  spjId?: number;

  @IsOptional()
  @Transform(optionalNumber)
  @IsInt({ message: 'ID Driver tidak valid' })
  driverId?: number | null;

  @IsOptional()
  @IsDateString({}, { message: 'Tanggal pengisian tidak valid (YYYY-MM-DD)' })
  refillDate?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Jenis BBM tidak boleh kosong' })
  @MaxLength(50, { message: 'Jenis BBM maksimal 50 karakter' })
  fuelType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Jumlah liter harus berupa angka' })
  @Min(0.0001, { message: 'Jumlah liter harus lebih dari 0' })
  liters?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Harga per liter harus berupa angka' })
  @Min(0, { message: 'Harga per liter tidak boleh negatif' })
  pricePerLiter?: number;

  @IsOptional()
  @IsEnum(FuelCategory, { message: 'Kategori harus HOME atau GO' })
  category?: FuelCategory;

  @IsOptional()
  @Transform(optionalNumber)
  @IsNumber({}, { message: 'Koordinat latitude tidak valid' })
  lat?: number | null;

  @IsOptional()
  @Transform(optionalNumber)
  @IsNumber({}, { message: 'Koordinat longitude tidak valid' })
  lng?: number | null;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  removePhoto?: boolean;
}
