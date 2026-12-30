import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { ErpAuthGuard } from './common/erp-auth';
import { PostingService } from './core/posting.service';
import { ErpController, ErpErrorInterceptor } from './erp.controller';
import { ErpAuthService, MastersService } from './services/auth-masters.service';
import { MembersService } from './services/members.service';
import { ProductionService } from './services/production.service';
import { ReportsService } from './services/reports.service';
import { VouchersService } from './services/vouchers.service';
import { AccountingReportsService } from './services/accounting-reports.service';
import { AccountingService } from './services/accounting.service';
import { BillsService } from './services/bills.service';
import { NotesService } from './services/notes.service';
import { TaxService } from './services/tax.service';

function erpSecret() {
  const secret = process.env.ERP_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error('ERP_JWT_SECRET (or JWT_SECRET) must be set.');
  return secret;
}

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      useFactory: () => ({ secret: erpSecret(), signOptions: { expiresIn: process.env.ERP_JWT_EXPIRES_IN || '12h' } }),
    }),
  ],
  controllers: [ErpController],
  providers: [ErpAuthGuard, ErpErrorInterceptor, PostingService, ErpAuthService, MastersService, VouchersService, ProductionService, ReportsService, MembersService, BillsService, TaxService, AccountingService, AccountingReportsService, NotesService],
})
export class ErpModule {}
