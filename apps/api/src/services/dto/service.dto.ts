import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

function emptyToNull({ value }: { value: unknown }) {
  if (value === '' || value === 'null' || value === 'undefined' || value === undefined) {
    return null;
  }
  return value;
}

function optionalInt({ value }: { value: unknown }) {
  if (value === '' || value === null || value === 'null' || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? value : Math.round(parsed);
}

export class CreateVehicleServiceDto {
  @Type(() => Number)
  @IsInt({ message: 'Kendaraan wajib dipilih' })
  vehicleId!: number;

  @IsOptional()
  @Transform(optionalInt)
  @IsInt({ message: 'ID SPJ tidak valid' })
  spjId?: number | null;

  @IsOptional()
  @Transform(optionalInt)
  @IsInt({ message: 'ID Driver tidak valid' })
  driverId?: number | null;

  @IsDateString({}, { message: 'Tanggal service tidak valid (YYYY-MM-DD)' })
  serviceDate!: string;

  @IsOptional()
  @Transform(optionalInt)
  @IsInt({ message: 'Odometer harus berupa bilangan bulat' })
  @Min(0, { message: 'Odometer tidak boleh negatif' })
  odometerKm?: number | null;

  @IsString()
  @IsNotEmpty({ message: 'Deskripsi pekerjaan service wajib diisi' })
  description!: string;

  @IsOptional()
  @Transform(emptyToNull)
  replacedParts?: unknown;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  workshopName?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  invoiceNumber?: string | null;

  @Type(() => Number)
  @IsNumber({}, { message: 'Biaya service harus berupa angka' })
  @Min(0, { message: 'Biaya service tidak boleh negatif' })
  amountRp!: number;
}

export class UpdateVehicleServiceDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID Kendaraan tidak valid' })
  vehicleId?: number;

  @IsOptional()
  @Transform(optionalInt)
  @IsInt({ message: 'ID SPJ tidak valid' })
  spjId?: number | null;

  @IsOptional()
  @Transform(optionalInt)
  @IsInt({ message: 'ID Driver tidak valid' })
  driverId?: number | null;

  @IsOptional()
  @IsDateString({}, { message: 'Tanggal service tidak valid (YYYY-MM-DD)' })
  serviceDate?: string;

  @IsOptional()
  @Transform(optionalInt)
  @IsInt({ message: 'Odometer harus berupa bilangan bulat' })
  @Min(0, { message: 'Odometer tidak boleh negatif' })
  odometerKm?: number | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Deskripsi pekerjaan service tidak boleh kosong' })
  description?: string;

  @IsOptional()
  @Transform(emptyToNull)
  replacedParts?: unknown;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  workshopName?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  invoiceNumber?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Biaya service harus berupa angka' })
  @Min(0, { message: 'Biaya service tidak boleh negatif' })
  amountRp?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  removePhoto?: boolean;
}
