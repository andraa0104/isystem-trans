import { Module } from '@nestjs/common';
import { MaintenanceAiService } from './maintenance-ai.service';
import { ServicesController } from './services.controller';
import { ServicesService } from './services.service';

@Module({
  controllers: [ServicesController],
  providers: [ServicesService, MaintenanceAiService],
  exports: [ServicesService, MaintenanceAiService],
})
export class ServicesModule {}
