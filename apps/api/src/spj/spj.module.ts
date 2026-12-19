import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { SpjController } from './spj.controller';
import { SpjService } from './spj.service';

@Module({
  imports: [MediaModule],
  controllers: [SpjController],
  providers: [SpjService],
  exports: [SpjService],
})
export class SpjModule {}
