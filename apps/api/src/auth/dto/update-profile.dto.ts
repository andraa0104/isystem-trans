import { IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi' })
  name!: string;

  @IsString()
  @IsNotEmpty({ message: 'Username wajib diisi' })
  username!: string;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Password minimal 3 karakter' })
  password?: string;
}
