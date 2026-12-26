import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateRoleDto,
  CreateUserDto,
  UpdateRoleDto,
  UpdateUserDto,
  UpdateUserPermissionsDto,
} from './dto/user.dto';

const CORE_SYSTEM_ROLES = ['SUPER_ADMIN', 'ADMIN_OPS', 'ACCOUNTING', 'MANAGER', 'DRIVER'];

const USER_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  phone: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  role: {
    select: { id: true, code: true, name: true },
  },
  driver: {
    select: { id: true, nik: true, name: true, position: true },
  },
} as const;

const ONLINE_WINDOW_MS = 90 * 1000; // 90 detik

@Injectable()
export class UsersService {
  private readonly lastSeenByUserId = new Map<number, number>();

  constructor(private readonly prisma: PrismaService) {}

  markHeartbeat(userId: number) {
    this.lastSeenByUserId.set(userId, Date.now());
    return { ok: true, isOnline: true };
  }

  async findAll() {
    const now = Date.now();
    const users = await this.prisma.user.findMany({
      orderBy: { id: 'asc' },
      select: USER_SELECT,
    });
    return users.map((u) => {
      const lastSeen = this.lastSeenByUserId.get(u.id);
      const isOnline = lastSeen !== undefined && now - lastSeen <= ONLINE_WINDOW_MS;
      return {
        ...u,
        isOnline,
        lastSeenAt: lastSeen ? new Date(lastSeen).toISOString() : null,
      };
    });
  }

  async getRoles() {
    return this.prisma.role.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        createdAt: true,
        _count: {
          select: { users: true },
        },
      },
    });
  }

  async createRole(dto: CreateRoleDto) {
    const cleanCode = dto.code.trim().toUpperCase();
    const existing = await this.prisma.role.findUnique({ where: { code: cleanCode } });
    if (existing) {
      throw new ConflictException(`Kode role "${cleanCode}" sudah terdaftar.`);
    }

    return this.prisma.role.create({
      data: {
        code: cleanCode,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
      },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        createdAt: true,
        _count: { select: { users: true } },
      },
    });
  }

  async updateRole(id: number, dto: UpdateRoleDto) {
    const existing = await this.prisma.role.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Role tidak ditemukan.');
    }

    return this.prisma.role.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
      },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        createdAt: true,
        _count: { select: { users: true } },
      },
    });
  }

  async removeRole(id: number) {
    const existing = await this.prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Role tidak ditemukan.');
    }
    if (CORE_SYSTEM_ROLES.includes(existing.code)) {
      throw new BadRequestException(`Role bawaan sistem (${existing.code}) tidak dapat dihapus.`);
    }
    if (existing._count.users > 0) {
      throw new BadRequestException(
        `Role ini masih dipakai oleh ${existing._count.users} akun user. Pindahkan role user terlebih dahulu.`,
      );
    }

    await this.prisma.role.delete({ where: { id } });
    return { deleted: true, id };
  }

  async getDrivers() {
    return this.prisma.driver.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, nik: true, name: true, position: true },
    });
  }

  async create(dto: CreateUserDto) {
    const cleanUsername = dto.username.trim();
    const existing = await this.prisma.user.findUnique({
      where: { username: cleanUsername },
    });
    if (existing) {
      throw new ConflictException('Username sudah digunakan.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        username: cleanUsername,
        passwordHash,
        roleId: dto.roleId,
        driverId: dto.driverId ?? null,
        isActive: dto.isActive ?? true,
      },
      select: USER_SELECT,
    });
  }

  async update(id: number, dto: UpdateUserDto) {
    const existingUser = await this.prisma.user.findUnique({ where: { id } });
    if (!existingUser) {
      throw new NotFoundException('User tidak ditemukan.');
    }

    if (dto.username !== undefined) {
      const cleanUsername = dto.username.trim();
      const duplicate = await this.prisma.user.findUnique({
        where: { username: cleanUsername },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException('Username sudah digunakan oleh user lain.');
      }
    }

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.username !== undefined) data.username = dto.username.trim();
    if (dto.roleId !== undefined) data.roleId = dto.roleId;
    if (dto.driverId !== undefined) data.driverId = dto.driverId;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.password && dto.password.trim().length > 0) {
      data.passwordHash = await bcrypt.hash(dto.password, 10);
    }

    return this.prisma.user.update({
      where: { id },
      data,
      select: USER_SELECT,
    });
  }

  async remove(id: number, currentUserId?: number) {
    if (currentUserId && id === currentUserId) {
      throw new BadRequestException('Tidak dapat menghapus akun yang sedang login.');
    }

    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('User tidak ditemukan.');
    }

    await this.prisma.user.delete({ where: { id } });
    return { deleted: true, id };
  }

  async getPermissions(userId: number) {
    return this.prisma.userMenuPermission.findMany({
      where: { userId },
      include: {
        menu: { select: { id: true, code: true, name: true, route: true } },
      },
    });
  }

  async updatePermissions(userId: number, dto: UpdateUserPermissionsDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User tidak ditemukan.');
    }

    const menus = await this.prisma.menu.findMany({
      select: { id: true, code: true },
    });
    const menuIdByCode = new Map(menus.map((m) => [m.code, m.id]));

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.permissions) {
        const menuId = menuIdByCode.get(item.menuCode);
        if (!menuId) continue;

        await tx.userMenuPermission.upsert({
          where: {
            userId_menuId: {
              userId,
              menuId,
            },
          },
          update: {
            canView: item.canView,
            canCreate: item.canCreate,
            canEdit: item.canEdit,
            canDelete: item.canDelete,
            canApprove: item.canApprove,
          },
          create: {
            userId,
            menuId,
            canView: item.canView,
            canCreate: item.canCreate,
            canEdit: item.canEdit,
            canDelete: item.canDelete,
            canApprove: item.canApprove,
          },
        });
      }
    });

    return this.getPermissions(userId);
  }
}
