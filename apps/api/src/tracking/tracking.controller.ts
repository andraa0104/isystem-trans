import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  Sse,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Observable } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BatchGpsDto } from './dto/tracking.dto';
import { TrackingService } from './tracking.service';

@Controller('tracking')
export class TrackingController {
  constructor(
    private readonly trackingService: TrackingService,
    private readonly jwtService: JwtService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('batch')
  async ingestBatch(@Body() dto: BatchGpsDto) {
    return this.trackingService.ingestBatch(dto);
  }

  /**
   * SSE live fleet stream untuk Dashboard Admin.
   * Mendukung token via query `?token=...` (EventSource browser) maupun header Authorization.
   */
  @Sse('stream')
  streamFleet(
    @Query('token') queryToken?: string,
    @Req() req?: { headers?: { authorization?: string } },
  ): Observable<MessageEvent> {
    const authHeader = req?.headers?.authorization ?? '';
    const bearer = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const token = queryToken?.trim() || bearer;

    if (!token) {
      throw new UnauthorizedException('Token autentikasi diperlukan untuk SSE.');
    }

    try {
      this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Token autentikasi tidak valid atau kedaluwarsa.');
    }

    return this.trackingService.getStreamObservable();
  }

  @UseGuards(JwtAuthGuard)
  @Get('spj/:spjId/route')
  async getSpjRoute(@Param('spjId', ParseIntPipe) spjId: number) {
    return this.trackingService.getSpjRoute(spjId);
  }
}
