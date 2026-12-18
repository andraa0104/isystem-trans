import { DriverPosition } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';

export class GenerateSpjAllowancesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Hari aktual harus berupa bilangan bulat' })
  @Min(1, { message: 'Hari aktual minimal 1 hari' })
  daysActual?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang makan harus berupa angka' })
  @Min(0, { message: 'Tarif uang makan tidak boleh negatif' })
  mealAllowancePerDay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang saku harus berupa angka' })
  @Min(0, { message: 'Tarif uang saku tidak boleh negatif' })
  pocketMoneyPerDay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang makan Driver harus berupa angka' })
  @Min(0, { message: 'Tarif uang makan Driver tidak boleh negatif' })
  driverMealPerDay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang saku Driver harus berupa angka' })
  @Min(0, { message: 'Tarif uang saku Driver tidak boleh negatif' })
  driverPocketPerDay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang makan Asisten harus berupa angka' })
  @Min(0, { message: 'Tarif uang makan Asisten tidak boleh negatif' })
  assistantMealPerDay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang saku Asisten harus berupa angka' })
  @Min(0, { message: 'Tarif uang saku Asisten tidak boleh negatif' })
  assistantPocketPerDay?: number;
}

export class CreateAllowanceLogDto {
  @Type(() => Number)
  @IsInt({ message: 'Dokumen SPJ wajib dipilih' })
  spjId!: number;

  @Type(() => Number)
  @IsInt({ message: 'Personel Crew wajib dipilih' })
  driverId!: number;

  @IsEnum(DriverPosition, {
    message: 'Posisi crew harus DRIVER atau ASISTEN_DRIVER',
  })
  roleType!: DriverPosition;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Hari data harus berupa bilangan bulat' })
  @Min(1, { message: 'Hari data minimal 1 hari' })
  daysData?: number;

  @Type(() => Number)
  @IsInt({ message: 'Hari aktual harus berupa bilangan bulat' })
  @Min(1, { message: 'Hari aktual minimal 1 hari' })
  daysActual!: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang makan per hari harus berupa angka' })
  @Min(0, { message: 'Tarif uang makan tidak boleh negatif' })
  mealAllowancePerDay!: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang saku per hari harus berupa angka' })
  @Min(0, { message: 'Tarif uang saku tidak boleh negatif' })
  pocketMoneyPerDay!: number;
}

export class UpdateAllowanceLogDto {
  @IsOptional()
  @IsEnum(DriverPosition, {
    message: 'Posisi crew harus DRIVER atau ASISTEN_DRIVER',
  })
  roleType?: DriverPosition;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Hari data harus berupa bilangan bulat' })
  @Min(1, { message: 'Hari data minimal 1 hari' })
  daysData?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Hari aktual harus berupa bilangan bulat' })
  @Min(1, { message: 'Hari aktual minimal 1 hari' })
  daysActual?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang makan per hari harus berupa angka' })
  @Min(0, { message: 'Tarif uang makan tidak boleh negatif' })
  mealAllowancePerDay?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tarif uang saku per hari harus berupa angka' })
  @Min(0, { message: 'Tarif uang saku tidak boleh negatif' })
  pocketMoneyPerDay?: number;
}
