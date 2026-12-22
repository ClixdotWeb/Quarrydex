import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

// Amounts and quantities travel as strings ("1234.50") or numbers; the engine parses them as exact decimals.
const NUM = /^-?\d+(\.\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const IsNum = () => Matches(NUM, { message: '$property must be a number' });
const IsDate = () => Matches(DATE, { message: '$property must be YYYY-MM-DD' });

// Accepts 12.5 or "12.5": numbers are turned into strings first so no float rounding happens.
const toStr = ({ value }: { value: any }) => (value === null || value === undefined || value === '' ? value : String(value));
const NumField = () => (target: any, key: string) => {
  Transform(toStr)(target, key);
  IsNum()(target, key);
};

// ---------- auth ----------
export class LoginDto {
  @IsString() @IsNotEmpty() username: string;
  @IsString() @IsNotEmpty() password: string;
}

export class DevLoginDto {
  @IsString() @IsNotEmpty() username: string;
}

export class SwitchCompanyDto {
  @IsString() @IsNotEmpty() companyId: string;
}

export class CreateUserDto {
  @IsString() @IsNotEmpty() @MaxLength(60) username: string;
  @IsString() @IsNotEmpty() @MaxLength(120) fullName: string;
  @IsString() @IsNotEmpty() @MaxLength(200) email: string;
  @IsString() @Matches(/^.{8,}$/, { message: 'password must be at least 8 characters' }) password: string;
  @IsIn(['COMPANY_ADMIN', 'ACCOUNTANT', 'OPERATOR']) role: 'COMPANY_ADMIN' | 'ACCOUNTANT' | 'OPERATOR';
  @IsOptional() @IsArray() @IsString({ each: true }) permissions?: string[];
  /** SUPER_ADMIN only: create the user in another company. */
  @IsOptional() @IsString() companyId?: string;
}

// ---------- masters ----------
export class CreateLedgerDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name: string;
  @IsIn(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE']) group: string;
  @IsOptional() @IsIn(['GENERAL', 'CASH', 'BANK', 'CUSTOMER', 'SUPPLIER']) nature?: string;
  @IsOptional() @NumField() openingBalance?: string;
  @IsOptional() @IsIn(['DR', 'CR']) openingSide?: 'DR' | 'CR';
}

export class UpdateLedgerDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) name?: string;
  @IsOptional() @NumField() openingBalance?: string;
  @IsOptional() @IsIn(['DR', 'CR']) openingSide?: 'DR' | 'CR';
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateItemDto {
  @IsString() @IsNotEmpty() @MaxLength(30) code: string;
  @IsString() @IsNotEmpty() @MaxLength(120) name: string;
  @IsIn(['RAW_MATERIAL', 'CONSUMABLE', 'FINISHED_GOOD']) category: string;
  @IsString() @IsNotEmpty() @MaxLength(20) unit: string;
  @IsString() @IsNotEmpty() stockLedgerId: string;
}

export class UpdateItemDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) name?: string;
  /** Usual selling rate per unit ('' or null clears it). */
  @IsOptional() @Transform(toStr) saleRate?: string | null;
  /** Second buying unit, e.g. "Load" for Quarry Dust kept in CFT ('' clears it). */
  @IsOptional() @IsString() @MaxLength(20) altUnit?: string;
  /** How many stock units make one altUnit (e.g. 100 CFT per Load). */
  @IsOptional() @Transform(toStr) altFactor?: string | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class ItemOpeningDto {
  @NumField() qty: string;
  @NumField() rate: string;
  @IsOptional() @IsDate() date?: string;
}

// ---------- vouchers ----------
export class VoucherEntryDto {
  @IsString() @IsNotEmpty() ledgerId: string;
  @IsOptional() @NumField() debit?: string;
  @IsOptional() @NumField() credit?: string;
  @IsOptional() @IsString() divisionId?: string;
}

export class CreateVoucherDto {
  @IsIn(['PAYMENT', 'RECEIPT', 'JOURNAL', 'CONTRA']) voucherType: 'PAYMENT' | 'RECEIPT' | 'JOURNAL' | 'CONTRA';
  @IsOptional() @IsDate() date?: string;
  /** Division id or code (QUARRY / PLANT / VEHICLE / SALES / ADMIN). Defaults to ADMIN. */
  @IsOptional() @IsString() division?: string;
  @IsOptional() @IsString() @MaxLength(60) referenceNo?: string;
  @IsOptional() @IsString() @MaxLength(500) narration?: string;
  @IsArray() @ArrayMinSize(2) @ValidateNested({ each: true }) @Type(() => VoucherEntryDto) entries: VoucherEntryDto[];
}

export class PurchaseLineDto {
  @IsString() @IsNotEmpty() itemId: string;
  @NumField() qty: string;
  @NumField() rate: string;
  /** true: qty and rate are in the item's second unit (e.g. Loads); stock is still kept in the main unit. */
  @IsOptional() @IsBoolean() inAltUnit?: boolean;
  /** Main units per alt unit for this line (e.g. this truck carried 110 CFT). Defaults to the item's factor. */
  @IsOptional() @NumField() altFactor?: string;
}

export class CreatePurchaseDto {
  @IsOptional() @IsDate() date?: string;
  @IsOptional() @IsString() division?: string;
  /** Supplier, cash or bank ledger that is credited. */
  @IsString() @IsNotEmpty() partyLedgerId: string;
  @IsOptional() @IsString() @MaxLength(60) supplierInvoiceNo?: string;
  @IsOptional() @IsString() @MaxLength(500) narration?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => PurchaseLineDto) lines: PurchaseLineDto[];
}

export class SalesLineDto {
  @IsString() @IsNotEmpty() itemId: string;
  @NumField() qty: string;
  @NumField() baseRate: string;
  @IsOptional() @NumField() transportRate?: string;
}

export class CreateSalesInvoiceDto {
  @IsOptional() @IsDate() date?: string;
  @IsOptional() @IsString() division?: string;
  /** Customer ledger (credit sale) or cash / bank ledger (cash sale). */
  @IsString() @IsNotEmpty() customerLedgerId: string;
  @IsOptional() @IsString() @MaxLength(30) vehicleNo?: string;
  @IsOptional() @IsString() @MaxLength(500) narration?: string;
  /** true (default): transport part of revenue is credited to Transport Income under VEHICLE. false: all to Sales. */
  @IsOptional() @IsBoolean() splitTransport?: boolean;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => SalesLineDto) lines: SalesLineDto[];
}

// ---------- production ----------
export class BatchOutputDto {
  @IsString() @IsNotEmpty() itemId: string;
  @NumField() splitPct: string;
}

export class DirectCostDto {
  @IsString() @IsNotEmpty() ledgerId: string;
  @NumField() amount: string;
}

export class ProcessingBatchDto {
  @IsIn(['WASHING', 'PLANT_PROCESSING']) batchType: 'WASHING' | 'PLANT_PROCESSING';
  @IsOptional() @IsDate() date?: string;
  @IsOptional() @IsString() division?: string;
  @IsString() @IsNotEmpty() inputItemId: string;
  @NumField() inputQty: string;
  /** Omit to use the company default (Kohinoor washing: 25). */
  @IsOptional() @NumField() wastagePct?: string;
  /** Omit to use the company default split (Kohinoor washing: M-Sand 70 / Clay Sand 30). */
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => BatchOutputDto) outputs?: BatchOutputDto[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => DirectCostDto) directCosts?: DirectCostDto[];
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class ConsumableDto {
  @IsString() @IsNotEmpty() itemId: string;
  @NumField() qty: string;
}

export class BlastingBatchDto {
  @IsOptional() @IsDate() date?: string;
  @IsOptional() @IsString() division?: string;
  @Type(() => Number) @IsInt() @Min(1) holesDrilled: number;
  @IsArray() @ValidateNested({ each: true }) @Type(() => ConsumableDto) consumables: ConsumableDto[];
  @IsOptional() @NumField() drillingCost?: string;
  @IsOptional() @NumField() blastingLabourCost?: string;
  /** Omit to use the company default (≈ 90.9). Never hardcoded in the engine. */
  @IsOptional() @NumField() yieldRatioPct?: string;
  /** Loads actually counted; overrides the estimate. */
  @IsOptional() @NumField() actualOutputQty?: string;
  /** Defaults to the item with code RAW_STONE. */
  @IsOptional() @IsString() outputItemId?: string;
  @IsOptional() @IsString() drillingLedgerId?: string;
  @IsOptional() @IsString() labourLedgerId?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

// ---------- reports ----------
export class DateRangeQuery {
  @IsOptional() @IsDate() from?: string;
  @IsOptional() @IsDate() to?: string;
  @IsOptional() @IsString() division?: string;
}

// ---------- cancel / settings / users ----------
export class CancelDto {
  @IsString() @IsNotEmpty() @MaxLength(300) reason: string;
}

export class UpdateUserDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) fullName?: string;
  @IsOptional() @IsIn(['COMPANY_ADMIN', 'ACCOUNTANT', 'OPERATOR']) role?: 'COMPANY_ADMIN' | 'ACCOUNTANT' | 'OPERATOR';
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @Matches(/^.{8,}$/, { message: 'password must be at least 8 characters' }) password?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) permissions?: string[];
}

export class ChangePasswordDto {
  @IsString() @IsNotEmpty() currentPassword: string;
  @IsString() @Matches(/^.{8,}$/, { message: 'newPassword must be at least 8 characters' }) newPassword: string;
}

export class ProductionDefaultsDto {
  /** Free-form JSON checked by ProductionService.updateDefaults (shape: ProductionDefaults). */
  @IsObject() defaults: Record<string, any>;
}

// ---------- employees / vehicles / machineries ----------
export class CreateMemberDto {
  @IsIn(['EMPLOYEE', 'VEHICLE', 'MACHINERY']) kind: 'EMPLOYEE' | 'VEHICLE' | 'MACHINERY';
  @IsString() @IsNotEmpty() @MaxLength(80) name: string;
  @IsOptional() @IsString() @MaxLength(40) code?: string;
  @IsOptional() @IsString() @MaxLength(60) type?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsIn(['QUARRY', 'PLANT', 'VEHICLE', 'SALES', 'ADMIN']) division?: string;
  @IsOptional() @IsString() @MaxLength(300) notes?: string;
}

export class UpdateMemberDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(40) code?: string;
  @IsOptional() @IsString() @MaxLength(60) type?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsIn(['QUARRY', 'PLANT', 'VEHICLE', 'SALES', 'ADMIN']) division?: string;
  @IsOptional() @IsString() @MaxLength(300) notes?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class BalancesQuery {
  @IsOptional() @IsDate() from?: string;
  @IsOptional() @IsDate() to?: string;
  /** Comma list: CUSTOMER,SUPPLIER / CASH,BANK */
  @IsOptional() @IsString() nature?: string;
  @IsOptional() @IsString() group?: string;
}
