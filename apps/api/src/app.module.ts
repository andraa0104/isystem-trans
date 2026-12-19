import { Module } from '@nestjs/common';
import { AllowancesModule } from './allowances/allowances.module';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DriversModule } from './drivers/drivers.module';
import { ExpensesModule } from './expenses/expenses.module';
import { FuelModule } from './fuel/fuel.module';
import { MediaModule } from './media/media.module';
import { PrismaModule } from './prisma/prisma.module';
import { ServiceRequestsModule } from './service-requests/service-requests.module';
import { ServicesModule } from './services/services.module';
import { SettlementsModule } from './settlements/settlements.module';
import { SpjModule } from './spj/spj.module';
import { TrackingModule } from './tracking/tracking.module';
import { UsersModule } from './users/users.module';
import { VehiclesModule } from './vehicles/vehicles.module';

@Module({
  imports: [
    PrismaModule,
    MediaModule,
    AuthModule,
    DashboardModule,
    TrackingModule,
    UsersModule,
    DriversModule,
    VehiclesModule,
    SpjModule,
    ServiceRequestsModule,
    SettlementsModule,
    ServicesModule,
    ExpensesModule,
    AllowancesModule,
    FuelModule,
  ],
})
export class AppModule {}
