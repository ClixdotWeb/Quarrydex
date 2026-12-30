import { Transform, Type } from 'class-transformer';
import { ERP_PERMISSIONS } from './common/erp-auth';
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
// At most 12 digits before the point: the database keeps money as Decimal(14,2) (QD-008).
const NUM = /^-?\d{1,12}(\.\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const IsNum = () => Matches(NUM, { message: '$property must be a number (at most 12 digits before the decimal point)' });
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
  @IsOptional() @IsArray() @IsIn(ERP_PERMISSIONS, { each: true }) permissions?: string[];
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
  /** Sub-group (Sundry Debtors, Duties & Taxes...). Its primary must equal `group`. */
  @IsOptional() @IsString() groupId?: string;
  @IsOptional() @IsString() @Matches(/^[0-9A-Z]{15}$|^$/, { message: 'gstin must be 15 letters/digits' }) gstin?: string;
  @IsOptional() @IsString() @Matches(/^\d{2}$|^$/, { message: 'stateCode must be 2 digits' }) stateCode?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) creditDays?: number;
  @IsOptional() @IsBoolean() billWise?: boolean;
  @IsOptional() @IsString() @MaxLength(80) bankName?: string;
  @IsOptional() @IsString() @MaxLength(40) bankAccountNo?: string;
  @IsOptional() @IsString() @MaxLength(20) ifsc?: string;
}

export class UpdateLedgerDto {
  @IsOptional() @IsString() groupId?: string;
  @IsOptional() @IsString() @Matches(/^[0-9A-Z]{15}$|^$/, { message: 'gstin must be 15 letters/digits' }) gstin?: string;
  @IsOptional() @IsString() @Matches(/^\d{2}$|^$/, { message: 'stateCode must be 2 digits' }) stateCode?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) creditDays?: number;
  @IsOptional() @IsBoolean() billWise?: boolean;
  @IsOptional() @IsString() @MaxLength(80) bankName?: string;
  @IsOptional() @IsString() @MaxLength(40) bankAccountNo?: string;
  @IsOptional() @IsString() @MaxLength(20) ifsc?: string;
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
  @IsOptional() @IsString() @MaxLength(10) hsnCode?: string;
  /** Total GST % ('' or null clears it). */
  @IsOptional() @Transform(toStr) gstRate?: string | null;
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
  @IsOptional() @IsString() costCentreId?: string;
}

/** Settles (part of) an open bill of the party on this line. */
export class AllocationDto {
  @IsString() @IsNotEmpty() ledgerId: string;
  @IsString() @IsNotEmpty() billRefId: string;
  @NumField() amount: string;
}

export class CreateVoucherDto {
  @IsIn(['PAYMENT', 'RECEIPT', 'JOURNAL', 'CONTRA']) voucherType: 'PAYMENT' | 'RECEIPT' | 'JOURNAL' | 'CONTRA';
  @IsOptional() @IsDate() date?: string;
  /** Division id or code (QUARRY / PLANT / VEHICLE / SALES / ADMIN). Defaults to ADMIN. */
  @IsOptional() @IsString() division?: string;
  @IsOptional() @IsString() @MaxLength(60) referenceNo?: string;
  @IsOptional() @IsString() @MaxLength(500) narration?: string;
  @IsArray() @ArrayMinSize(2) @ValidateNested({ each: true }) @Type(() => VoucherEntryDto) entries: VoucherEntryDto[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => AllocationDto) allocations?: AllocationDto[];
  /** Cheque / UTR number and date. */
  @IsOptional() @IsString() @MaxLength(40) instrumentNo?: string;
  @IsOptional() @IsDate() instrumentDate?: string;
  @IsOptional() @IsBoolean() confirmWarnings?: boolean;
}

export class PurchaseLineDto {
  @IsString() @IsNotEmpty() itemId: string;
  @NumField() qty: string;
  @NumField() rate: string;
  /** true: qty and rate are in the item's second unit (e.g. Loads); stock is still kept in the main unit. */
  @IsOptional() @IsBoolean() inAltUnit?: boolean;
  /** Main units per alt unit for this line (e.g. this truck carried 110 CFT). Defaults to the item's factor. */
  @IsOptional() @NumField() altFactor?: string;
  /** GST % on this line (GST companies). Defaults to the item's rate. */
  @IsOptional() @NumField() gstRate?: string;
}

export class CreatePurchaseDto {
  @IsOptional() @IsDate() date?: string;
  @IsOptional() @IsString() division?: string;
  /** Supplier, cash or bank ledger that is credited. */
  @IsString() @IsNotEmpty() partyLedgerId: string;
  @IsOptional() @IsString() @MaxLength(60) supplierInvoiceNo?: string;
  @IsOptional() @IsString() @MaxLength(500) narration?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => PurchaseLineDto) lines: PurchaseLineDto[];
  @IsOptional() @IsBoolean() confirmWarnings?: boolean;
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
  @IsOptional() @IsBoolean() confirmWarnings?: boolean;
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
  @IsOptional() @IsBoolean() confirmWarnings?: boolean;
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
  @IsOptional() @IsBoolean() confirmWarnings?: boolean;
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
  @IsOptional() @IsArray() @IsIn(ERP_PERMISSIONS, { each: true }) permissions?: string[];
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

// ---------- accounting (24 Dec 2026) ----------
export class NoteLineDto {
  @IsString() @IsNotEmpty() itemId: string;
  @NumField() qty: string;
  /** Rate per unit credited / debited to the party (before GST). */
  @NumField() rate: string;
  @IsOptional() @NumField() gstRate?: string;
}

/** Credit note (sales return / allowance) or debit note (purchase return / claim). */
export class CreateNoteDto {
  @IsOptional() @IsDate() date?: string;
  @IsString() @IsNotEmpty() partyLedgerId: string;
  /** Original invoice / bill number (printed). */
  @IsOptional() @IsString() @MaxLength(60) againstRef?: string;
  /** Open bill to settle with this note; otherwise the note stays On Account. */
  @IsOptional() @IsString() againstBillRefId?: string;
  /** Sales invoice the goods came from (credit note): returned stock goes back at that invoice's cost. */
  @IsOptional() @IsString() againstInvoiceId?: string;
  /** Purchase voucher the goods go back to (debit note): limits the return to bought − already returned. */
  @IsOptional() @IsString() againstPurchaseId?: string;
  /** true (default): goods come back / go back and stock moves. false: amount-only (rate difference, discount). */
  @IsOptional() @IsBoolean() withGoods?: boolean;
  @IsString() @IsNotEmpty() @MaxLength(300) reason: string;
  /** Amount-only notes: value before GST. */
  @IsOptional() @NumField() amount?: string;
  @IsOptional() @NumField() gstRate?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => NoteLineDto) lines?: NoteLineDto[];
  @IsOptional() @IsBoolean() confirmWarnings?: boolean;
}

export class StockAdjustmentLineDto {
  @IsString() @IsNotEmpty() itemId: string;
  /** Physically counted quantity; the difference from book stock is adjusted. */
  @NumField() countedQty: string;
  /** Cost per unit for excess stock when the item has no average cost yet. */
  @IsOptional() @NumField() rate?: string;
}

export class StockAdjustmentDto {
  @IsOptional() @IsDate() date?: string;
  @IsString() @IsNotEmpty() @MaxLength(300) reason: string;
  @IsOptional() @IsString() division?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => StockAdjustmentLineDto) lines: StockAdjustmentLineDto[];
}

export class FinancialYearDto {
  @IsString() @IsNotEmpty() @MaxLength(20) name: string;
  @IsDate() startDate: string;
  @IsDate() endDate: string;
}

export class ReasonDto {
  @IsString() @IsNotEmpty() @MaxLength(300) reason: string;
}

export class AccountingSettingsDto {
  @IsOptional() @IsObject() warnings?: Record<string, boolean>;
  @IsOptional() @IsIn(['ABSORB', 'ACCRUE']) productionCostMode?: 'ABSORB' | 'ACCRUE';
  @IsOptional() @IsObject() gst?: { enabled?: boolean; stateCode?: string | null; gstin?: string | null };
  /** Lock books up to this date (inclusive); null unlocks. */
  @IsOptional() @Matches(DATE, { message: 'lockedUpTo must be YYYY-MM-DD' }) lockedUpTo?: string | null;
}

export class LedgerGroupDto {
  @IsString() @IsNotEmpty() @MaxLength(80) name: string;
  @IsString() @IsNotEmpty() parentId: string;
}

export class CostCentreDto {
  @IsString() @IsNotEmpty() @MaxLength(80) name: string;
  @IsIn(['VEHICLE', 'MACHINE', 'SITE', 'OTHER']) kind: string;
}

export class UpdateCostCentreDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) name?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class BankDateLineDto {
  @IsString() @IsNotEmpty() entryId: string;
  @IsOptional() @IsDate() bankDate?: string | null;
}

export class BankDatesDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => BankDateLineDto) lines: BankDateLineDto[];
}
