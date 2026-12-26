import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateRoleDto,
  CreateUserDto,
  UpdateRoleDto,
  UpdateUserDto,
  UpdateUserPermissionsDto,
} from './dto/user.dto';
import { UsersService } from './users.service';

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  private ensureSuperAdmin(req: { user?: { role?: string } }) {
    if (req.user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Hanya Super Admin yang dapat mengelola akun user dan role.');
    }
  }

  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Post('heartbeat')
  heartbeat(@Req() req: { user?: { userId?: number } }) {
    const userId = req.user?.userId;
    if (!userId) return { ok: false, isOnline: false };
    return this.usersService.markHeartbeat(userId);
  }

  @Get('roles')
  getRoles() {
    return this.usersService.getRoles();
  }

  @Post('roles')
  createRole(@Req() req: { user?: { role?: string } }, @Body() dto: CreateRoleDto) {
    this.ensureSuperAdmin(req);
    return this.usersService.createRole(dto);
  }

  @Patch('roles/:id')
  updateRole(
    @Req() req: { user?: { role?: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ) {
    this.ensureSuperAdmin(req);
    return this.usersService.updateRole(id, dto);
  }

  @Delete('roles/:id')
  removeRole(@Req() req: { user?: { role?: string } }, @Param('id', ParseIntPipe) id: number) {
    this.ensureSuperAdmin(req);
    return this.usersService.removeRole(id);
  }

  @Get('drivers')
  getDrivers() {
    return this.usersService.getDrivers();
  }

  @Post()
  create(@Req() req: { user?: { role?: string } }, @Body() dto: CreateUserDto) {
    this.ensureSuperAdmin(req);
    return this.usersService.create(dto);
  }

  @Patch(':id')
  update(
    @Req() req: { user?: { role?: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    this.ensureSuperAdmin(req);
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  remove(@Req() req: { user?: { userId?: number; role?: string } }, @Param('id', ParseIntPipe) id: number) {
    this.ensureSuperAdmin(req);
    return this.usersService.remove(id, req.user?.userId);
  }

  @Get(':id/permissions')
  getPermissions(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.getPermissions(id);
  }

  @Put(':id/permissions')
  updatePermissions(
    @Req() req: { user?: { role?: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserPermissionsDto,
  ) {
    this.ensureSuperAdmin(req);
    return this.usersService.updatePermissions(id, dto);
  }
}
