import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: username.trim() },
      include: {
        role: true,
        permissions: {
          include: { menu: true },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Username atau password salah, atau akun nonaktif.');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Username atau password salah.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const payload = {
      sub: user.id,
      username: user.username,
      role: user.role.code,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        driverId: user.driverId,
        role: {
          id: user.role.id,
          code: user.role.code,
          name: user.role.name,
        },
      },
      allowedMenus: user.permissions.map((p) => ({
        code: p.menu.code,
        name: p.menu.name,
        route: p.menu.route,
        canView: p.canView,
        canCreate: p.canCreate,
        canEdit: p.canEdit,
        canDelete: p.canDelete,
        canApprove: p.canApprove,
      })),
    };
  }

  async getMe(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: true,
        permissions: {
          include: { menu: true },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Akun tidak ditemukan atau nonaktif.');
    }

    return {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      driverId: user.driverId,
      role: {
        id: user.role.id,
        code: user.role.code,
        name: user.role.name,
      },
      allowedMenus: user.permissions.map((p) => ({
        code: p.menu.code,
        name: p.menu.name,
        route: p.menu.route,
        canView: p.canView,
        canCreate: p.canCreate,
        canEdit: p.canEdit,
        canDelete: p.canDelete,
        canApprove: p.canApprove,
      })),
    };
  }

  async updateProfile(userId: number, data: { name: string; username: string; password?: string }) {
    const cleanUsername = data.username.trim();
    const cleanName = data.name.trim();

    const existing = await this.prisma.user.findUnique({
      where: { username: cleanUsername },
    });

    if (existing && existing.id !== userId) {
      throw new ConflictException('Username sudah digunakan oleh user lain.');
    }

    const updateData: { name: string; username: string; passwordHash?: string } = {
      name: cleanName,
      username: cleanUsername,
    };

    if (data.password && data.password.trim().length > 0) {
      updateData.passwordHash = await bcrypt.hash(data.password, 10);
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      include: { role: true },
    });

    return {
      user: {
        id: updated.id,
        name: updated.name,
        username: updated.username,
        email: updated.email,
        driverId: updated.driverId,
        role: {
          id: updated.role.id,
          code: updated.role.code,
          name: updated.role.name,
        },
      },
    };
  }
}
