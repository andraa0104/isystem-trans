import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ServiceRequestItemDto {
  @IsOptional()
  @IsDateString()
  departDate?: string | null;

  @IsOptional()
  @IsDateString()
  arrivalDate?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  vehicleId?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  driverId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  driverName?: string | null;

  @IsString()
  @MaxLength(255)
  customerName!: string;

  @IsOptional()
  @IsString()
  reference?: string | null;

  @IsString()
  @MaxLength(255)
  destination!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  qty!: number;

  @IsString()
  @MaxLength(20)
  unit!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  shippingCostRp?: number;
}

export class CreateServiceRequestDto {
  @IsDateString()
  requestDate!: string;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'Minimal satu baris permintaan jasa harus diisi.' })
  @ValidateNested({ each: true })
  @Type(() => ServiceRequestItemDto)
  items!: ServiceRequestItemDto[];
}

export class UpdateServiceRequestDto extends CreateServiceRequestDto {}

export class MarkInvoicedDto {
  @IsOptional()
  @IsDateString()
  invoiceDate?: string;
}

export class MarkPaidDto {
  @IsOptional()
  @IsDateString()
  paidDate?: string;
}

export class ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;
}
