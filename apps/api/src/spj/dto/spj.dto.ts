import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateSpjDto {
  @IsDateString()
  spjDate!: string;

  @IsString()
  @MaxLength(150)
  customerName!: string;

  @IsString()
  @MaxLength(255)
  destination!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  vehicleId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  driverId!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  assistantDriverId?: number | null;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  kmDepart!: number;

  @IsDateString()
  departDate!: string;

  @IsOptional()
  @IsString()
  departTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  estDistanceKm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  originLat?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  originLng?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  destLat?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  destLng?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  estDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  cashAdvanceRp?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  homeFuelLiters?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  homeFuelPricePerLiter?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  homeFuelType?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateSpjDto {
  @IsOptional()
  @IsDateString()
  spjDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  customerName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  destination?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  driverId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  assistantDriverId?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  kmDepart?: number;

  @IsOptional()
  @IsDateString()
  departDate?: string;

  @IsOptional()
  @IsString()
  departTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  estDistanceKm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  originLat?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  originLng?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  destLat?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  destLng?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  estDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  cashAdvanceRp?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class DepartSpjDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  kmDepart!: number;

  @IsOptional()
  @IsDateString()
  departDate?: string;

  @IsOptional()
  @IsString()
  departTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  departAiDetectedKm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  departAiConfidence?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  departIsManualOverride?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  accuracyMeters?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ArriveSpjDto {
  @IsDateString()
  arrivalDate!: string;

  @IsOptional()
  @IsString()
  arrivalTime?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  kmArrival!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  fuelStockRemaining?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  actualDays?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  autoGenerateAllowances?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  arrivalAiDetectedKm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  arrivalAiConfidence?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  arrivalIsManualOverride?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  accuracyMeters?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReturnDepartSpjDto {
  @IsDateString()
  returnDepartDate!: string;

  @IsOptional()
  @IsString()
  returnDepartTime?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  kmReturnDepart!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  accuracyMeters?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReturnArriveSpjDto {
  @IsDateString()
  returnArrivalDate!: string;

  @IsOptional()
  @IsString()
  returnArrivalTime?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  kmReturnArrival!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  fuelStockRemaining!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  actualDays?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  autoGenerateAllowances?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  returnArrivalAiDetectedKm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  returnArrivalAiConfidence?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  returnArrivalIsManualOverride?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  accuracyMeters?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
