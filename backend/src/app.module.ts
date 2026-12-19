import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { ErpModule } from './erp/erp.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, ErpModule],
})
export class AppModule {}
