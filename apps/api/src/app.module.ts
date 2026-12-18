import { Module } from '@nestjs/common';
import { AllowancesModule } from './allowances/allowances.module';
import { AuthModule } from './auth/auth.module';
import { DriversModule } from './drivers/drivers.module';
import { ExpensesModule } from './expenses/expenses.module';
import { MediaModule } from './media/media.module';
import { PrismaModule } from './prisma/prisma.module';
import { ServicesModule } from './services/services.module';
import { SettlementsModule } from './settlements/settlements.module';
import { UsersModule } from './users/users.module';
import { VehiclesModule } from './vehicles/vehicles.module';

@Module({
  imports: [
    PrismaModule,
    MediaModule,
    AuthModule,
    UsersModule,
    DriversModule,
    VehiclesModule,
    SettlementsModule,
    ServicesModule,
    ExpensesModule,
    AllowancesModule,
  ],
})
export class AppModule {}
