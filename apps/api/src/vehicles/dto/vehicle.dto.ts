import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateVehicleDto {
  @IsString()
  @IsNotEmpty({ message: 'Kode kendaraan wajib diisi' })
  vehicleCode!: string;

  @IsString()
  @IsNotEmpty({ message: 'Plat nomor wajib diisi' })
  plateNumber!: string;

  @IsString()
  @IsNotEmpty({ message: 'Jenis kendaraan wajib diisi' })
  vehicleType!: string;

  @IsOptional()
  @IsInt({ message: 'Tahun perolehan harus berupa angka tahun' })
  @Min(1970, { message: 'Tahun perolehan minimal 1970' })
  @Max(2100, { message: 'Tahun perolehan tidak valid' })
  acquisitionYear?: number | null;

  @IsOptional()
  @IsInt({ message: 'Odometer (KM) harus berupa bilangan bulat' })
  @Min(0, { message: 'Odometer tidak boleh negatif' })
  currentKm?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Stok BBM harus berupa angka' })
  @Min(0, { message: 'Stok BBM tidak boleh negatif' })
  currentFuelStock?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Harga rata-rata BBM harus berupa angka' })
  @Min(0, { message: 'Harga rata-rata BBM tidak boleh negatif' })
  currentFuelAvgPrice?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateVehicleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Kode kendaraan tidak boleh kosong' })
  vehicleCode?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Plat nomor tidak boleh kosong' })
  plateNumber?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Jenis kendaraan tidak boleh kosong' })
  vehicleType?: string;

  @IsOptional()
  @IsInt({ message: 'Tahun perolehan harus berupa angka tahun' })
  @Min(1970, { message: 'Tahun perolehan minimal 1970' })
  @Max(2100, { message: 'Tahun perolehan tidak valid' })
  acquisitionYear?: number | null;

  @IsOptional()
  @IsInt({ message: 'Odometer (KM) harus berupa bilangan bulat' })
  @Min(0, { message: 'Odometer tidak boleh negatif' })
  currentKm?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Stok BBM harus berupa angka' })
  @Min(0, { message: 'Stok BBM tidak boleh negatif' })
  currentFuelStock?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Harga rata-rata BBM harus berupa angka' })
  @Min(0, { message: 'Harga rata-rata BBM tidak boleh negatif' })
  currentFuelAvgPrice?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
