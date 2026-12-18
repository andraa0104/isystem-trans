import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi' })
  name!: string;

  @IsString()
  @IsNotEmpty({ message: 'Username wajib diisi' })
  username!: string;

  @IsString()
  @MinLength(3, { message: 'Password minimal 3 karakter' })
  password!: string;

  @IsInt()
  roleId!: number;

  @IsOptional()
  @IsInt()
  driverId?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap tidak boleh kosong' })
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Username tidak boleh kosong' })
  username?: string;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Password minimal 3 karakter' })
  password?: string;

  @IsOptional()
  @IsInt()
  roleId?: number;

  @IsOptional()
  @IsInt()
  driverId?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateRoleDto {
  @IsString()
  @IsNotEmpty({ message: 'Kode role wajib diisi' })
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'Kode role hanya boleh huruf kapital, angka, dan underscore (contoh: ADMIN_GUDANG)',
  })
  code!: string;

  @IsString()
  @IsNotEmpty({ message: 'Nama role wajib diisi' })
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Nama role tidak boleh kosong' })
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class MenuPermissionItemDto {
  @IsString()
  @IsNotEmpty()
  menuCode!: string;

  @IsBoolean()
  canView!: boolean;

  @IsBoolean()
  canCreate!: boolean;

  @IsBoolean()
  canEdit!: boolean;

  @IsBoolean()
  canDelete!: boolean;

  @IsBoolean()
  canApprove!: boolean;
}

export class UpdateUserPermissionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MenuPermissionItemDto)
  permissions!: MenuPermissionItemDto[];
}
