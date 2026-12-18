import { DriverPosition } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateDriverDto {
  @IsString()
  @IsNotEmpty({ message: 'NIK wajib diisi' })
  nik!: string;

  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap crew wajib diisi' })
  name!: string;

  @IsEnum(DriverPosition, { message: 'Posisi harus DRIVER atau ASISTEN_DRIVER' })
  position!: DriverPosition;

  @IsOptional()
  @IsNumber({}, { message: 'Gaji pokok harus berupa angka' })
  @Min(0, { message: 'Gaji pokok tidak boleh negatif' })
  baseSalary?: number;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateDriverDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'NIK tidak boleh kosong' })
  nik?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap crew tidak boleh kosong' })
  name?: string;

  @IsOptional()
  @IsEnum(DriverPosition, { message: 'Posisi harus DRIVER atau ASISTEN_DRIVER' })
  position?: DriverPosition;

  @IsOptional()
  @IsNumber({}, { message: 'Gaji pokok harus berupa angka' })
  @Min(0, { message: 'Gaji pokok tidak boleh negatif' })
  baseSalary?: number;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
