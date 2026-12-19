import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

interface AuthReq {
  user?: { userId?: number; role?: string };
}

@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  async getSummary(@Req() req: AuthReq) {
    await this.dashboardService.verifyPermission(req.user);
    return this.dashboardService.getSummary();
  }
}
