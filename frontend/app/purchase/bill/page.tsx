'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
  RotateCcw,
  Check,
  X,
  Edit2,
  Trash2,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  Eye,
  Truck,
  Building2,
  Boxes,
  FileSpreadsheet,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  Receipt,
  DollarSign,
  User,
  Scale,
  MapPin,
  Calendar,
  Layers,
  Sparkles,
  ShoppingBag,
  Percent,
  Bookmark,
  Link2,
  RefreshCw,
  List,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';

// ==========================================
// Types
// ==========================================
export type PurchaseBillStatus = 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';

export interface PurchaseBillItem {
  id: string;
  productId: string;
  productName: string;
  unit: string;
  qtyPerTrip: number;
  quantity: number;
  lastRate?: number;
  rate: number;
  amount: number;
  isNonCommercial: boolean;
}

export interface PurchaseBillRecord {
  id: string;
  billNo: string;
  timestamp: string;
  companyName: string;
  vehicleId: string;
  vehicleNumber: string;
  supplierId: string;
  supplierName: string;
  place: string;
  driverName: string;
  hasDriver: boolean;
  loaderName: string;
  hasLoader: boolean;
  trips: number;
  rentPerTrip: number;
  hasRent: boolean;
  bataPerTrip: number;
  hasBata: boolean;
  wagePerTrip: number;
  hasWage: boolean;
  commissionName: string;
  commissionPlace: string;
  isMember: boolean;
  priceCategory: string;
  refNo?: string;
  salesman?: string;
  items: PurchaseBillItem[];
  additivesIncome: number;
  deductivesExpense: number;
  freightAmount: number;
  roundAmount: number;
  netAmount: number;
  paidCash: number;
  paidBank: number;
  bankName?: string;
  balanceAmount: number;
  partyTotalBalance: number;
  donationAmount: number;
  paperSize: string;
  remark1?: string;
  remark2?: string;
  status: PurchaseBillStatus;
}

export interface PurchaseVehicleOption {
  id: string;
  number: string;
  supplierId?: string;
  driver: string;
  loader: string;
  bataPercentage: number;
  cft: number;
  ownership: 'Our' | 'Other';
}

export interface PurchaseSupplierOption {
  id: string;
  name: string;
  careOf?: string;
  state: string;
  gstNumber?: string;
  mobile: string;
  address: string;
  crLimit: number;
  drLimit: number;
  priceCategory: string;
  balance: number;
}

export interface PurchaseProductOption {
  id: string;
  name: string;
  defaultUnit: string;
  rate: number;
  lastRate: number;
}

// Configs: Price Rules (Screenshot 3 Match)
export interface PurchasePriceRule {
  id: string;
  code: string;
  party: string;
  category: string;
  product: string;
  minQty: string;
  rate1: number;
  rate2: number;
  hsnCode?: string;
  tax?: string;
  relation: string;
  rMinQty: string;
  rRate1: string;
  rRate2: string;
}

// Configs: Price Categories (Screenshot 4 Match)
export interface PriceCategoryRecord {
  id: string;
  index: number;
  name: string;
  tagColor: string; // 'lightsalmon' | 'khaki'
  badgeBg: string; // '#FFA07A' | '#F0E68C'
  badgeText: string;
}

// Configs: Freights (Screenshot 1 & 2 Match)
export interface PurchaseFreightRule {
  id: string;
  place: string;
  category: string;
  party: string;
  vehicle: string;
  minQty: string;
  rent: number;
  bata: number;
  wage: number;
}

// Configs: Invoice Batches (Screenshot 4 Match)
export interface PurchaseInvoiceBatch {
  id: string;
  index: number;
  date: string;
  firmGst: string;
  name: string;
  tax: 'Yes' | 'No';
  gstType: string;
  stateType: string;
  startNo: number;
  prefix: string;
  suffix: string;
}

// Configs: Places
export interface QuarryPlaceRecord {
  id: string;
  name: string;
  district: string;
  distanceKm: number;
  supervisor: string;
  royaltyPerCft: number;
  activeStatus: boolean;
}

// Configs: Commissions
export interface CommissionAgentRecord {
  id: string;
  agentName: string;
  type: 'Loader Gang' | 'Mining Broker' | 'Transport Agent' | 'Member';
  phone: string;
  ratePerCft: number;
  ratePerTrip: number;
  activeStatus: boolean;
}

// Configs: Commissions Credited (Screenshot 2 Match)
export interface CommissionCreditedRecord {
  id: string;
  date: string;
  applicant: string;
  commission: string;
  commissionableAmount: number;
  minValueAndCreditAmount: number;
}

// Configs: Ledgers & Ledger Heads (Screenshot 3 Match)
export interface LedgerRecord {
  id: string;
  name: string;
  headName: string;
  code: string;
  phone: string;
  balance: number;
  hasFlag?: boolean;
  canEdit?: boolean;
}

export interface LedgerHeadRecord {
  id: string;
  name: string;
  type: 'DIRECT_EXPENSE' | 'RAW_MATERIAL' | 'LIABILITY' | 'EQUITY';
  count: number;
  hasFlag?: boolean;
  isHighlighted?: boolean;
}

// Initial Mock Datasets
const INITIAL_SUPPLIERS: PurchaseSupplierOption[] = [
  {
    id: 'sup-01',
    name: 'Western Ghats Blasting & Mining Co',
    careOf: 'Mathew Abraham',
    state: 'KERALA',
    gstNumber: '32AABCB1234F1Z1',
    mobile: '+91 98470 55112',
    address: 'Quarry Hill Road, Kondotty',
    crLimit: 500000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 142000,
  },
  {
    id: 'sup-02',
    name: 'Malabar Mining & Stone Suppliers',
    careOf: 'K.P. Hamsa',
    state: 'KERALA',
    gstNumber: '32AABCM9876E1Z5',
    mobile: '+91 98470 66223',
    address: 'Bypass Quarry Zone, Calicut',
    crLimit: 300000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 86500,
  },
  {
    id: 'sup-03',
    name: 'Highland Granite Quarry Works',
    careOf: 'Nasser K.V.',
    state: 'KERALA',
    gstNumber: '32AACCH3344D1Z2',
    mobile: '+91 98470 77334',
    address: 'Estate Junction, Ramanattukara',
    crLimit: 400000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 215000,
  },
  {
    id: 'sup-04',
    name: 'Local Stone Truckers Union',
    careOf: 'Ramesh',
    state: 'KERALA',
    mobile: '+91 98470 88445',
    address: 'Counter Gate, Beta Site',
    crLimit: 100000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 0,
  },
  // Parties from Screenshot 3
  {
    id: 'sup-05',
    name: 'ASLAM BOULDER',
    careOf: 'Aslam',
    state: 'KERALA',
    mobile: '+91 98470 11001',
    address: 'Kondotty Pit Block A',
    crLimit: 200000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 45000,
  },
  {
    id: 'sup-06',
    name: 'BICHAWA BOULDER',
    careOf: 'Bichawa',
    state: 'KERALA',
    mobile: '+91 98470 22002',
    address: 'Melmuri Pit Quarry',
    crLimit: 300000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 78000,
  },
  {
    id: 'sup-07',
    name: 'CHINNASWAMY BOULDER',
    careOf: 'Chinnaswamy',
    state: 'TAMIL NADU',
    mobile: '+91 98470 33003',
    address: 'Border Heavy Rock Depot',
    crLimit: 250000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 62000,
  },
  {
    id: 'sup-08',
    name: 'HASEEB BOULDER',
    careOf: 'Haseeb',
    state: 'KERALA',
    mobile: '+91 98470 44004',
    address: 'Quarry Hill Sector 2',
    crLimit: 350000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 115000,
  },
  {
    id: 'sup-09',
    name: 'MELMURI GRANITES',
    careOf: 'Moideen',
    state: 'KERALA',
    mobile: '+91 98470 55005',
    address: 'Melmuri Main Road',
    crLimit: 500000,
    drLimit: 0,
    priceCategory: 'Retail',
    balance: 195000,
  },
];

const INITIAL_VEHICLES: PurchaseVehicleOption[] = [
  { id: 'v-01', number: 'KL 11 AC 766', supplierId: 'sup-01', driver: 'Manoj Kumar', loader: 'Babu Loader', bataPercentage: 10, cft: 92, ownership: 'Other' },
  { id: 'v-02', number: 'KL 11 AG 999', supplierId: 'sup-02', driver: 'Alas Driver', loader: 'Ravi Loader', bataPercentage: 10, cft: 88, ownership: 'Other' },
  { id: 'v-03', number: 'KL 11 BM 6537', supplierId: 'sup-03', driver: 'Aji Tipper', loader: 'Self Load', bataPercentage: 0, cft: 138, ownership: 'Our' },
  { id: 'v-04', number: 'KL 10 AR 7706', supplierId: 'sup-01', driver: 'Latheef K', loader: 'Site Crew A', bataPercentage: 12, cft: 100, ownership: 'Other' },
];

const INITIAL_MATERIALS: PurchaseProductOption[] = [
  { id: 'mat-00', name: 'Boulder', defaultUnit: 'CFT', rate: 35.0, lastRate: 35.0 },
  { id: 'mat-01', name: 'Raw Boulder (Rough Stone)', defaultUnit: 'CFT', rate: 22.0, lastRate: 21.5 },
  { id: 'mat-02', name: 'Blasted Granite Lumps', defaultUnit: 'CFT', rate: 24.5, lastRate: 24.0 },
  { id: 'mat-03', name: 'Quarry Waste / Soil Rubble', defaultUnit: 'CFT', rate: 12.0, lastRate: 11.5 },
  { id: 'mat-04', name: 'River Bed Hard Gravel', defaultUnit: 'CFT', rate: 28.0, lastRate: 27.5 },
  { id: 'mat-05', name: 'Diesel / Fuel (Industrial)', defaultUnit: 'LTR', rate: 89.5, lastRate: 89.0 },
];

// Screenshot 3 exact mock records
const INITIAL_PURCHASE_PRICES: PurchasePriceRule[] = [
  {
    id: 'pr-1',
    code: '1#268',
    party: 'ASLAM BOULDER',
    category: 'Retail',
    product: 'Boulder',
    minQty: '1CFT',
    rate1: 35,
    rate2: 35,
    hsnCode: '-',
    tax: '-',
    relation: '1 CFT = 1 CFT',
    rMinQty: '1CFT',
    rRate1: '35/CFT',
    rRate2: '35/CFT',
  },
  {
    id: 'pr-2',
    code: '2#267',
    party: 'BICHAWA BOULDER',
    category: 'Retail',
    product: 'Boulder',
    minQty: '1CFT',
    rate1: 35,
    rate2: 35,
    hsnCode: '-',
    tax: '-',
    relation: '1 CFT = 1 CFT',
    rMinQty: '1CFT',
    rRate1: '35/CFT',
    rRate2: '35/CFT',
  },
  {
    id: 'pr-3',
    code: '3#278',
    party: 'CHINNASWAMY BOULDER',
    category: 'Retail',
    product: 'Boulder',
    minQty: '1CFT',
    rate1: 34,
    rate2: 34,
    hsnCode: '-',
    tax: '-',
    relation: '1 CFT = 1 CFT',
    rMinQty: '1CFT',
    rRate1: '34/CFT',
    rRate2: '34/CFT',
  },
  {
    id: 'pr-4',
    code: '4#280',
    party: 'HASEEB BOULDER',
    category: 'Retail',
    product: 'Boulder',
    minQty: '1CFT',
    rate1: 35,
    rate2: 35,
    hsnCode: '-',
    tax: '-',
    relation: '1 CFT = 1 CFT',
    rMinQty: '1CFT',
    rRate1: '35/CFT',
    rRate2: '35/CFT',
  },
  {
    id: 'pr-5',
    code: '5#271',
    party: 'MELMURI GRANITES',
    category: 'Retail',
    product: 'Boulder',
    minQty: '1CFT',
    rate1: 28,
    rate2: 28,
    hsnCode: '-',
    tax: '-',
    relation: '1 CFT = 1 CFT',
    rMinQty: '1CFT',
    rRate1: '28/CFT',
    rRate2: '28/CFT',
  },
];

// Screenshot 4 exact mock records
const INITIAL_PRICE_CATEGORIES: PriceCategoryRecord[] = [
  { id: 'pc-1', index: 1, name: 'Retail', tagColor: 'lightsalmon', badgeBg: '#FFA07A', badgeText: '#2d1406' },
  { id: 'pc-2', index: 2, name: 'Wholesale', tagColor: 'khaki', badgeBg: '#F0E68C', badgeText: '#2e2704' },
];

const INITIAL_PURCHASE_FREIGHTS: PurchaseFreightRule[] = [
  { id: 'fr-1', place: 'Kondotty Quarry', category: 'Retail', party: 'ASLAM BOULDER', vehicle: 'KL 11 AC 766', minQty: '92 CFT', rent: 1200, bata: 100, wage: 150 },
  { id: 'fr-2', place: 'Melmuri Pit', category: 'Retail', party: 'MELMURI GRANITES', vehicle: 'KL 11 BM 6537', minQty: '138 CFT', rent: 1500, bata: 120, wage: 200 },
  { id: 'fr-3', place: 'Bypass Quarry Area', category: 'Retail', party: 'BICHAWA BOULDER', vehicle: 'KL 11 AG 999', minQty: '88 CFT', rent: 1400, bata: 100, wage: 150 },
  { id: 'fr-4', place: 'Border Depot', category: 'Retail', party: 'CHINNASWAMY BOULDER', vehicle: 'KL 10 AR 7706', minQty: '100 CFT', rent: 2600, bata: 200, wage: 300 },
];

// Screenshot 4 exact mock records
const INITIAL_PURCHASE_INVOICE_BATCHES: PurchaseInvoiceBatch[] = [
  {
    id: 'pib-1',
    index: 1,
    date: '01-05-2022',
    firmGst: 'BETA GRANITES',
    name: 'Purchase Start Up',
    tax: 'Yes',
    gstType: '—',
    stateType: '—',
    startNo: 1,
    prefix: '—',
    suffix: '—',
  },
  {
    id: 'pib-2',
    index: 2,
    date: '01-05-2022',
    firmGst: 'BETA GRANITES',
    name: 'Purchase Start Up',
    tax: 'No',
    gstType: '—',
    stateType: '—',
    startNo: 1,
    prefix: '—',
    suffix: '—',
  },
];

const INITIAL_PLACES: QuarryPlaceRecord[] = [
  { id: 'pl-1', name: 'Kondotty Quarry Pit 1', district: 'Malappuram', distanceKm: 8, supervisor: 'Rajan P', royaltyPerCft: 3.5, activeStatus: true },
  { id: 'pl-2', name: 'Melmuri Deep Pit', district: 'Malappuram', distanceKm: 14, supervisor: 'Hamza K', royaltyPerCft: 4.0, activeStatus: true },
  { id: 'pl-3', name: 'Bypass Quarry Area', district: 'Kozhikode', distanceKm: 11, supervisor: 'Suresh Babu', royaltyPerCft: 3.5, activeStatus: true },
  { id: 'pl-4', name: 'Feroke Mining Reach', district: 'Kozhikode', distanceKm: 16, supervisor: 'Vinod M', royaltyPerCft: 4.5, activeStatus: true },
  { id: 'pl-5', name: 'Karuvarakundu Granite Pit', district: 'Malappuram', distanceKm: 28, supervisor: 'Moideen Kutty', royaltyPerCft: 3.0, activeStatus: true },
];

const INITIAL_COMMISSIONS: CommissionAgentRecord[] = [
  { id: 'com-1', agentName: 'Babu Loader Gang', type: 'Loader Gang', phone: '+91 98470 11223', ratePerCft: 1.5, ratePerTrip: 150, activeStatus: true },
  { id: 'com-2', agentName: 'Ravi Loader Crew', type: 'Loader Gang', phone: '+91 98470 22334', ratePerCft: 1.5, ratePerTrip: 200, activeStatus: true },
  { id: 'com-3', agentName: 'Calicut Mining Agents', type: 'Mining Broker', phone: '+91 98470 33445', ratePerCft: 2.0, ratePerTrip: 250, activeStatus: true },
  { id: 'com-4', agentName: 'Malabar Quarry Union Member', type: 'Member', phone: '+91 98470 44556', ratePerCft: 1.0, ratePerTrip: 100, activeStatus: true },
];

const INITIAL_LEDGERS: LedgerRecord[] = [
  { id: 'led-1', name: 'All Water Service', headName: '—', code: 'WTR-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-2', name: 'Bank Charge', headName: '—', code: 'BNK-CHG', phone: '—', balance: 0, hasFlag: true, canEdit: false },
  { id: 'led-3', name: 'Bank Deposit', headName: '—', code: 'BNK-DEP', phone: '—', balance: 0, hasFlag: true, canEdit: false },
  { id: 'led-4', name: 'Bank Interest', headName: '—', code: 'BNK-INT', phone: '—', balance: 0, hasFlag: true, canEdit: false },
  { id: 'led-5', name: 'Bank Opening', headName: '—', code: 'BNK-OPN', phone: '—', balance: 0, hasFlag: true, canEdit: false },
  { id: 'led-6', name: 'Bank Receipt', headName: '—', code: 'BNK-REC', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-7', name: 'Bank Withdrawal', headName: '—', code: 'BNK-WTH', phone: '—', balance: 0, hasFlag: true, canEdit: false },
  { id: 'led-8', name: 'Car Exp', headName: '—', code: 'CAR-EXP', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-9', name: 'Cash Receipt', headName: '—', code: 'CSH-REC', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-10', name: 'Diesel Account', headName: '—', code: 'DSL-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-11', name: 'Electricity Charge', headName: '—', code: 'ELE-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-12', name: 'Grease & Oil', headName: '—', code: 'OIL-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-13', name: 'Machine Maintenance', headName: '—', code: 'MCH-MNT', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-14', name: 'Motor Rep', headName: '—', code: 'MTR-REP', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-15', name: 'Office Exp', headName: '—', code: 'OFF-EXP', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-16', name: 'Petrol Charge', headName: '—', code: 'PET-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-17', name: 'Postage & Courier', headName: '—', code: 'PST-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-18', name: 'Printing & Stationary', headName: '—', code: 'PRN-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-19', name: 'Rent Payable', headName: '—', code: 'RNT-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-20', name: 'Staff Salary', headName: '—', code: 'SAL-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
  { id: 'led-21', name: 'Telephone Charge', headName: '—', code: 'TEL-01', phone: '—', balance: 0, hasFlag: false, canEdit: true },
];

const INITIAL_LEDGER_HEADS: LedgerHeadRecord[] = [
  { id: 'lh-1', name: 'Bata', type: 'DIRECT_EXPENSE', count: 1, hasFlag: true },
  { id: 'lh-2', name: 'Commissions', type: 'DIRECT_EXPENSE', count: 4, hasFlag: true },
  { id: 'lh-3', name: 'Fixed Assets', type: 'EQUITY', count: 8, hasFlag: true },
  { id: 'lh-4', name: 'General Inc/Exp', type: 'DIRECT_EXPENSE', count: 12, hasFlag: true },
  { id: 'lh-5', name: 'Investments', type: 'EQUITY', count: 3, hasFlag: true },
  { id: 'lh-6', name: 'Machine Rent', type: 'DIRECT_EXPENSE', count: 5, hasFlag: true },
  { id: 'lh-7', name: 'Maintenance', type: 'DIRECT_EXPENSE', count: 9, hasFlag: true },
  { id: 'lh-8', name: 'Profit Share', type: 'EQUITY', count: 2, hasFlag: true },
  { id: 'lh-9', name: 'Purchase', type: 'RAW_MATERIAL', count: 14, hasFlag: true, isHighlighted: true },
  { id: 'lh-10', name: 'Sales', type: 'DIRECT_EXPENSE', count: 18, hasFlag: true },
  { id: 'lh-11', name: 'Capital Account', type: 'EQUITY', count: 2, hasFlag: true },
  { id: 'lh-12', name: 'Current Assets', type: 'EQUITY', count: 6, hasFlag: true },
  { id: 'lh-13', name: 'Current Liabilities', type: 'LIABILITY', count: 7, hasFlag: true },
  { id: 'lh-14', name: 'Direct Expenses', type: 'DIRECT_EXPENSE', count: 15, hasFlag: true },
  { id: 'lh-15', name: 'Indirect Expenses', type: 'DIRECT_EXPENSE', count: 11, hasFlag: true },
  { id: 'lh-16', name: 'Loans (Liability)', type: 'LIABILITY', count: 4, hasFlag: true },
  { id: 'lh-17', name: 'Suspense Account', type: 'LIABILITY', count: 1, hasFlag: true },
];

const INITIAL_PURCHASE_BILLS: PurchaseBillRecord[] = [
  {
    id: 'pb-1020',
    billNo: 'PB-1020',
    timestamp: '12-09-2026 18:30:15',
    companyName: 'BETA GRANITES',
    vehicleId: 'v-01',
    vehicleNumber: 'KL 11 AC 766',
    supplierId: 'sup-01',
    supplierName: 'Western Ghats Blasting & Mining Co',
    place: 'Kondotty Quarry',
    driverName: 'Manoj Kumar',
    hasDriver: true,
    loaderName: 'Babu Loader',
    hasLoader: true,
    trips: 1,
    rentPerTrip: 1200,
    hasRent: true,
    bataPerTrip: 100,
    hasBata: true,
    wagePerTrip: 150,
    hasWage: true,
    commissionName: 'Calicut Agents',
    commissionPlace: 'Feroke',
    isMember: true,
    priceCategory: 'Retail',
    refNo: 'WG-991',
    salesman: 'rameesh',
    items: [
      {
        id: 'item-1',
        productId: 'mat-01',
        productName: 'Raw Boulder (Rough Stone)',
        unit: 'CFT',
        qtyPerTrip: 92,
        quantity: 92,
        lastRate: 21.5,
        rate: 22.0,
        amount: 2024,
        isNonCommercial: false,
      },
    ],
    additivesIncome: 0,
    deductivesExpense: 0,
    freightAmount: 1200,
    roundAmount: 0,
    netAmount: 3224,
    paidCash: 3224,
    paidBank: 0,
    bankName: 'KGB',
    balanceAmount: 0,
    partyTotalBalance: 142000,
    donationAmount: 0,
    paperSize: 'Thermal 3" (80mm)',
    status: 'ACTIVE',
  },
  {
    id: 'pb-1019',
    billNo: 'PB-1019',
    timestamp: '12-09-2026 17:15:40',
    companyName: 'BETA GRANITES',
    vehicleId: 'v-02',
    vehicleNumber: 'KL 11 AG 999',
    supplierId: 'sup-02',
    supplierName: 'Malabar Mining & Stone Suppliers',
    place: 'Bypass Site',
    driverName: 'Alas Driver',
    hasDriver: true,
    loaderName: 'Ravi Loader',
    hasLoader: true,
    trips: 2,
    rentPerTrip: 1500,
    hasRent: true,
    bataPerTrip: 100,
    hasBata: true,
    wagePerTrip: 200,
    hasWage: true,
    commissionName: 'Self Direct',
    commissionPlace: 'Local',
    isMember: false,
    priceCategory: 'Retail',
    items: [
      {
        id: 'item-1',
        productId: 'mat-02',
        productName: 'Blasted Granite Lumps',
        unit: 'CFT',
        qtyPerTrip: 88,
        quantity: 176,
        lastRate: 24.0,
        rate: 24.5,
        amount: 4312,
        isNonCommercial: false,
      },
    ],
    additivesIncome: 0,
    deductivesExpense: 150,
    freightAmount: 3000,
    roundAmount: 0,
    netAmount: 7162,
    paidCash: 2000,
    paidBank: 0,
    bankName: 'KGB',
    balanceAmount: 5162,
    partyTotalBalance: 91662,
    donationAmount: 0,
    paperSize: 'Thermal 3" (80mm)',
    status: 'ACTIVE',
  },
];

export default function PurchaseBillPage() {
  const { toast } = useToast();

  // Active top tab: 'Add' (Default for rapid counter purchase intake) | 'List' | 'Configs'
  const [activeTab, setActiveTab] = useState<'Add' | 'List' | 'Configs'>('Add');

  // Master Data
  const [purchaseBills, setPurchaseBills] = useState<PurchaseBillRecord[]>(INITIAL_PURCHASE_BILLS);
  const [suppliers, setSuppliers] = useState<PurchaseSupplierOption[]>(INITIAL_SUPPLIERS);
  const [vehicles, setVehicles] = useState<PurchaseVehicleOption[]>(INITIAL_VEHICLES);
  const [materials] = useState<PurchaseProductOption[]>(INITIAL_MATERIALS);

  // Local Data Menu State
  const [showLocalDataMenu, setShowLocalDataMenu] = useState(false);

  // Live Clock
  const [currentClock, setCurrentClock] = useState('');
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();
      const hh = String(now.getHours()).padStart(2, '0');
      const min = String(now.getMinutes()).padStart(2, '0');
      const sec = String(now.getSeconds()).padStart(2, '0');
      setCurrentClock(`${dd}-${mm}-${yyyy} ${hh} ${min} ${sec}`);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // ==========================================
  // PURCHASE BILL FORM STATE (Screenshot 1 Match)
  // ==========================================
  const [currentBillNum, setCurrentBillNum] = useState(1021);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [placeInput, setPlaceInput] = useState('Kondotty Quarry');
  const [driverNameInput, setDriverNameInput] = useState('');
  const [hasDriver, setHasDriver] = useState(true);
  const [loaderNameInput, setLoaderNameInput] = useState('');
  const [hasLoader, setHasLoader] = useState(true);

  // Trips & Trip Adjusters
  const [tripsCount, setTripsCount] = useState<number>(1);
  const [rentPerTripInput, setRentPerTripInput] = useState('1200');
  const [hasRent, setHasRent] = useState(true);
  const [bataPerTripInput, setBataPerTripInput] = useState('100');
  const [hasBata, setHasBata] = useState(true);
  const [wagePerTripInput, setWagePerTripInput] = useState('150');
  const [hasWage, setHasWage] = useState(true);

  // Commission & Header Extras
  const [commissionName, setCommissionName] = useState('');
  const [commissionPlace, setCommissionPlace] = useState('');
  const [isMember, setIsMember] = useState(false);
  const [priceCategory, setPriceCategory] = useState('Retail');
  const [refNoInput, setRefNoInput] = useState('');
  const [salesman, setSalesman] = useState('rameesh');

  // Materials / Product Grid (Row 2)
  const [purchaseItems, setPurchaseItems] = useState<PurchaseBillItem[]>([
    {
      id: 'item-1',
      productId: INITIAL_MATERIALS[0].id,
      productName: INITIAL_MATERIALS[0].name,
      unit: INITIAL_MATERIALS[0].defaultUnit,
      qtyPerTrip: 92,
      quantity: 92,
      lastRate: INITIAL_MATERIALS[0].lastRate,
      rate: INITIAL_MATERIALS[0].rate,
      amount: 92 * INITIAL_MATERIALS[0].rate,
      isNonCommercial: false,
    },
  ]);

  // Additives & Deductives (Row 3)
  const [additivesIncome, setAdditivesIncome] = useState('0');
  const [deductivesExpense, setDeductivesExpense] = useState('0');

  // Payments & Deductions
  const [freightInput, setFreightInput] = useState('1200');
  const [roundInput, setRoundInput] = useState('0');
  const [paidCashInput, setPaidCashInput] = useState('');
  const [paidBankInput, setPaidBankInput] = useState('');
  const [selectedBank, setSelectedBank] = useState('KGB');
  const [donationInput, setDonationInput] = useState('');
  const [paperSize, setPaperSize] = useState('Thermal 3" (80mm)');
  const [remark1Input, setRemark1Input] = useState('');
  const [remark2Input, setRemark2Input] = useState('');

  // Modals
  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const [vehModalOwnership, setVehModalOwnership] = useState<'Our' | 'Other'>('Other');
  const [vehModalSupplier, setVehModalSupplier] = useState('');
  const [vehModalNumber, setVehModalNumber] = useState('');
  const [vehModalDriver, setVehModalDriver] = useState('');
  const [vehModalLoader, setVehModalLoader] = useState('');
  const [vehModalBataPct, setVehModalBataPct] = useState('10');
  const [vehModalCft, setVehModalCft] = useState('92');
  const [vehModalAutoClose, setVehModalAutoClose] = useState(true);

  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
  const [supModalName, setSupModalName] = useState('');
  const [supModalCareOf, setSupModalCareOf] = useState('');
  const [supModalState, setSupModalState] = useState('KERALA');
  const [supModalGst, setSupModalGst] = useState('');
  const [supModalMobile, setSupModalMobile] = useState('');
  const [supModalAddress, setSupModalAddress] = useState('');
  const [supModalCrLimit, setSupModalCrLimit] = useState('200000');
  const [supModalDrLimit, setSupModalDrLimit] = useState('0');
  const [supModalAutoClose, setSupModalAutoClose] = useState(true);

  // Single Freight Modal (Screenshot 2 Match)
  const [showAddFreightModal, setShowAddFreightModal] = useState(false);
  const [freightModalPlace, setFreightModalPlace] = useState('Kondotty Quarry');
  const [freightModalCategory, setFreightModalCategory] = useState('Retail');
  const [freightModalParty, setFreightModalParty] = useState('ASLAM BOULDER');
  const [freightModalVehicle, setFreightModalVehicle] = useState('KL 11 AC 766');
  const [freightModalMinQty, setFreightModalMinQty] = useState('92 CFT');
  const [freightModalRent, setFreightModalRent] = useState('1200');
  const [freightModalBata, setFreightModalBata] = useState('100');
  const [freightModalHasBata, setFreightModalHasBata] = useState(true);
  const [freightModalWage, setFreightModalWage] = useState('150');
  const [freightModalHasWage, setFreightModalHasWage] = useState(true);
  const [freightModalAutoClose, setFreightModalAutoClose] = useState(true);

  // Add Multiple Freights to Places Modal (Screenshot 3 Match)
  const [showAddMultipleFreightModal, setShowAddMultipleFreightModal] = useState(false);
  const [bulkFreightCategory, setBulkFreightCategory] = useState('100 cft');
  const [bulkFreightMinQty, setBulkFreightMinQty] = useState('1');
  const [bulkFreightPlaceLimit, setBulkFreightPlaceLimit] = useState('All Places');
  const [bulkFreightAction, setBulkFreightAction] = useState<'Add' | 'Edit'>('Add');
  const [bulkFreightDataLoaded, setBulkFreightDataLoaded] = useState(false);

  // Freights Table Visibility Toggle (Screenshot 1 "Show Freight" button)
  const [showFreightRecords, setShowFreightRecords] = useState(true);

  // Invoice Batches State (Screenshot 4 Match)
  const [invoiceBatches, setInvoiceBatches] = useState<PurchaseInvoiceBatch[]>(
    INITIAL_PURCHASE_INVOICE_BATCHES
  );
  const [showAddInvoiceBatchModal, setShowAddInvoiceBatchModal] = useState(false);
  const [invoiceBatchModalDate, setInvoiceBatchModalDate] = useState('12-09-2026');
  const [invoiceBatchModalFirm, setInvoiceBatchModalFirm] = useState('BETA GRANITES');
  const [invoiceBatchModalName, setInvoiceBatchModalName] = useState('Purchase Regular Intake');
  const [invoiceBatchModalTax, setInvoiceBatchModalTax] = useState<'Yes' | 'No'>('Yes');
  const [invoiceBatchModalGstType, setInvoiceBatchModalGstType] = useState('—');
  const [invoiceBatchModalStateType, setInvoiceBatchModalStateType] = useState('—');
  const [invoiceBatchModalStartNo, setInvoiceBatchModalStartNo] = useState('1');
  const [invoiceBatchModalPrefix, setInvoiceBatchModalPrefix] = useState('PB-');
  const [invoiceBatchModalSuffix, setInvoiceBatchModalSuffix] = useState('');

  // Print Preview Modal
  const [printBillData, setPrintBillData] = useState<PurchaseBillRecord | null>(null);

  // ==========================================
  // LIST TAB STATE (Screenshots 1 & 2 Match)
  // ==========================================
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showOnlyToday, setShowOnlyToday] = useState(false);
  const [copyDuplicate, setCopyDuplicate] = useState(false);
  const [copyTriplicate, setCopyTriplicate] = useState(false);
  const [copyOriginal, setCopyOriginal] = useState(true);
  const [copyGatePass, setCopyGatePass] = useState(false);
  const [listPaperSize, setListPaperSize] = useState('Thermal 3" (80mm)');
  const [listPerPage, setListPerPage] = useState<number>(10);
  const [listCurrentPage, setListCurrentPage] = useState<number>(1);

  // ==========================================
  // CONFIGS TAB STATE (Screenshots 3 & 4 Match)
  // ==========================================
  const [configSubTab, setConfigSubTab] = useState<
    'Prices' | 'Freights' | 'Invoice' | 'Places' | 'Commissions' | 'Ledgers'
  >('Prices');
  const [priceTertiaryTab, setPriceTertiaryTab] = useState<'Prices' | 'Price Category'>('Prices');
  const [commissionTertiaryTab, setCommissionTertiaryTab] = useState<'Credited' | 'Basic Details'>('Credited');

  // Config Datasets
  const [priceDetails, setPriceDetails] = useState<PurchasePriceRule[]>(INITIAL_PURCHASE_PRICES);
  const [priceCategories, setPriceCategories] = useState<PriceCategoryRecord[]>(INITIAL_PRICE_CATEGORIES);
  const [freightConfigs, setFreightConfigs] = useState<PurchaseFreightRule[]>(INITIAL_PURCHASE_FREIGHTS);
  const [placesList, setPlacesList] = useState<QuarryPlaceRecord[]>(INITIAL_PLACES);
  const [commissionsList, setCommissionsList] = useState<CommissionAgentRecord[]>(INITIAL_COMMISSIONS);
  const [commissionCreditedList, setCommissionCreditedList] = useState<CommissionCreditedRecord[]>([]);
  const [ledgersList, setLedgersList] = useState<LedgerRecord[]>(INITIAL_LEDGERS);
  const [ledgerHeadsList, setLedgerHeadsList] = useState<LedgerHeadRecord[]>(INITIAL_LEDGER_HEADS);
  const [ledgerPage, setLedgerPage] = useState<number>(1);
  const [ledgerHeadPage, setLedgerHeadPage] = useState<number>(1);

  // Config Filter States
  const [priceSearchQuery, setPriceSearchQuery] = useState('');
  const [priceCategoryFilter, setPriceCategoryFilter] = useState('ALL');
  const [pricePartyFilter, setPricePartyFilter] = useState('ALL');

  const [freightSearchQuery, setFreightSearchQuery] = useState('');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('PB-');
  const [invoiceStartNo, setInvoiceStartNo] = useState('1001');

  const [placeSearchQuery, setPlaceSearchQuery] = useState('');
  const [commissionSearchQuery, setCommissionSearchQuery] = useState('');
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState('');
  const [ledgerHeadSearchQuery, setLedgerHeadSearchQuery] = useState('');

  // Config Modals
  const [showAddPriceModal, setShowAddPriceModal] = useState(false);
  const [priceModalParty, setPriceModalParty] = useState('ASLAM BOULDER');
  const [priceModalCategory, setPriceModalCategory] = useState('Retail');
  const [priceModalProduct, setPriceModalProduct] = useState('Boulder');
  const [priceModalMinQty, setPriceModalMinQty] = useState('1CFT');
  const [priceModalRate1, setPriceModalRate1] = useState('35');
  const [priceModalRate2, setPriceModalRate2] = useState('35');
  const [priceModalRelation, setPriceModalRelation] = useState('1 CFT = 1 CFT');

  const [showAddPriceCategoryModal, setShowAddPriceCategoryModal] = useState(false);
  const [priceCatModalName, setPriceCatModalName] = useState('');
  const [priceCatModalTag, setPriceCatModalTag] = useState<'lightsalmon' | 'khaki'>('lightsalmon');

  const [showAddPlaceModal, setShowAddPlaceModal] = useState(false);
  const [placeModalName, setPlaceModalName] = useState('');
  const [placeModalDistrict, setPlaceModalDistrict] = useState('Malappuram');
  const [placeModalDistance, setPlaceModalDistance] = useState('10');
  const [placeModalSupervisor, setPlaceModalSupervisor] = useState('');
  const [placeModalRoyalty, setPlaceModalRoyalty] = useState('3.5');

  const [showAddCommissionModal, setShowAddCommissionModal] = useState(false);
  const [commModalName, setCommModalName] = useState('');
  const [commModalType, setCommModalType] = useState<'Loader Gang' | 'Mining Broker' | 'Transport Agent' | 'Member'>('Loader Gang');
  const [commModalPhone, setCommModalPhone] = useState('');
  const [commModalRateCft, setCommModalRateCft] = useState('1.5');
  const [commModalRateTrip, setCommModalRateTrip] = useState('150');

  const [showAddLedgerModal, setShowAddLedgerModal] = useState(false);
  const [ledgerModalName, setLedgerModalName] = useState('');
  const [ledgerModalHead, setLedgerModalHead] = useState('Raw Material Purchases');
  const [ledgerModalCode, setLedgerModalCode] = useState('RAW-');
  const [ledgerModalPhone, setLedgerModalPhone] = useState('');
  const [ledgerModalBalance, setLedgerModalBalance] = useState('0');

  const [showAddLedgerHeadModal, setShowAddLedgerHeadModal] = useState(false);
  const [headModalName, setHeadModalName] = useState('');
  const [headModalType, setHeadModalType] = useState<'DIRECT_EXPENSE' | 'RAW_MATERIAL' | 'LIABILITY' | 'EQUITY'>('DIRECT_EXPENSE');

  // Recalculate Qty and Rent when tripsCount changes
  const handleTripsChange = (count: number) => {
    const validCount = Math.max(1, count);
    setTripsCount(validCount);
    // Update items total qty = trips * qtyPerTrip
    setPurchaseItems((prev) =>
      prev.map((item) => {
        const totalQty = validCount * item.qtyPerTrip;
        return {
          ...item,
          quantity: totalQty,
          amount: item.isNonCommercial ? 0 : totalQty * item.rate,
        };
      })
    );
    // Auto-update freight if hasRent is active
    if (hasRent) {
      const baseRent = parseFloat(rentPerTripInput) || 0;
      setFreightInput(String(baseRent * validCount));
    }
  };

  // Auto-fill when a vehicle is selected
  const handleVehicleSelect = (vId: string) => {
    setSelectedVehicleId(vId);
    const found = vehicles.find((v) => v.id === vId);
    if (found) {
      setDriverNameInput(found.driver);
      setLoaderNameInput(found.loader);
      if (found.supplierId) {
        setSelectedSupplierId(found.supplierId);
      }
      // Update first item Qty per trip based on vehicle CFT
      setPurchaseItems((prev) =>
        prev.map((it, idx) => {
          if (idx === 0) {
            const newPerTrip = found.cft;
            const newTotalQty = newPerTrip * tripsCount;
            return {
              ...it,
              qtyPerTrip: newPerTrip,
              quantity: newTotalQty,
              amount: it.isNonCommercial ? 0 : newTotalQty * it.rate,
            };
          }
          return it;
        })
      );
      toast(`Loaded vehicle ${found.number} with default ${found.cft} CFT`, 'info');
    }
  };

  // Calculations
  const itemsSubtotal = useMemo(() => {
    return purchaseItems.reduce((sum, it) => sum + (it.isNonCommercial ? 0 : it.amount), 0);
  }, [purchaseItems]);

  const additivesVal = parseFloat(additivesIncome) || 0;
  const deductivesVal = parseFloat(deductivesExpense) || 0;
  const freightVal = parseFloat(freightInput) || 0;
  const roundVal = parseFloat(roundInput) || 0;

  const netAmount = useMemo(() => {
    return Math.max(0, itemsSubtotal + freightVal + additivesVal - deductivesVal + roundVal);
  }, [itemsSubtotal, freightVal, additivesVal, deductivesVal, roundVal]);

  const paidCashVal = parseFloat(paidCashInput) || 0;
  const paidBankVal = parseFloat(paidBankInput) || 0;
  const totalPaid = paidCashVal + paidBankVal;
  const balanceAmount = useMemo(() => Math.max(0, netAmount - totalPaid), [netAmount, totalPaid]);

  const currentSupplier = useMemo(() => {
    return suppliers.find((s) => s.id === selectedSupplierId);
  }, [suppliers, selectedSupplierId]);

  const currentSupplierBalance = useMemo(() => {
    const base = currentSupplier ? currentSupplier.balance : 0;
    return base + balanceAmount;
  }, [currentSupplier, balanceAmount]);

  // Keyboard Shortcuts (Alt+V, Alt+P, Alt+L, Alt+E, Alt+C, Alt+R, Alt+S)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'v') {
          e.preventDefault();
          document.getElementById('vehSelect')?.focus();
        } else if (key === 'p') {
          e.preventDefault();
          document.getElementById('supSelect')?.focus();
        } else if (key === 'l') {
          e.preventDefault();
          document.getElementById('placeInput')?.focus();
        } else if (key === 'e' || key === 'i') {
          e.preventDefault();
          document.getElementById('itemSelect-0')?.focus();
        } else if (key === 'c') {
          e.preventDefault();
          document.getElementById('paidCashInput')?.focus();
        } else if (key === 'r') {
          e.preventDefault();
          // Auto round off to nearest rupee
          const raw = itemsSubtotal + freightVal + additivesVal - deductivesVal;
          const rounded = Math.round(raw);
          const diff = rounded - raw;
          setRoundInput(diff.toFixed(2));
          toast(`Auto-rounded off by ₹${diff.toFixed(2)}`, 'info');
        } else if (key === 's') {
          e.preventDefault();
          handleSavePurchaseBill();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    itemsSubtotal,
    freightVal,
    additivesVal,
    deductivesVal,
    netAmount,
    totalPaid,
    selectedVehicleId,
    selectedSupplierId,
    purchaseItems,
  ]);

  // Reset Purchase Bill
  const handleResetBill = () => {
    setSelectedVehicleId('');
    setSelectedSupplierId('');
    setPlaceInput('Kondotty Quarry');
    setDriverNameInput('');
    setLoaderNameInput('');
    setTripsCount(1);
    setCommissionName('');
    setCommissionPlace('');
    setAdditivesIncome('0');
    setDeductivesExpense('0');
    setFreightInput('1200');
    setRoundInput('0');
    setPaidCashInput('');
    setPaidBankInput('');
    setDonationInput('');
    setRemark1Input('');
    setRemark2Input('');
    setPurchaseItems([
      {
        id: 'item-1',
        productId: INITIAL_MATERIALS[0].id,
        productName: INITIAL_MATERIALS[0].name,
        unit: INITIAL_MATERIALS[0].defaultUnit,
        qtyPerTrip: 92,
        quantity: 92,
        lastRate: INITIAL_MATERIALS[0].lastRate,
        rate: INITIAL_MATERIALS[0].rate,
        amount: 92 * INITIAL_MATERIALS[0].rate,
        isNonCommercial: false,
      },
    ]);
    toast('Purchase terminal cleared for new intake', 'info');
  };

  // Save Purchase Bill
  const handleSavePurchaseBill = () => {
    if (!selectedVehicleId) {
      toast('Please select or add a Vehicle (Alt+V)', 'error');
      document.getElementById('vehSelect')?.focus();
      return;
    }
    if (!selectedSupplierId) {
      toast('Please select or add a Supplier (Alt+P)', 'error');
      document.getElementById('supSelect')?.focus();
      return;
    }

    const veh = vehicles.find((v) => v.id === selectedVehicleId);
    const sup = suppliers.find((s) => s.id === selectedSupplierId);

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const sec = String(now.getSeconds()).padStart(2, '0');
    const timeStr = `${dd}-${mm}-${yyyy} ${hh}:${min}:${sec}`;

    const newBill: PurchaseBillRecord = {
      id: `pb-${currentBillNum}`,
      billNo: `PB-${currentBillNum}`,
      timestamp: timeStr,
      companyName: 'BETA GRANITES',
      vehicleId: selectedVehicleId,
      vehicleNumber: veh?.number || 'KL 11 AC 766',
      supplierId: selectedSupplierId,
      supplierName: sup?.name || 'Western Ghats Blasting & Mining Co',
      place: placeInput,
      driverName: driverNameInput || veh?.driver || 'Driver',
      hasDriver,
      loaderName: loaderNameInput || veh?.loader || 'Loader',
      hasLoader,
      trips: tripsCount,
      rentPerTrip: parseFloat(rentPerTripInput) || 0,
      hasRent,
      bataPerTrip: parseFloat(bataPerTripInput) || 0,
      hasBata,
      wagePerTrip: parseFloat(wagePerTripInput) || 0,
      hasWage,
      commissionName,
      commissionPlace,
      isMember,
      priceCategory,
      refNo: refNoInput || undefined,
      salesman,
      items: purchaseItems,
      additivesIncome: additivesVal,
      deductivesExpense: deductivesVal,
      freightAmount: freightVal,
      roundAmount: roundVal,
      netAmount,
      paidCash: paidCashVal,
      paidBank: paidBankVal,
      bankName: selectedBank,
      balanceAmount,
      partyTotalBalance: currentSupplierBalance,
      donationAmount: parseFloat(donationInput) || 0,
      paperSize,
      remark1: remark1Input || undefined,
      remark2: remark2Input || undefined,
      status: 'ACTIVE',
    };

    setPurchaseBills((prev) => [newBill, ...prev]);
    setCurrentBillNum((prev) => prev + 1);

    toast(`Purchase Bill #${newBill.billNo} saved successfully!`, 'success');
    setPrintBillData(newBill);
    handleResetBill();
  };

  // Quick Add Vehicle Handler (Screenshot 2 Match)
  const handleSaveQuickVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehModalNumber.trim()) {
      toast('Vehicle number is required', 'error');
      return;
    }

    const newVeh: PurchaseVehicleOption = {
      id: `v-${Date.now()}`,
      number: vehModalNumber.trim().toUpperCase(),
      supplierId: vehModalSupplier || undefined,
      driver: vehModalDriver || 'Driver',
      loader: vehModalLoader || 'Site Loader',
      bataPercentage: parseFloat(vehModalBataPct) || 10,
      cft: parseFloat(vehModalCft) || 92,
      ownership: vehModalOwnership,
    };

    setVehicles((prev) => [newVeh, ...prev]);
    setSelectedVehicleId(newVeh.id);
    setDriverNameInput(newVeh.driver);
    setLoaderNameInput(newVeh.loader);
    if (newVeh.supplierId) setSelectedSupplierId(newVeh.supplierId);

    toast(`Vehicle ${newVeh.number} registered & selected`, 'success');

    if (vehModalAutoClose) {
      setShowAddVehicleModal(false);
      setVehModalNumber('');
    }
  };

  // Quick Add Supplier Handler (Screenshot 3 Match)
  const handleSaveQuickSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supModalName.trim()) {
      toast('Supplier name is required', 'error');
      return;
    }

    const newSup: PurchaseSupplierOption = {
      id: `sup-${Date.now()}`,
      name: supModalName.trim(),
      careOf: supModalCareOf.trim() || undefined,
      state: supModalState,
      gstNumber: supModalGst.trim() || undefined,
      mobile: supModalMobile.trim() || '+91 98470 00000',
      address: supModalAddress.trim() || 'Local Site',
      crLimit: parseFloat(supModalCrLimit) || 200000,
      drLimit: parseFloat(supModalDrLimit) || 0,
      priceCategory: 'Retail',
      balance: 0,
    };

    setSuppliers((prev) => [newSup, ...prev]);
    setSelectedSupplierId(newSup.id);
    toast(`Supplier ${newSup.name} added and selected`, 'success');

    if (supModalAutoClose) {
      setShowAddSupplierModal(false);
      setSupModalName('');
    }
  };

  // ==========================================
  // LIST TAB COMPUTATIONS & BATCH HANDLERS
  // ==========================================
  const filteredBills = useMemo(() => {
    return purchaseBills.filter((b) => {
      // 1-Click "Show Today's Bills" filter
      if (showOnlyToday) {
        const todayStr = currentClock.split(' ')[0] || '12-09-2026';
        if (!b.timestamp.startsWith(todayStr)) {
          return false;
        }
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        b.billNo.toLowerCase().includes(q) ||
        b.vehicleNumber.toLowerCase().includes(q) ||
        b.supplierName.toLowerCase().includes(q) ||
        b.driverName.toLowerCase().includes(q) ||
        b.place.toLowerCase().includes(q) ||
        b.items.some((it) => it.productName.toLowerCase().includes(q))
      );
    });
  }, [purchaseBills, searchQuery, showOnlyToday, currentClock]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredBills.length / listPerPage));
  }, [filteredBills.length, listPerPage]);

  const paginatedBills = useMemo(() => {
    const start = (listCurrentPage - 1) * listPerPage;
    return filteredBills.slice(start, start + listPerPage);
  }, [filteredBills, listCurrentPage, listPerPage]);

  const handleSelectAllBills = (checked: boolean) => {
    if (checked) {
      setSelectedBillIds(paginatedBills.map((b) => b.id));
    } else {
      setSelectedBillIds([]);
    }
  };

  const handleBulkStatus = (newStatus: PurchaseBillStatus) => {
    if (selectedBillIds.length === 0) {
      toast('Select at least one purchase bill first', 'error');
      return;
    }
    setPurchaseBills((prev) =>
      prev.map((b) => (selectedBillIds.includes(b.id) ? { ...b, status: newStatus } : b))
    );
    toast(`Updated ${selectedBillIds.length} bills to ${newStatus}`, 'success');
    setShowStatusMenu(false);
  };

  const handleBulkDelete = () => {
    if (selectedBillIds.length === 0) {
      toast('Select at least one purchase bill first', 'error');
      return;
    }
    const count = selectedBillIds.length;
    setPurchaseBills((prev) => prev.filter((b) => !selectedBillIds.includes(b.id)));
    setSelectedBillIds([]);
    setShowActionMenu(false);
    toast(`Deleted ${count} purchase bill(s)`, 'info');
  };

  const handleToReal = () => {
    if (selectedBillIds.length === 0) {
      toast('Select bills to convert to Real Tax Registration', 'error');
      return;
    }
    toast(`Converted ${selectedBillIds.length} purchase bills to Real / Official Ledger`, 'success');
    setShowActionMenu(false);
  };

  const handleExportPDF = () => {
    toast(`Exporting ${filteredBills.length} purchase bills as PDF document`, 'info');
    window.print();
  };

  const handleExportExcel = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [
        'Bill No,Date,Vehicle,Supplier,Place,Material,Trips,Net Amount,Paid,Balance,Status',
        ...filteredBills.map(
          (b) =>
            `${b.billNo},${b.timestamp},${b.vehicleNumber},"${b.supplierName}","${b.place}","${b.items.map((i) => i.productName).join(';')}",${b.trips},${b.netAmount},${b.paidCash + b.paidBank},${b.balanceAmount},${b.status}`
        ),
      ].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Purchase_Bills_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Excel CSV download complete', 'success');
  };

  // ==========================================
  // CONFIGS TAB FILTER COMPUTATIONS
  // ==========================================
  const filteredPrices = useMemo(() => {
    return priceDetails.filter((p) => {
      if (priceCategoryFilter !== 'ALL' && p.category !== priceCategoryFilter) return false;
      if (pricePartyFilter !== 'ALL' && p.party !== pricePartyFilter) return false;
      if (!priceSearchQuery.trim()) return true;
      const q = priceSearchQuery.toLowerCase().trim();
      return (
        p.party.toLowerCase().includes(q) ||
        p.product.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [priceDetails, priceSearchQuery, priceCategoryFilter, pricePartyFilter]);

  const filteredFreights = useMemo(() => {
    if (!freightSearchQuery.trim()) return freightConfigs;
    const q = freightSearchQuery.toLowerCase().trim();
    return freightConfigs.filter(
      (f) =>
        f.place.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.party.toLowerCase().includes(q) ||
        f.vehicle.toLowerCase().includes(q)
    );
  }, [freightConfigs, freightSearchQuery]);

  const filteredPlaces = useMemo(() => {
    if (!placeSearchQuery.trim()) return placesList;
    const q = placeSearchQuery.toLowerCase().trim();
    return placesList.filter(
      (pl) =>
        pl.name.toLowerCase().includes(q) ||
        pl.district.toLowerCase().includes(q) ||
        pl.supervisor.toLowerCase().includes(q)
    );
  }, [placesList, placeSearchQuery]);

  const filteredCommissions = useMemo(() => {
    if (!commissionSearchQuery.trim()) return commissionsList;
    const q = commissionSearchQuery.toLowerCase().trim();
    return commissionsList.filter(
      (c) =>
        c.agentName.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.type.toLowerCase().includes(q)
    );
  }, [commissionsList, commissionSearchQuery]);

  const filteredLedgers = useMemo(() => {
    if (!ledgerSearchQuery.trim()) return ledgersList;
    const q = ledgerSearchQuery.toLowerCase().trim();
    return ledgersList.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.headName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [ledgersList, ledgerSearchQuery]);

  const filteredLedgerHeads = useMemo(() => {
    if (!ledgerHeadSearchQuery.trim()) return ledgerHeadsList;
    const q = ledgerHeadSearchQuery.toLowerCase().trim();
    return ledgerHeadsList.filter((lh) => lh.name.toLowerCase().includes(q));
  }, [ledgerHeadsList, ledgerHeadSearchQuery]);

  const pagedLedgers = useMemo(() => {
    const start = (ledgerPage - 1) * 10;
    return filteredLedgers.slice(start, start + 10);
  }, [filteredLedgers, ledgerPage]);

  const pagedLedgerHeads = useMemo(() => {
    const start = (ledgerHeadPage - 1) * 10;
    return filteredLedgerHeads.slice(start, start + 10);
  }, [filteredLedgerHeads, ledgerHeadPage]);

  const filteredInvoiceBatches = useMemo(() => {
    if (!invoiceSearchQuery.trim()) return invoiceBatches;
    const q = invoiceSearchQuery.toLowerCase().trim();
    return invoiceBatches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.firmGst.toLowerCase().includes(q) ||
        b.date.includes(q)
    );
  }, [invoiceBatches, invoiceSearchQuery]);

  // CRUD Handlers for Configs
  const handleSaveNewSingleFreight = (e: React.FormEvent) => {
    e.preventDefault();
    const r = parseFloat(freightModalRent) || 0;
    const b = freightModalHasBata ? parseFloat(freightModalBata) || 0 : 0;
    const w = freightModalHasWage ? parseFloat(freightModalWage) || 0 : 0;
    const newFr: PurchaseFreightRule = {
      id: `fr-${Date.now()}`,
      place: freightModalPlace,
      category: freightModalCategory,
      party: freightModalParty,
      vehicle: freightModalVehicle,
      minQty: freightModalMinQty || '92 CFT',
      rent: r,
      bata: b,
      wage: w,
    };
    setFreightConfigs((prev) => [...prev, newFr]);
    if (freightModalAutoClose) {
      setShowAddFreightModal(false);
    }
    toast(`Added freight rule for ${newFr.place}`, 'success');
  };

  const handleSaveBulkFreight = () => {
    const placesToApply =
      bulkFreightPlaceLimit === 'All Places' ? placesList : placesList.slice(0, 3);
    const generated: PurchaseFreightRule[] = placesToApply.map((p, idx) => ({
      id: `fr-bulk-${Date.now()}-${idx}`,
      place: p.name,
      category: bulkFreightCategory,
      party: 'All Suppliers',
      vehicle: 'Fleet Standard',
      minQty: `${bulkFreightMinQty} CFT`,
      rent: Math.round(p.distanceKm * 150),
      bata: 100,
      wage: 150,
    }));
    setFreightConfigs((prev) => [...prev, ...generated]);
    setShowAddMultipleFreightModal(false);
    setBulkFreightDataLoaded(false);
    toast(`Assigned bulk freight rates to ${generated.length} places`, 'success');
  };

  const handleSaveNewInvoiceBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const newBatch: PurchaseInvoiceBatch = {
      id: `pib-${Date.now()}`,
      index: invoiceBatches.length + 1,
      date: invoiceBatchModalDate || '12-09-2026',
      firmGst: invoiceBatchModalFirm,
      name: invoiceBatchModalName,
      tax: invoiceBatchModalTax,
      gstType: invoiceBatchModalGstType,
      stateType: invoiceBatchModalStateType,
      startNo: parseInt(invoiceBatchModalStartNo) || 1,
      prefix: invoiceBatchModalPrefix || '—',
      suffix: invoiceBatchModalSuffix || '—',
    };
    setInvoiceBatches((prev) => [...prev, newBatch]);
    setShowAddInvoiceBatchModal(false);
    toast(`Added invoice batch "${newBatch.name}"`, 'success');
  };

  const handleDeleteInvoiceBatch = (id: string) => {
    setInvoiceBatches((prev) => prev.filter((ib) => ib.id !== id));
    toast('Invoice batch removed', 'info');
  };

  const handleDeletePriceRule = (id: string) => {
    setPriceDetails((prev) => prev.filter((p) => p.id !== id));
    toast('Price rule removed', 'info');
  };

  const handleSaveNewPriceRule = (e: React.FormEvent) => {
    e.preventDefault();
    const r1 = parseFloat(priceModalRate1) || 0;
    const r2 = parseFloat(priceModalRate2) || r1;
    const newRule: PurchasePriceRule = {
      id: `pr-${Date.now()}`,
      code: `${priceDetails.length + 1}#${Math.floor(100 + Math.random() * 900)}`,
      party: priceModalParty,
      category: priceModalCategory,
      product: priceModalProduct,
      minQty: priceModalMinQty || '1CFT',
      rate1: r1,
      rate2: r2,
      hsnCode: '-',
      tax: '-',
      relation: priceModalRelation || '1 CFT = 1 CFT',
      rMinQty: priceModalMinQty || '1CFT',
      rRate1: `${r1}/CFT`,
      rRate2: `${r2}/CFT`,
    };
    setPriceDetails((prev) => [...prev, newRule]);
    setShowAddPriceModal(false);
    toast(`Price rule added for ${newRule.party}`, 'success');
  };

  const handleDeletePriceCategory = (id: string) => {
    setPriceCategories((prev) => prev.filter((c) => c.id !== id));
    toast('Price category removed', 'info');
  };

  const handleSaveNewPriceCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceCatModalName.trim()) {
      toast('Enter category name', 'error');
      return;
    }
    const isSalmon = priceCatModalTag === 'lightsalmon';
    const newCat: PriceCategoryRecord = {
      id: `pc-${Date.now()}`,
      index: priceCategories.length + 1,
      name: priceCatModalName.trim(),
      tagColor: priceCatModalTag,
      badgeBg: isSalmon ? '#FFA07A' : '#F0E68C',
      badgeText: isSalmon ? '#2d1406' : '#2e2704',
    };
    setPriceCategories((prev) => [...prev, newCat]);
    setShowAddPriceCategoryModal(false);
    setPriceCatModalName('');
    toast(`Added Price Category "${newCat.name}"`, 'success');
  };

  const handleAdjustFreightRent = (id: string, delta: number) => {
    setFreightConfigs((prev) =>
      prev.map((f) => (f.id === id ? { ...f, rent: Math.max(0, f.rent + delta) } : f))
    );
    toast(`Freight rent adjusted by ₹${delta > 0 ? `+${delta}` : delta}`, 'info');
  };

  const handleDeleteFreight = (id: string) => {
    setFreightConfigs((prev) => prev.filter((f) => f.id !== id));
    toast('Freight route removed', 'info');
  };

  const handleSaveNewPlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeModalName.trim()) {
      toast('Enter place name', 'error');
      return;
    }
    const newPlace: QuarryPlaceRecord = {
      id: `pl-${Date.now()}`,
      name: placeModalName.trim(),
      district: placeModalDistrict,
      distanceKm: parseFloat(placeModalDistance) || 0,
      supervisor: placeModalSupervisor || 'Pit Supervisor',
      royaltyPerCft: parseFloat(placeModalRoyalty) || 0,
      activeStatus: true,
    };
    setPlacesList((prev) => [...prev, newPlace]);
    setShowAddPlaceModal(false);
    setPlaceModalName('');
    toast(`Added supply place "${newPlace.name}"`, 'success');
  };

  const handleSaveNewCommission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commModalName.trim()) {
      toast('Enter agent or loader name', 'error');
      return;
    }
    const newComm: CommissionAgentRecord = {
      id: `com-${Date.now()}`,
      agentName: commModalName.trim(),
      type: commModalType,
      phone: commModalPhone || '—',
      ratePerCft: parseFloat(commModalRateCft) || 0,
      ratePerTrip: parseFloat(commModalRateTrip) || 0,
      activeStatus: true,
    };
    setCommissionsList((prev) => [...prev, newComm]);
    setShowAddCommissionModal(false);
    setCommModalName('');
    toast(`Added commission rule for "${newComm.agentName}"`, 'success');
  };

  const handleSaveNewLedger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerModalName.trim()) {
      toast('Enter ledger title', 'error');
      return;
    }
    const newLed: LedgerRecord = {
      id: `led-${Date.now()}`,
      name: ledgerModalName.trim(),
      headName: ledgerModalHead,
      code: ledgerModalCode || `LED-${Date.now().toString().slice(-4)}`,
      phone: ledgerModalPhone || '—',
      balance: parseFloat(ledgerModalBalance) || 0,
    };
    setLedgersList((prev) => [...prev, newLed]);
    setShowAddLedgerModal(false);
    setLedgerModalName('');
    toast(`Created ledger "${newLed.name}"`, 'success');
  };

  const handleSaveNewLedgerHead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!headModalName.trim()) {
      toast('Enter ledger head name', 'error');
      return;
    }
    const newHead: LedgerHeadRecord = {
      id: `lh-${Date.now()}`,
      name: headModalName.trim(),
      type: headModalType,
      count: 0,
    };
    setLedgerHeadsList((prev) => [...prev, newHead]);
    setShowAddLedgerHeadModal(false);
    setHeadModalName('');
    toast(`Created ledger head "${newHead.name}"`, 'success');
  };

  return (
    <div className="space-y-3 pb-12">
      {/* ========================================================= */}
      {/* 1. TOP BAR: TABS & INTERACTIVE LOCAL DATA DROPDOWN        */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('Add')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'Add'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('List')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'List'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('Configs')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'Configs'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Configs
          </button>

          {/* Interactive Local Data Dropdown (Latest Screenshot Match) */}
          <div className="relative ml-2">
            <button
              type="button"
              onClick={() => setShowLocalDataMenu((p) => !p)}
              className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100/50 dark:hover:bg-emerald-950/40 transition-colors"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Local Data</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {showLocalDataMenu && (
              <div className="absolute left-0 mt-1 w-48 bg-white dark:bg-zinc-900 border border-black/[0.1] dark:border-white/[0.1] rounded-xl shadow-xl z-50 p-2 text-xs space-y-1.5 animate-in fade-in zoom-in-95 duration-100">
                {/* Row 1: Products */}
                <div className="flex items-center justify-between py-1 px-1.5 rounded hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                  <div className="flex items-center gap-1.5 font-bold text-zinc-800 dark:text-zinc-200">
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Products</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toast('Products synced with cloud successfully', 'success');
                      }}
                      className="text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 hover:scale-110 transition-transform"
                      title="Sync Products"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toast(`Cached: ${materials.length} products available locally`, 'info');
                      }}
                      className="text-amber-500 hover:text-amber-600 hover:scale-110 transition-transform"
                      title="View Cached Products"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Row 2: Prices */}
                <div className="flex items-center justify-between py-1 px-1.5 rounded hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                  <div className="flex items-center gap-1.5 font-bold text-zinc-800 dark:text-zinc-200">
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Prices</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toast('Prices synced with cloud successfully', 'success');
                      }}
                      className="text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 hover:scale-110 transition-transform"
                      title="Sync Prices"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toast(`Cached: ${priceDetails.length} price rules available locally`, 'info');
                      }}
                      className="text-amber-500 hover:text-amber-600 hover:scale-110 transition-transform"
                      title="View Cached Prices"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Row 3: Clear All Button (Solid Red Button from Screenshot) */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLocalDataMenu(false);
                      toast('Purchase offline cache cleared and refreshed', 'info');
                    }}
                    className="w-full py-1.5 px-3 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white text-center shadow-sm transition-colors"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Badge matching top right in screenshots */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-500/20 text-xs font-bold text-amber-900 dark:text-amber-200">
            <ShoppingBag className="h-3.5 w-3.5 text-amber-600" />
            <span className="uppercase text-[10px] tracking-wider">PURCHASE BILL</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: ADD (MAIN PURCHASE TERMINAL - Screenshot 1 Match)*/}
      {/* ========================================================= */}
      {activeTab === 'Add' && (
        <div className="space-y-3">
          {/* TOP STRIP: Navigator, Live Clock, Company, Retail, Ref No, Salesman */}
          <Card className="p-2.5 px-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded-lg border border-emerald-600 dark:border-emerald-700 overflow-hidden bg-emerald-700 text-white font-bold font-mono">
                <button
                  type="button"
                  onClick={() => setCurrentBillNum((p) => Math.max(1001, p - 1))}
                  className="px-2 py-1 hover:bg-emerald-800 transition-colors"
                  title="Previous Purchase Bill"
                >
                  &lt;
                </button>
                <span className="px-3 py-1 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border-x border-emerald-600">
                  Bill No: {currentBillNum}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentBillNum((p) => p + 1)}
                  className="px-2 py-1 hover:bg-emerald-800 transition-colors"
                  title="Next Purchase Bill"
                >
                  &gt;
                </button>
              </div>

              {/* Timestamp Badge (Red and Black block in Screenshot 1) */}
              <div className="flex items-center rounded-lg overflow-hidden border border-black/[0.1] font-mono font-bold text-[11px] shadow-sm">
                <span className="bg-rose-600 text-white px-2.5 py-1">
                  {currentClock.split(' ')[0] || '12-09-2026'}
                </span>
                <span className="bg-zinc-950 text-white px-2.5 py-1 flex items-center gap-1">
                  <Clock className="h-3 w-3 text-rose-400" />
                  {currentClock.split(' ').slice(1).join(' ') || '19 01 21'}
                </span>
              </div>

              <div className="px-3 py-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/60 font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider text-[11px]">
                BETA GRANITES
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={priceCategory}
                onChange={(e) => setPriceCategory(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-bold"
              >
                <option value="Retail">Retail</option>
                <option value="Wholesale">Wholesale</option>
              </select>

              <Input
                value={refNoInput}
                onChange={(e) => setRefNoInput(e.target.value)}
                placeholder="Ref No:"
                className="h-8 w-24 text-xs font-mono"
              />

              <select
                value={salesman}
                onChange={(e) => setSalesman(e.target.value)}
                className="h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
              >
                <option value="rameesh">rameesh</option>
                <option value="manager">site manager</option>
                <option value="scale1">weighbridge clerk</option>
              </select>
            </div>
          </Card>

          {/* ROW 1: VEHICLE, SUPPLIER, PLACE, DRIVER, LOADER, TRIPS, RENT, BATA, WAGE, COMMISSION */}
          <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 items-start">
              {/* Left Group: Vehicles, Suppliers, Places, Driver, Loader (xl:col-span-9) */}
              <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
                {/* 1. VEHICLE (ALT+V) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight flex items-center gap-1">
                      <span>VEHICLE</span>
                      <kbd className="px-1 py-0.2 bg-zinc-100 dark:bg-zinc-800 rounded text-[9px] font-mono border border-black/10">
                        Alt+V
                      </kbd>
                    </label>
                  </div>
                  <div className="flex items-center gap-1">
                    <select
                      id="vehSelect"
                      value={selectedVehicleId}
                      onChange={(e) => handleVehicleSelect(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-mono font-bold"
                    >
                      <option value="">Select Vehicle</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.number} ({v.cft} CFT)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowAddVehicleModal(true)}
                      className="h-8 w-8 rounded-lg bg-[#FF5A36] hover:bg-[#FF4522] text-white flex items-center justify-center shrink-0 transition-colors shadow-xs"
                      title="Quick Add Vehicle"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 2. SUPPLIER (ALT+P) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight flex items-center gap-1">
                      <span>SUPPLIER</span>
                      <kbd className="px-1 py-0.2 bg-zinc-100 dark:bg-zinc-800 rounded text-[9px] font-mono border border-black/10">
                        Alt+P
                      </kbd>
                    </label>
                  </div>
                  <div className="flex items-center gap-1">
                    <select
                      id="supSelect"
                      value={selectedSupplierId}
                      onChange={(e) => setSelectedSupplierId(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold truncate"
                    >
                      <option value="">Select Supplier</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowAddSupplierModal(true)}
                      className="h-8 w-8 rounded-lg bg-[#FF5A36] hover:bg-[#FF4522] text-white flex items-center justify-center shrink-0 transition-colors shadow-xs"
                      title="Quick Add Supplier"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 3. PLACE (ALT+L) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight flex items-center gap-1">
                      <span>PLACE</span>
                      <kbd className="px-1 py-0.2 bg-zinc-100 dark:bg-zinc-800 rounded text-[9px] font-mono border border-black/10">
                        Alt+L
                      </kbd>
                    </label>
                  </div>
                  <div className="flex items-center gap-1">
                    <Input
                      id="placeInput"
                      value={placeInput}
                      onChange={(e) => setPlaceInput(e.target.value)}
                      placeholder="Select Place"
                      className="h-8 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAddFreightModal(true)}
                      className="h-8 w-8 rounded-lg bg-[#FF5A36] hover:bg-[#FF4522] text-white flex items-center justify-center shrink-0 transition-colors shadow-xs"
                      title="Add Route Place / Freight"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 4. DRIVER + Checkbox */}
                <div>
                  <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight block mb-0.5">
                    DRIVER
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      value={driverNameInput}
                      onChange={(e) => setDriverNameInput(e.target.value)}
                      placeholder="Select Driver"
                      className="h-8 text-xs font-medium"
                    />
                    <input
                      type="checkbox"
                      checked={hasDriver}
                      onChange={(e) => setHasDriver(e.target.checked)}
                      className="h-4 w-4 rounded text-blue-600 border-zinc-300 cursor-pointer"
                      title="Include Driver"
                    />
                  </div>
                </div>

                {/* 5. LOADER + Checkbox (Purchase Specific) */}
                <div>
                  <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight block mb-0.5">
                    LOADER
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      value={loaderNameInput}
                      onChange={(e) => setLoaderNameInput(e.target.value)}
                      placeholder="Select Loader"
                      className="h-8 text-xs font-medium"
                    />
                    <input
                      type="checkbox"
                      checked={hasLoader}
                      onChange={(e) => setHasLoader(e.target.checked)}
                      className="h-4 w-4 rounded text-blue-600 border-zinc-300 cursor-pointer"
                      title="Include Loader"
                    />
                  </div>
                </div>

                {/* TRIPS (Trips Counter with Rent, Bata, Wage per trip) */}
                <div className="sm:col-span-2 md:col-span-3 lg:col-span-2">
                  <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight block mb-0.5">
                    TRIPS & RATES/TRIP
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min={1}
                      value={tripsCount}
                      onChange={(e) => handleTripsChange(parseInt(e.target.value, 10) || 1)}
                      className="h-8 w-14 text-xs font-mono font-bold text-center bg-[#FFF0EB] dark:bg-[#FF5A36]/10 border-[#FF5A36]/40 text-[#FF5A36] dark:text-[#FFA38C]"
                      title="Total Trips"
                    />
                    <Input
                      value={rentPerTripInput}
                      onChange={(e) => {
                        setRentPerTripInput(e.target.value);
                        const r = parseFloat(e.target.value) || 0;
                        setFreightInput(String(r * tripsCount));
                      }}
                      placeholder="Rent/Trip"
                      className="h-8 text-[11px] font-mono w-20"
                      title="Rent per Trip"
                    />
                    <Input
                      value={bataPerTripInput}
                      onChange={(e) => setBataPerTripInput(e.target.value)}
                      placeholder="Bata/Trip"
                      className="h-8 text-[11px] font-mono w-16"
                      title="Bata per Trip"
                    />
                    <Input
                      value={wagePerTripInput}
                      onChange={(e) => setWagePerTripInput(e.target.value)}
                      placeholder="Wage/Trip"
                      className="h-8 text-[11px] font-mono w-16"
                      title="Wage per Trip"
                    />
                    <button
                      type="button"
                      onClick={() => toast(`Trips configured: ${tripsCount} trips`, 'info')}
                      className="h-8 w-7 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* RENT (Amount + Checkbox) */}
                <div>
                  <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight block mb-0.5">
                    RENT
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      value={freightInput}
                      onChange={(e) => setFreightInput(e.target.value)}
                      className="h-8 text-xs font-mono font-bold text-zinc-950 dark:text-white"
                    />
                    <input
                      type="checkbox"
                      checked={hasRent}
                      onChange={(e) => setHasRent(e.target.checked)}
                      className="h-4 w-4 rounded text-blue-600 border-zinc-300 cursor-pointer"
                    />
                  </div>
                </div>

                {/* BATA (% or Amt + Checkbox) */}
                <div>
                  <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight block mb-0.5">
                    BATA
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      value={bataPerTripInput}
                      onChange={(e) => setBataPerTripInput(e.target.value)}
                      placeholder="%"
                      className="h-8 text-xs font-mono"
                    />
                    <input
                      type="checkbox"
                      checked={hasBata}
                      onChange={(e) => setHasBata(e.target.checked)}
                      className="h-4 w-4 rounded text-blue-600 border-zinc-300 cursor-pointer"
                    />
                  </div>
                </div>

                {/* WAGE (Amount + Checkbox) */}
                <div>
                  <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight block mb-0.5">
                    WAGE
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      value={wagePerTripInput}
                      onChange={(e) => setWagePerTripInput(e.target.value)}
                      className="h-8 text-xs font-mono"
                    />
                    <input
                      type="checkbox"
                      checked={hasWage}
                      onChange={(e) => setHasWage(e.target.checked)}
                      className="h-4 w-4 rounded text-blue-600 border-zinc-300 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Right Group: Commission Box & Member Toggle (xl:col-span-3) */}
              <div className="xl:col-span-3 p-2.5 rounded-lg border border-black/[0.06] dark:border-white/[0.06] bg-zinc-50/60 dark:bg-zinc-800/40 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                    Commission
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-zinc-500">
                    <span>Member</span>
                    <input
                      type="checkbox"
                      checked={isMember}
                      onChange={(e) => setIsMember(e.target.checked)}
                      className="h-3.5 w-3.5 rounded text-blue-600"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <Input
                    value={commissionName}
                    onChange={(e) => setCommissionName(e.target.value)}
                    placeholder="Select Commission"
                    className="h-7 text-[11px]"
                  />
                  <Input
                    value={commissionPlace}
                    onChange={(e) => setCommissionPlace(e.target.value)}
                    placeholder="Select Place"
                    className="h-7 text-[11px]"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* ROW 2: MATERIALS / PRODUCTS GRID (Screenshot 1 Match) */}
          <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                    <th className="py-2 px-2.5 w-10 text-center">#</th>
                    <th className="py-2 px-2.5 w-24">BARCODE</th>
                    <th className="py-2 px-2.5 min-w-[200px]">
                      <div className="flex items-center gap-1 text-[#FF5A36] dark:text-[#FFA38C]">
                        <span>ITEM</span>
                        <kbd className="px-1 py-0.2 bg-zinc-100 dark:bg-zinc-800 rounded text-[9px] font-mono">
                          ALT+E
                        </kbd>
                      </div>
                    </th>
                    <th className="py-2 px-2.5 text-center w-20">QTY/TRIP</th>
                    <th className="py-2 px-2.5 text-center w-20">QTY</th>
                    <th className="py-2 px-2.5 text-right w-20">LAST ??</th>
                    <th className="py-2 px-2.5 text-right w-24">RATE</th>
                    <th className="py-2 px-2.5 text-right w-28">AMOUNT</th>
                    <th className="py-2 px-2.5 text-center w-16">NC</th>
                    <th className="py-2 px-2.5 text-center w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                  {purchaseItems.map((item, index) => (
                    <tr key={item.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                      <td className="py-2 px-2.5 font-mono font-bold text-zinc-400 text-center">
                        {index + 1}
                      </td>

                      {/* Barcode */}
                      <td className="py-2 px-2.5">
                        <Input
                          placeholder="Barcode"
                          className="h-8 text-[11px] font-mono w-24"
                        />
                      </td>

                      {/* Item Select (ALT+E / ALT+I) */}
                      <td className="py-2 px-2.5">
                        <select
                          id={`itemSelect-${index}`}
                          value={item.productId}
                          onChange={(e) => {
                            const found = materials.find((m) => m.id === e.target.value);
                            if (found) {
                              setPurchaseItems((prev) =>
                                prev.map((it) =>
                                  it.id === item.id
                                    ? {
                                        ...it,
                                        productId: found.id,
                                        productName: found.name,
                                        rate: found.rate,
                                        lastRate: found.lastRate,
                                        amount: it.isNonCommercial ? 0 : it.quantity * found.rate,
                                      }
                                    : it
                                )
                              );
                            }
                          }}
                          className="w-full h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
                        >
                          {materials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.defaultUnit})
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Qty / Trip */}
                      <td className="py-2 px-2.5">
                        <Input
                          type="number"
                          value={item.qtyPerTrip}
                          onChange={(e) => {
                            const perTrip = parseFloat(e.target.value) || 0;
                            const totalQty = perTrip * tripsCount;
                            setPurchaseItems((prev) =>
                              prev.map((it) =>
                                it.id === item.id
                                  ? {
                                      ...it,
                                      qtyPerTrip: perTrip,
                                      quantity: totalQty,
                                      amount: it.isNonCommercial ? 0 : totalQty * it.rate,
                                    }
                                  : it
                              )
                            );
                          }}
                          className="h-8 text-xs font-mono font-bold text-center w-20"
                        />
                      </td>

                      {/* Total Qty (Trips * Qty/Trip) */}
                      <td className="py-2 px-2.5 text-center font-mono font-bold text-zinc-950 dark:text-white">
                        {item.quantity} {item.unit}
                      </td>

                      {/* Last Rate */}
                      <td className="py-2 px-2.5 text-right font-mono text-zinc-400">
                        {item.lastRate ? `₹${item.lastRate}` : '—'}
                      </td>

                      {/* Rate */}
                      <td className="py-2 px-2.5">
                        <Input
                          type="number"
                          step="0.1"
                          value={item.rate}
                          onChange={(e) => {
                            const newRate = parseFloat(e.target.value) || 0;
                            setPurchaseItems((prev) =>
                              prev.map((it) =>
                                it.id === item.id
                                  ? {
                                      ...it,
                                      rate: newRate,
                                      amount: it.isNonCommercial ? 0 : it.quantity * newRate,
                                    }
                                  : it
                              )
                            );
                          }}
                          className="h-8 text-xs font-mono font-bold text-right w-24"
                        />
                      </td>

                      {/* Amount */}
                      <td className="py-2 px-2.5 text-right font-mono font-black text-sm text-zinc-950 dark:text-white">
                        ₹{item.amount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}
                      </td>

                      {/* NC (Non-commercial) Toggle */}
                      <td className="py-2 px-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={item.isNonCommercial}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setPurchaseItems((prev) =>
                              prev.map((it) =>
                                it.id === item.id
                                  ? {
                                      ...it,
                                      isNonCommercial: checked,
                                      amount: checked ? 0 : it.quantity * it.rate,
                                    }
                                  : it
                              )
                            );
                          }}
                          className="h-4 w-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36] border-zinc-300 cursor-pointer"
                          title="Non Commercial / Zero Amount"
                        />
                      </td>

                      {/* Delete item if multiple */}
                      <td className="py-2 px-2.5 text-center">
                        {purchaseItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPurchaseItems((prev) => prev.filter((it) => it.id !== item.id))
                            }
                            className="text-zinc-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add another raw material line button */}
            <div className="pt-2 border-t border-black/[0.04] dark:border-white/[0.04]">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const newItem: PurchaseBillItem = {
                    id: `item-${Date.now()}`,
                    productId: materials[1]?.id || materials[0].id,
                    productName: materials[1]?.name || materials[0].name,
                    unit: 'CFT',
                    qtyPerTrip: 80,
                    quantity: 80 * tripsCount,
                    rate: materials[1]?.rate || 24,
                    amount: 80 * tripsCount * (materials[1]?.rate || 24),
                    isNonCommercial: false,
                  };
                  setPurchaseItems((prev) => [...prev, newItem]);
                }}
                className="h-7 text-xs font-semibold flex items-center gap-1 text-zinc-600 hover:text-zinc-950 dark:text-zinc-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Material Item</span>
              </Button>
            </div>
          </Card>

          {/* ROW 3: ADDITIVES, DEDUCTIVES, AND TOTALS (Screenshot 1 Match) */}
          <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              {/* Left Column: ADDITIVES & DEDUCTIVES (lg:col-span-5) */}
              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* ADDITIVES */}
                <div className="p-2.5 rounded-lg border border-black/[0.06] dark:border-white/[0.06] bg-zinc-50/50 dark:bg-zinc-800/40">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-black text-blue-700 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1">
                      <span>ADDITIVES</span>
                      <Plus className="h-3 w-3" />
                    </span>
                    <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200">
                      ₹{additivesVal}
                    </span>
                  </div>
                  <Input
                    type="number"
                    value={additivesIncome}
                    onChange={(e) => setAdditivesIncome(e.target.value)}
                    placeholder="Income / Additives"
                    className="h-7 text-xs font-mono"
                  />
                </div>

                {/* DEDUCTIVES */}
                <div className="p-2.5 rounded-lg border border-black/[0.06] dark:border-white/[0.06] bg-zinc-50/50 dark:bg-zinc-800/40">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-black text-rose-700 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1">
                      <span>DEDUCTIVES</span>
                      <Plus className="h-3 w-3" />
                    </span>
                    <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200">
                      ₹{deductivesVal}
                    </span>
                  </div>
                  <Input
                    type="number"
                    value={deductivesExpense}
                    onChange={(e) => setDeductivesExpense(e.target.value)}
                    placeholder="Expense / Rejections"
                    className="h-7 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Right Column: FINANCIAL TOTALS (lg:col-span-7) */}
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs">
                {/* Freight */}
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-tight block mb-0.5">
                    FREIGHT
                  </label>
                  <Input
                    type="number"
                    value={freightInput}
                    onChange={(e) => setFreightInput(e.target.value)}
                    className="h-8 text-xs font-mono font-bold"
                  />
                </div>

                {/* Round Alt+R */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-tight flex items-center gap-0.5">
                      <span>ROUND</span>
                      <kbd className="text-[9px] font-mono">Alt+R</kbd>
                    </label>
                  </div>
                  <Input
                    type="number"
                    step="0.01"
                    value={roundInput}
                    onChange={(e) => setRoundInput(e.target.value)}
                    className="h-8 text-xs font-mono"
                  />
                </div>

                {/* Net Amount */}
                <div>
                  <label className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-tight block mb-0.5">
                    NET AMOUNT
                  </label>
                  <div className="h-8 px-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 flex items-center font-mono font-black text-xs text-emerald-900 dark:text-emerald-200">
                    ₹{netAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}
                  </div>
                </div>

                {/* Paid By Cash */}
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-tight block mb-0.5">
                    BY CASH
                  </label>
                  <Input
                    id="paidCashInput"
                    type="number"
                    value={paidCashInput}
                    onChange={(e) => setPaidCashInput(e.target.value)}
                    placeholder="Cash"
                    className="h-8 text-xs font-mono font-bold"
                  />
                </div>

                {/* Paid By Bank + Bank Select */}
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-tight block mb-0.5">
                    BY BANK
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      value={paidBankInput}
                      onChange={(e) => setPaidBankInput(e.target.value)}
                      placeholder="Bank"
                      className="h-8 text-xs font-mono font-bold w-16"
                    />
                    <select
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className="h-8 px-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-[10px] font-bold"
                    >
                      <option value="KGB">KGB</option>
                      <option value="SBI">SBI</option>
                      <option value="HDFC">HDFC</option>
                    </select>
                  </div>
                </div>

                {/* Balance & Tot-Balance */}
                <div>
                  <label className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-tight block mb-0.5">
                    BALANCE
                  </label>
                  <div className="h-8 px-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-500/20 flex items-center font-mono font-black text-xs text-rose-800 dark:text-rose-200">
                    ₹{balanceAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* ROW 4: ACTION BAR (RESET, PAPER SIZE, PRINT CHECKBOX, SAVE Alt+S) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              onClick={handleResetBill}
              className="h-9 px-6 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1.5 shadow-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>RESET</span>
            </Button>

            <div className="flex items-center gap-3">
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value)}
                className="h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-semibold"
              >
                <option value='Thermal 3" (80mm)'>Thermal 3" (80mm)</option>
                <option value="A5 Half Sheet">A5 Half Sheet</option>
                <option value="A4 Full Sheet">A4 Full Sheet</option>
              </select>

              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  defaultChecked
                  className="h-4 w-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36] cursor-pointer"
                />
                <Printer className="h-3.5 w-3.5 text-zinc-500" />
                <span>Auto Print</span>
              </label>

              <Button
                type="button"
                onClick={handleSavePurchaseBill}
                className="h-9 px-6 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white rounded-full flex items-center gap-2 shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02]"
              >
                <span>SAVE</span>
                <kbd className="px-1.5 py-0.5 bg-black/20 text-white rounded text-[10px] font-mono">
                  Alt+S
                </kbd>
              </Button>
            </div>
          </div>

          {/* BOTTOM REMARKS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
            <Input
              value={remark1Input}
              onChange={(e) => setRemark1Input(e.target.value)}
              placeholder="REMARK 1: e.g. Quarry Pit No 3, Raw Grade A"
              className="h-8 text-xs font-medium"
            />
            <Input
              value={remark2Input}
              onChange={(e) => setRemark2Input(e.target.value)}
              placeholder="REMARK 2: e.g. Driver verified weight at pit entrance"
              className="h-8 text-xs font-medium"
            />
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. TAB 2: LIST (Purchase Bills - Screenshots 1 & 2 Match) */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-3">
          {/* TOP ACTION BAR (Screenshot 1 & 2 Match) */}
          <Card className="p-2.5 px-3.5 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Left Group: Checkbox, STATUS ▾, ACTION ▾, Per Page, Exports */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Master Select Checkbox */}
                <div className="h-7 px-2 flex items-center rounded-lg border border-emerald-700/30 bg-emerald-50 dark:bg-emerald-950/30">
                  <input
                    type="checkbox"
                    checked={
                      paginatedBills.length > 0 && selectedBillIds.length === paginatedBills.length
                    }
                    onChange={(e) => handleSelectAllBills(e.target.checked)}
                    className="h-3.5 w-3.5 rounded text-emerald-700 cursor-pointer"
                    title="Select all bills on current page"
                  />
                </div>

                {/* STATUS ▾ Button & Dropdown (Screenshot 1 Match) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowStatusMenu(!showStatusMenu);
                      setShowActionMenu(false);
                    }}
                    className="h-7 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1 shadow-sm transition-all"
                  >
                    <span>STATUS</span>
                    <ChevronDown className="h-3 w-3" />
                  </button>

                  {showStatusMenu && (
                    <div className="absolute left-0 top-8 w-36 bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl shadow-xl p-1 z-30 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        onClick={() => handleBulkStatus('ACTIVE')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-2 text-emerald-600"
                      >
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span>Activate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkStatus('SUSPENDED')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-2 text-rose-600"
                      >
                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                        <span>Suspend</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkStatus('CANCELLED')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-2 text-amber-600"
                      >
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* ACTION ▾ Button & Dropdown (Screenshot 2 Match) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowActionMenu(!showActionMenu);
                      setShowStatusMenu(false);
                    }}
                    className="h-7 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1 shadow-sm transition-all"
                  >
                    <span>ACTION</span>
                    <ChevronDown className="h-3 w-3" />
                  </button>

                  {showActionMenu && (
                    <div className="absolute left-0 top-8 w-52 bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl shadow-xl p-2.5 z-30 space-y-2 animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        onClick={handleBulkDelete}
                        className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>

                      {/* Paper Size selector */}
                      <div className="pt-1 border-t border-zinc-100 dark:border-zinc-800">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                          Paper Size
                        </label>
                        <select
                          value={listPaperSize}
                          onChange={(e) => setListPaperSize(e.target.value)}
                          className="w-full h-7 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
                        >
                          <option value='Thermal 3" (80mm)'>Thermal 3&quot; (80mm)</option>
                          <option value="A5 Half Sheet">A5 Half Sheet</option>
                          <option value="A4 Full Sheet">A4 Full Sheet</option>
                        </select>
                      </div>

                      {/* Print Bill button */}
                      <button
                        type="button"
                        onClick={() => {
                          window.print();
                          setShowActionMenu(false);
                        }}
                        className="w-full py-1.5 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-sm transition-colors"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Print Bill</span>
                      </button>

                      {/* Checkboxes for Copy types matching Screenshot 2 */}
                      <div className="space-y-1 pt-1 border-t border-zinc-100 dark:border-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                        <label className="flex items-center gap-1.5 cursor-pointer hover:text-zinc-950 dark:hover:text-white">
                          <input
                            type="checkbox"
                            checked={copyDuplicate}
                            onChange={(e) => setCopyDuplicate(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>DUPLICATE COPY</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer hover:text-zinc-950 dark:hover:text-white">
                          <input
                            type="checkbox"
                            checked={copyTriplicate}
                            onChange={(e) => setCopyTriplicate(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>TRIPLICATE COPY</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer hover:text-zinc-950 dark:hover:text-white">
                          <input
                            type="checkbox"
                            checked={copyOriginal}
                            onChange={(e) => setCopyOriginal(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>ORIGINAL COPY</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer hover:text-zinc-950 dark:hover:text-white">
                          <input
                            type="checkbox"
                            checked={copyGatePass}
                            onChange={(e) => setCopyGatePass(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>GATE PASS</span>
                        </label>
                      </div>

                      {/* To Real Action */}
                      <div className="pt-1 border-t border-zinc-100 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={handleToReal}
                          className="w-full text-left px-2 py-1 rounded text-xs font-bold text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center gap-1.5"
                        >
                          <RotateCcw className="h-3 w-3 text-sky-500" />
                          <span>To Real</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Per Page Selector */}
                <select
                  value={listPerPage}
                  onChange={(e) => {
                    setListPerPage(Number(e.target.value));
                    setListCurrentPage(1);
                  }}
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  <option value={10}>Per Page (10)</option>
                  <option value={25}>Per Page (25)</option>
                  <option value={50}>Per Page (50)</option>
                </select>

                {/* Export Buttons: PDF (orange), Excel (coral), Print (green) - Screenshot 1 */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleExportPDF}
                    className="h-7 px-2.5 rounded-lg bg-[#FF5A36] hover:bg-[#FF4522] text-white font-bold text-xs flex items-center gap-1 shadow-sm transition-colors"
                    title="Export Purchase Bills as PDF"
                  >
                    <FileText className="h-3 w-3" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="h-7 px-2.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1 shadow-sm transition-colors"
                    title="Export Purchase Bills as Excel CSV"
                  >
                    <FileSpreadsheet className="h-3 w-3" />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 shadow-sm transition-colors"
                    title="Print Bills Summary"
                  >
                    <Printer className="h-3 w-3" />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              {/* Center 1-click button: Show Today's Bills (Screenshots 1 & 2 Golden Button Match) */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowOnlyToday(!showOnlyToday)}
                  className={`h-7 px-4 rounded-lg text-xs font-bold transition-all shadow-sm ${
                    showOnlyToday
                      ? 'bg-amber-600 text-white ring-2 ring-amber-400'
                      : 'bg-amber-500 hover:bg-amber-600 text-zinc-950 font-black'
                  }`}
                >
                  {showOnlyToday ? "✓ Showing Today's Bills" : "Show Today's Bills"}
                </button>
              </div>

              {/* Right: Quick Search Input & Pagination Indicator */}
              <div className="flex items-center gap-2">
                <div className="relative w-44 sm:w-56">
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setListCurrentPage(1);
                    }}
                    placeholder="Quick Search..."
                    className="h-7 text-xs pl-7"
                  />
                  <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-zinc-400" />
                </div>

                {/* Pagination Controls */}
                <div className="flex items-center gap-1 font-mono text-xs">
                  <button
                    type="button"
                    disabled={listCurrentPage <= 1}
                    onClick={() => setListCurrentPage((p) => Math.max(1, p - 1))}
                    className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-2 font-bold text-zinc-700 dark:text-zinc-300">
                    {listCurrentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={listCurrentPage >= totalPages}
                    onClick={() => setListCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </Card>

          {/* Bills Table */}
          <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                    <th className="py-2.5 px-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={
                          paginatedBills.length > 0 &&
                          selectedBillIds.length === paginatedBills.length
                        }
                        onChange={(e) => handleSelectAllBills(e.target.checked)}
                        className="h-3.5 w-3.5 rounded text-emerald-700 cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-3">BILL NO</th>
                    <th className="py-2.5 px-3">DATE & TIME</th>
                    <th className="py-2.5 px-3">VEHICLE</th>
                    <th className="py-2.5 px-3">SUPPLIER</th>
                    <th className="py-2.5 px-3">PLACE</th>
                    <th className="py-2.5 px-3">MATERIAL</th>
                    <th className="py-2.5 px-3 text-center">TRIPS</th>
                    <th className="py-2.5 px-3 text-right">NET AMOUNT</th>
                    <th className="py-2.5 px-3 text-right">PAID</th>
                    <th className="py-2.5 px-3 text-right">BALANCE</th>
                    <th className="py-2.5 px-3 text-center">STATUS</th>
                    <th className="py-2.5 px-3 text-center">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                  {paginatedBills.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="py-12 text-center text-zinc-400">
                        No purchase bills match the selected criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedBills.map((b) => {
                      const isSelected = selectedBillIds.includes(b.id);
                      return (
                        <tr
                          key={b.id}
                          className={`hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors ${
                            isSelected ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedBillIds((prev) => [...prev, b.id]);
                                } else {
                                  setSelectedBillIds((prev) => prev.filter((id) => id !== b.id));
                                }
                              }}
                              className="h-3.5 w-3.5 rounded text-emerald-700 cursor-pointer"
                            />
                          </td>
                          <td
                            className="py-2.5 px-3 font-mono font-bold text-zinc-950 dark:text-white cursor-pointer hover:underline"
                            onClick={() => setPrintBillData(b)}
                          >
                            {b.billNo}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-500 whitespace-nowrap">
                            {b.timestamp}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                            {b.vehicleNumber}
                            <div className="text-[10px] text-zinc-400 font-normal font-sans">
                              {b.driverName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-zinc-800 dark:text-zinc-200">
                            {b.supplierName}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-500 font-medium">{b.place}</td>
                          <td className="py-2.5 px-3 text-zinc-700 dark:text-zinc-300">
                            {b.items.map((it) => (
                              <div key={it.id}>
                                <strong>{it.productName}</strong>: {it.quantity} {it.unit}
                              </div>
                            ))}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold">{b.trips}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-zinc-950 dark:text-white">
                            ₹{b.netAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            ₹
                            {(b.paidCash + b.paidBank).toLocaleString('en-IN', {
                              minimumFractionDigits: 1,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                            {b.balanceAmount > 0
                              ? `₹${b.balanceAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                b.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : b.status === 'SUSPENDED'
                                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                              }`}
                            >
                              {b.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPrintBillData(b)}
                                className="p-1 rounded-md text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                title="Print Voucher Slip"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPurchaseBills((prev) => prev.filter((item) => item.id !== b.id));
                                  toast(`Removed bill ${b.billNo}`, 'info');
                                }}
                                className="p-1 rounded-md text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title="Delete Bill"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. TAB 3: CONFIGS (Screenshots 3 & 4 Match)                */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <div className="space-y-4">
          {/* Secondary Subtabs: Prices | Freights | Invoice | Places | Commissions | Ledgers (Screenshot 3) */}
          <div className="flex flex-wrap items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] pb-1 gap-2">
            <div className="flex items-center gap-2">
              {(
                ['Prices', 'Freights', 'Invoice', 'Places', 'Commissions', 'Ledgers'] as const
              ).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setConfigSubTab(sub)}
                  className={`px-3.5 py-1.5 text-xs font-bold border-b-2 transition-all ${
                    configSubTab === sub
                      ? 'border-[#FF5A36] text-[#FF5A36] dark:text-[#FFA38C]'
                      : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>

            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Check className="h-3.5 w-3.5" />
              <span>Quarry Database Active</span>
            </span>
          </div>

          {/* ========================================================= */}
          {/* 4.1 SUBTAB 1: PRICES (Screenshots 3 & 4 Match)            */}
          {/* ========================================================= */}
          {configSubTab === 'Prices' && (
            <div className="space-y-3">
              {/* Tertiary Tabs: Prices | Price Category (Screenshot 3 & 4) */}
              <div className="flex items-center gap-3 border-b border-black/[0.06] dark:border-white/[0.06] pb-1">
                {(['Prices', 'Price Category'] as const).map((tTab) => (
                  <button
                    key={tTab}
                    type="button"
                    onClick={() => setPriceTertiaryTab(tTab)}
                    className={`pb-1 text-xs font-bold border-b-2 transition-all ${
                      priceTertiaryTab === tTab
                        ? 'border-[#FF5A36] text-[#FF5A36] dark:text-[#FFA38C]'
                        : 'border-transparent text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tTab}
                  </button>
                ))}
              </div>

              {/* A. TERTIARY: PRICES (Screenshot 3 Exact Match) */}
              {priceTertiaryTab === 'Prices' && (
                <div className="space-y-3">
                  {/* Action & Filter Strip */}
                  <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      {/* Left: Title & Search */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider mr-2">
                          <Search className="h-3.5 w-3.5 text-zinc-500" />
                          <span>PRICEDETAILS</span>
                          <RotateCcw
                            className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                            onClick={() => {
                              setPriceSearchQuery('');
                              setPriceCategoryFilter('ALL');
                              setPricePartyFilter('ALL');
                              toast('Price filters reset', 'info');
                            }}
                          />
                        </div>

                        {/* Search Input */}
                        <div className="relative w-48 sm:w-60">
                          <Input
                            value={priceSearchQuery}
                            onChange={(e) => setPriceSearchQuery(e.target.value)}
                            placeholder="Search Party, Product, Code..."
                            className="h-8 text-xs pl-7"
                          />
                          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                        </div>

                        {/* Category Filter */}
                        <select
                          value={priceCategoryFilter}
                          onChange={(e) => setPriceCategoryFilter(e.target.value)}
                          className="h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
                        >
                          <option value="ALL">All Categories</option>
                          <option value="Retail">Retail</option>
                          <option value="Wholesale">Wholesale</option>
                        </select>

                        {/* Party Filter */}
                        <select
                          value={pricePartyFilter}
                          onChange={(e) => setPricePartyFilter(e.target.value)}
                          className="h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
                        >
                          <option value="ALL">All Parties</option>
                          <option value="ASLAM BOULDER">ASLAM BOULDER</option>
                          <option value="BICHAWA BOULDER">BICHAWA BOULDER</option>
                          <option value="CHINNASWAMY BOULDER">CHINNASWAMY BOULDER</option>
                          <option value="HASEEB BOULDER">HASEEB BOULDER</option>
                          <option value="MELMURI GRANITES">MELMURI GRANITES</option>
                        </select>
                      </div>

                      {/* Right: + ADD Button (Red in Screenshot 3) */}
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          onClick={() => setShowAddPriceModal(true)}
                          className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>ADD</span>
                        </Button>
                      </div>
                    </div>
                  </Card>

                  {/* Sub-bar: Records count & Per Page (Screenshot 3) */}
                  <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-zinc-600 dark:text-zinc-400">
                        1-{filteredPrices.length} OF {priceDetails.length} RECORDS
                      </span>
                      <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                        Per Page (10)
                      </span>
                    </div>

                    <div className="flex items-center gap-1 font-mono text-xs">
                      <button
                        type="button"
                        className="px-2 py-0.5 rounded bg-[#FF5A36] text-white font-bold"
                      >
                        1
                      </button>
                      <button
                        type="button"
                        className="px-2 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"
                      >
                        2
                      </button>
                      <button
                        type="button"
                        className="px-2 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Next
                      </button>
                      <button
                        type="button"
                        className="px-2 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Last
                      </button>
                    </div>
                  </div>

                  {/* Table: Exact columns from Screenshot 3 */}
                  <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                            <th className="py-2.5 px-3">#</th>
                            <th className="py-2.5 px-3">PARTY</th>
                            <th className="py-2.5 px-3">CATEGORY</th>
                            <th className="py-2.5 px-3">PRODUCT</th>
                            <th className="py-2.5 px-3">MIN QTY</th>
                            <th className="py-2.5 px-3 text-center">RATE (1)</th>
                            <th className="py-2.5 px-3 text-center">RATE (2)</th>
                            <th className="py-2.5 px-3 text-center">HSN CODE</th>
                            <th className="py-2.5 px-3 text-center">TAX</th>
                            <th className="py-2.5 px-3 text-center">RELATION</th>
                            <th className="py-2.5 px-3 text-center">R-MIN QTY</th>
                            <th className="py-2.5 px-3 text-center">R-RATE (1)</th>
                            <th className="py-2.5 px-3 text-center">R-RATE (2)</th>
                            <th className="py-2.5 px-3 text-center">ACTION</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                          {filteredPrices.map((p) => (
                            <tr
                              key={p.id}
                              className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                            >
                              <td className="py-2.5 px-3 font-mono font-bold text-zinc-500">
                                {p.code}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-zinc-900 dark:text-zinc-100">
                                {p.party}
                              </td>
                              <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">
                                {p.category}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-zinc-800 dark:text-zinc-200">
                                {p.product}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-zinc-600">{p.minQty}</td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                                {p.rate1}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                                {p.rate2}
                              </td>
                              <td className="py-2.5 px-3 text-center text-zinc-400">{p.hsnCode}</td>
                              <td className="py-2.5 px-3 text-center text-zinc-400">{p.tax}</td>
                              <td className="py-2.5 px-3 text-center">
                                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                  {p.relation}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-zinc-600">
                                {p.rMinQty}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-zinc-700 dark:text-zinc-300">
                                {p.rRate1}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-zinc-700 dark:text-zinc-300">
                                {p.rRate2}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeletePriceRule(p.id)}
                                  className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                                  title="Delete Price Record"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}

              {/* B. TERTIARY: PRICE CATEGORY (Screenshot 4 Exact Match) */}
              {priceTertiaryTab === 'Price Category' && (
                <div className="space-y-3">
                  {/* Action Strip */}
                  <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                        <Search className="h-3.5 w-3.5 text-zinc-500" />
                        <span>PRICE CATEGORY</span>
                        <RotateCcw
                          className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                          onClick={() => toast('Price categories refreshed', 'info')}
                        />
                      </div>

                      <Button
                        type="button"
                        onClick={() => setShowAddPriceCategoryModal(true)}
                        className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>ADD</span>
                      </Button>
                    </div>
                  </Card>

                  {/* Sub-bar */}
                  <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                    <span className="font-mono">
                      1-{priceCategories.length} OF {priceCategories.length} RECORDS
                    </span>
                    <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                      Per Page (10)
                    </span>
                  </div>

                  {/* Table: Exact from Screenshot 4 */}
                  <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                            <th className="py-2.5 px-3 w-12">#</th>
                            <th className="py-2.5 px-3">NAME</th>
                            <th className="py-2.5 px-3 text-right w-24">ACTION</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                          {priceCategories.map((cat) => (
                            <tr
                              key={cat.id}
                              className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                            >
                              <td className="py-2.5 px-3 font-mono font-bold text-zinc-500">
                                {cat.index}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-zinc-900 dark:text-zinc-100">
                                    {cat.name}
                                  </span>
                                  {/* Pill Badge matching Screenshot 4 */}
                                  <span
                                    style={{
                                      backgroundColor: cat.badgeBg,
                                      color: cat.badgeText,
                                    }}
                                    className="px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm"
                                  >
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-700 inline-block" />
                                    <span>{cat.tagColor}</span>
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {/* Edit (cyan circle) */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toast(`Editing category ${cat.name}`, 'info')
                                    }
                                    className="h-6 w-6 rounded-full bg-cyan-100 hover:bg-cyan-200 text-cyan-700 dark:bg-cyan-950/50 dark:hover:bg-cyan-900/60 dark:text-cyan-300 inline-flex items-center justify-center transition-colors"
                                    title="Edit Category"
                                  >
                                    <Edit2 className="h-3 w-3" />
                                  </button>
                                  {/* Delete (red circle) */}
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePriceCategory(cat.id)}
                                    className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                                    title="Delete Category"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* 4.2 SUBTAB 2: FREIGHTS (Screenshot 1 Match)               */}
          {/* ========================================================= */}
          {configSubTab === 'Freights' && (
            <div className="space-y-3">
              {/* Action Strip (Screenshot 1 Match) */}
              <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider mr-2">
                      <Search className="h-3.5 w-3.5 text-zinc-500" />
                      <span>FREIGHTS</span>
                      <RotateCcw
                        className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                        onClick={() => {
                          setFreightSearchQuery('');
                          setShowFreightRecords(true);
                          toast('Freight list reset', 'info');
                        }}
                      />
                    </div>

                    <div className="relative w-64">
                      <Input
                        value={freightSearchQuery}
                        onChange={(e) => setFreightSearchQuery(e.target.value)}
                        placeholder="Search Place, Category, Party..."
                        className="h-8 text-xs pl-7"
                      />
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    </div>
                  </div>

                  {/* Right Buttons: + ADD & + ADD MULTIPLE ▾ (Screenshot 1 Match) */}
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      onClick={() => setShowAddFreightModal(true)}
                      className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>ADD</span>
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setShowAddMultipleFreightModal(true)}
                      className="h-8 px-3 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>ADD MULTIPLE</span>
                      <ChevronDown className="h-3 w-3 ml-0.5 opacity-70" />
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Sub-bar: Records Count & Per Page (100) (Screenshot 1 Match) */}
              <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                <span className="font-mono">
                  1-{filteredFreights.length} OF {freightConfigs.length} RECORDS
                </span>
                <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                  Per Page (100)
                </span>
              </div>

              {/* Freights Table (Screenshot 1 Match) */}
              <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2.5 px-3 w-10">
                          <span>#</span> <span className="text-rose-500 font-bold">*</span>
                        </th>
                        <th className="py-2.5 px-3">
                          <span>Place</span> <span className="text-rose-500 font-bold">*</span>
                        </th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Party</th>
                        <th className="py-2.5 px-3">Vehicle</th>
                        <th className="py-2.5 px-3 text-center">
                          <span>Min-Qty</span> <span className="text-rose-500 font-bold">*</span>
                        </th>
                        <th className="py-2.5 px-3 text-right">Rent</th>
                        <th className="py-2.5 px-3 text-center">Bata</th>
                        <th className="py-2.5 px-3 text-right">Wage</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {showFreightRecords &&
                        filteredFreights.map((f, idx) => (
                          <tr
                            key={f.id}
                            className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                          >
                            <td className="py-2.5 px-3 font-mono text-zinc-500">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-zinc-900 dark:text-zinc-100">
                              {f.place}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">
                              {f.category}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-zinc-800 dark:text-zinc-200">
                              {f.party}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                              {f.vehicle}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono text-zinc-600">
                              {f.minQty}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1 font-mono font-bold text-zinc-950 dark:text-white bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded border border-black/[0.04]">
                                <span>₹{f.rent}</span>
                                <div className="flex items-center gap-0.5 text-zinc-400">
                                  <button
                                    type="button"
                                    onClick={() => handleAdjustFreightRent(f.id, -50)}
                                    className="hover:text-zinc-900 dark:hover:text-white px-0.5 font-mono"
                                    title="Decrease Rent by ₹50"
                                  >
                                    &lt;
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAdjustFreightRent(f.id, 50)}
                                    className="hover:text-zinc-900 dark:hover:text-white px-0.5 font-mono"
                                    title="Increase Rent by ₹50"
                                  >
                                    &gt;
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono text-zinc-600 dark:text-zinc-400">
                              {f.bata > 0 ? `₹${f.bata}` : '0'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-zinc-500">
                              {f.wage > 0 ? `₹${f.wage}` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => toast(`Editing freight for ${f.place}`, 'info')}
                                  className="h-6 w-6 rounded-full bg-cyan-100 hover:bg-cyan-200 text-cyan-700 dark:bg-cyan-950/50 dark:hover:bg-cyan-900/60 dark:text-cyan-300 inline-flex items-center justify-center transition-colors"
                                  title="Edit Freight"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFreight(f.id)}
                                  className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                                  title="Delete Route"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>

                  {/* Centered "Show Freight" Button (Screenshot 1 Match) */}
                  <div className="py-4 flex justify-center bg-zinc-50/50 dark:bg-zinc-800/30 border-t border-black/[0.04] dark:border-white/[0.04]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowFreightRecords(true);
                        toast(`Loaded ${freightConfigs.length} freight routes`, 'success');
                      }}
                      className="px-6 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow-sm transition-all"
                    >
                      Show Freight
                    </button>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* ========================================================= */}
          {/* 4.3 SUBTAB 3: INVOICE (Screenshot 4 Exact Match)          */}
          {/* ========================================================= */}
          {configSubTab === 'Invoice' && (
            <div className="space-y-3">
              {/* Action Strip (Screenshot 4 Match) */}
              <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider mr-2">
                      <Search className="h-3.5 w-3.5 text-zinc-500" />
                      <span>PURCHASE BILL INVOICE BATCHES</span>
                      <RotateCcw
                        className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                        onClick={() => {
                          setInvoiceSearchQuery('');
                          toast('Invoice batches refreshed', 'info');
                        }}
                      />
                    </div>

                    <div className="relative w-64">
                      <Input
                        value={invoiceSearchQuery}
                        onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                        placeholder="Search Batch Name, Firm..."
                        className="h-8 text-xs pl-7"
                      />
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    </div>
                  </div>

                  {/* + ADD ▾ Button (Screenshot 4 Match) */}
                  <Button
                    type="button"
                    onClick={() => setShowAddInvoiceBatchModal(true)}
                    className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>ADD</span>
                    <ChevronDown className="h-3 w-3 ml-0.5 opacity-70" />
                  </Button>
                </div>
              </Card>

              {/* Sub-bar: Records count & Per Page (Screenshot 4 Match) */}
              <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                <span className="font-mono">
                  1-{filteredInvoiceBatches.length} OF {invoiceBatches.length} RECORDS
                </span>
                <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                  Per Page (10)
                </span>
              </div>

              {/* Table: Exact columns from Screenshot 4 */}
              <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2.5 px-3 w-10">#</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Firm GST</th>
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3 text-center">Tax</th>
                        <th className="py-2.5 px-3 text-center">GST Type</th>
                        <th className="py-2.5 px-3 text-center">State Type</th>
                        <th className="py-2.5 px-3 text-center">Start No:</th>
                        <th className="py-2.5 px-3 text-center">Prefix</th>
                        <th className="py-2.5 px-3 text-center">Suffix</th>
                        <th className="py-2.5 px-3 text-right w-24">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {filteredInvoiceBatches.map((ib) => (
                        <tr
                          key={ib.id}
                          className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-mono text-zinc-500">{ib.index}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                            {ib.date}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-zinc-900 dark:text-zinc-100">
                            {ib.firmGst}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-zinc-800 dark:text-zinc-200">
                            {ib.name}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                ib.tax === 'Yes'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                              }`}
                            >
                              {ib.tax}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center text-zinc-400">{ib.gstType}</td>
                          <td className="py-2.5 px-3 text-center text-zinc-400">{ib.stateType}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-zinc-800 dark:text-zinc-200">
                            {ib.startNo}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-zinc-400">
                            {ib.prefix}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-zinc-400">
                            {ib.suffix}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Edit (cyan circle) */}
                              <button
                                type="button"
                                onClick={() => toast(`Editing batch ${ib.name}`, 'info')}
                                className="h-6 w-6 rounded-full bg-cyan-100 hover:bg-cyan-200 text-cyan-700 dark:bg-cyan-950/50 dark:hover:bg-cyan-900/60 dark:text-cyan-300 inline-flex items-center justify-center transition-colors"
                                title="Edit Batch"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                              {/* Delete (red circle) */}
                              <button
                                type="button"
                                onClick={() => handleDeleteInvoiceBatch(ib.id)}
                                className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                                title="Delete Batch"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ========================================================= */}
          {/* 4.4 SUBTAB 4: PLACES (Screenshot 1 Match)                 */}
          {/* ========================================================= */}
          {configSubTab === 'Places' && (
            <div className="space-y-3">
              {/* Top Search & Actions Bar (Screenshot 1 Match) */}
              <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider mr-2">
                      <Search className="h-3.5 w-3.5 text-zinc-500" />
                      <span>PLACES</span>
                      <RotateCcw
                        className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                        onClick={() => {
                          setPlaceSearchQuery('');
                          toast('Places list refreshed', 'info');
                        }}
                      />
                    </div>

                    <div className="relative w-64">
                      <Input
                        value={placeSearchQuery}
                        onChange={(e) => setPlaceSearchQuery(e.target.value)}
                        placeholder="Search Place..."
                        className="h-8 text-xs pl-7"
                      />
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setPlacesList((prev) => (prev.length ? [] : INITIAL_PLACES))
                      }
                      className="text-[11px] font-semibold text-[#FF5A36] dark:text-[#FFA38C] hover:underline ml-2"
                      title="Toggle demo places or empty state"
                    >
                      {placesList.length ? 'Show Empty State' : 'Load Demo Places'}
                    </button>
                  </div>

                  {/* + ADD ▾ Button (Screenshot 1 Match) */}
                  <Button
                    type="button"
                    onClick={() => setShowAddPlaceModal(true)}
                    className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>ADD</span>
                    <ChevronDown className="h-3 w-3 ml-0.5 opacity-70" />
                  </Button>
                </div>
              </Card>

              {/* Sub-bar: Records count & Per Page (Screenshot 1 Match) */}
              <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                {filteredPlaces.length === 0 ? (
                  <span className="font-mono text-rose-600 dark:text-rose-400 flex items-center gap-1.5 font-bold">
                    <Link2 className="h-3.5 w-3.5" /> NO RECORDS
                  </span>
                ) : (
                  <span className="font-mono">
                    1-{filteredPlaces.length} OF {placesList.length} RECORDS
                  </span>
                )}
                <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                  Per Page (10) ▾
                </span>
              </div>

              {/* Places Table (Screenshot 1 Match) */}
              <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2.5 px-3 w-12 text-zinc-500">#</th>
                        <th className="py-2.5 px-3">NAME</th>
                        <th className="py-2.5 px-3 text-right w-24">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {filteredPlaces.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-12 text-center bg-[#f7f4f9] dark:bg-zinc-800/40">
                            <div className="flex items-center justify-center gap-2 text-rose-700 dark:text-rose-400 font-extrabold text-sm tracking-wide">
                              <AlertTriangle className="h-4 w-4" />
                              <span>NO RESULTS FOUND</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredPlaces.map((pl, idx) => (
                          <tr
                            key={pl.id}
                            className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                          >
                            <td className="py-2.5 px-3 font-mono text-zinc-500">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-zinc-900 dark:text-zinc-100">
                              {pl.name}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => toast(`Editing place ${pl.name}`, 'info')}
                                  className="h-6 w-6 rounded-full bg-cyan-100 hover:bg-cyan-200 text-cyan-700 dark:bg-cyan-950/50 dark:hover:bg-cyan-900/60 dark:text-cyan-300 inline-flex items-center justify-center transition-colors"
                                  title="Edit Place"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPlacesList((prev) => prev.filter((p) => p.id !== pl.id));
                                    toast(`Removed place ${pl.name}`, 'info');
                                  }}
                                  className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                                  title="Delete Place"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ========================================================= */}
          {/* 4.5 SUBTAB 5: COMMISSIONS (Screenshot 2 Match)            */}
          {/* ========================================================= */}
          {configSubTab === 'Commissions' && (
            <div className="space-y-3">
              {/* Tertiary Sub-Tabs: Credited | Basic Details (Screenshot 2 Match) */}
              <div className="flex items-center gap-4 border-b border-black/[0.08] dark:border-white/[0.08] px-1 text-xs">
                <button
                  type="button"
                  onClick={() => setCommissionTertiaryTab('Credited')}
                  className={`pb-2.5 flex items-center gap-1.5 font-bold transition-all ${
                    commissionTertiaryTab === 'Credited'
                      ? 'border-b-2 border-[#FF5A36] text-[#FF5A36] dark:text-[#FFA38C] dark:border-[#FF5A36]'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Credited</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCommissionTertiaryTab('Basic Details')}
                  className={`pb-2.5 flex items-center gap-1.5 font-bold transition-all ${
                    commissionTertiaryTab === 'Basic Details'
                      ? 'border-b-2 border-[#FF5A36] text-[#FF5A36] dark:text-[#FFA38C] dark:border-[#FF5A36]'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Percent className="h-3.5 w-3.5" />
                  <span>Basic Details</span>
                </button>
              </div>

              {/* 5.1 TERTIARY TAB 1: CREDITED (Screenshot 2 Exact Match) */}
              {commissionTertiaryTab === 'Credited' && (
                <div className="space-y-3">
                  {/* Action Strip (Screenshot 2 Match) */}
                  <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                        <span>COMMISSION CREDITED</span>
                        <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                      </div>
                    </div>
                  </Card>

                  {/* Sub-bar: NO RECORDS / Per Page (Screenshot 2 Match) */}
                  <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                    <span className="font-mono text-rose-600 dark:text-rose-400 flex items-center gap-1.5 font-bold">
                      <Link2 className="h-3.5 w-3.5" /> NO RECORDS
                    </span>
                    <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                      Per Page (10) ▾
                    </span>
                  </div>

                  {/* Table: Exact Columns from Screenshot 2 */}
                  <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                            <th className="py-2.5 px-3 w-10 text-zinc-500">#</th>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Applicant</th>
                            <th className="py-2.5 px-3 text-center">Commission</th>
                            <th className="py-2.5 px-3 text-center">Commissionable amount</th>
                            <th className="py-2.5 px-3 text-center">Min Value & Credit Amount</th>
                            <th className="py-2.5 px-3 text-right w-20">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                          {/* Empty State Banner (Screenshot 2 Match) */}
                          <tr>
                            <td colSpan={7} className="py-12 text-center bg-[#f7f4f9] dark:bg-zinc-800/40">
                              <div className="flex items-center justify-center gap-2 text-rose-700 dark:text-rose-400 font-extrabold text-sm tracking-wide">
                                <AlertTriangle className="h-4 w-4" />
                                <span>NO RESULTS FOUND</span>
                              </div>
                            </td>
                          </tr>
                        </tbody>
                        {/* Summary Footer Row (Screenshot 2 Match) */}
                        <tfoot>
                          <tr className="border-t border-black/[0.08] dark:border-white/[0.08] text-xs font-bold bg-zinc-50 dark:bg-zinc-800/60">
                            <td className="py-2.5 px-3">Total</td>
                            <td className="py-2.5 px-3"></td>
                            <td className="py-2.5 px-3"></td>
                            <td className="py-2.5 px-3"></td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold">0</td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold">Min: 0</td>
                            <td className="py-2.5 px-3"></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </Card>
                </div>
              )}

              {/* 5.2 TERTIARY TAB 2: BASIC DETAILS (Commission Rules Master) */}
              {commissionTertiaryTab === 'Basic Details' && (
                <div className="space-y-3">
                  <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider mr-2">
                          <Percent className="h-3.5 w-3.5 text-zinc-500" />
                          <span>AGENT COMMISSIONS & LOADER WAGES</span>
                        </div>

                        <div className="relative w-64">
                          <Input
                            value={commissionSearchQuery}
                            onChange={(e) => setCommissionSearchQuery(e.target.value)}
                            placeholder="Search Agent, Type, Phone..."
                            className="h-8 text-xs pl-7"
                          />
                          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                        </div>
                      </div>

                      <Button
                        type="button"
                        onClick={() => setShowAddCommissionModal(true)}
                        className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>ADD AGENT</span>
                      </Button>
                    </div>
                  </Card>

                  {/* Commissions Table */}
                  <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                            <th className="py-2.5 px-3">#</th>
                            <th className="py-2.5 px-3">AGENT / CREW NAME</th>
                            <th className="py-2.5 px-3">TYPE</th>
                            <th className="py-2.5 px-3">CONTACT</th>
                            <th className="py-2.5 px-3 text-right">RATE / CFT</th>
                            <th className="py-2.5 px-3 text-right">RATE / TRIP</th>
                            <th className="py-2.5 px-3 text-center">STATUS</th>
                            <th className="py-2.5 px-3 text-right">ACTION</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                          {filteredCommissions.map((c, idx) => (
                            <tr
                              key={c.id}
                              className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                            >
                              <td className="py-2.5 px-3 font-mono text-zinc-500">{idx + 1}</td>
                              <td className="py-2.5 px-3 font-bold text-zinc-900 dark:text-zinc-100">
                                {c.agentName}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                                  {c.type}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-zinc-500">{c.phone}</td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                ₹{c.ratePerCft}/CFT
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                                ₹{c.ratePerTrip}/Trip
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                  Active
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCommissionsList((prev) => prev.filter((item) => item.id !== c.id));
                                    toast(`Removed commission rule for ${c.agentName}`, 'info');
                                  }}
                                  className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                                  title="Delete Commission Rule"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* 4.6 SUBTAB 6: LEDGERS & LEDGER HEADS (Screenshot 3 Match) */}
          {/* ========================================================= */}
          {configSubTab === 'Ledgers' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left Column: LEDGERS (Screenshot 3 Match) */}
              <div className="space-y-2">
                <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-white">
                        <Search className="h-3.5 w-3.5 text-zinc-500" />
                        <span>LEDGERS</span>
                        <RotateCcw
                          className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                          onClick={() => {
                            setLedgerSearchQuery('');
                            setLedgerPage(1);
                            toast('Ledgers list refreshed', 'info');
                          }}
                        />
                      </div>
                      <Input
                        value={ledgerSearchQuery}
                        onChange={(e) => setLedgerSearchQuery(e.target.value)}
                        placeholder="Search ledger..."
                        className="h-7 text-xs w-36"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={() => setShowAddLedgerModal(true)}
                      className="h-7 px-3 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3 w-3" />
                      <span>ADD</span>
                    </Button>
                  </div>
                </Card>

                {/* Sub-bar: Records count, Per Page, Pagination (Screenshot 3 Match) */}
                <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px]">
                      {(ledgerPage - 1) * 10 + 1}-{Math.min(ledgerPage * 10, filteredLedgers.length)} OF {filteredLedgers.length} RECORDS
                    </span>
                    <span className="px-1.5 py-0.5 rounded border border-black/[0.06] text-[10px] bg-zinc-50 dark:bg-zinc-800">
                      10 / page ▾
                    </span>
                  </div>

                  {/* Pagination Buttons: [1] [2] [3] [Next] [Last] */}
                  <div className="flex items-center gap-1 text-[11px] font-semibold">
                    {[1, 2, 3].map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => setLedgerPage(pg)}
                        className={`h-6 min-w-[22px] px-1.5 rounded flex items-center justify-center transition-all ${
                          ledgerPage === pg
                            ? 'bg-[#FF5A36] text-white font-bold shadow-sm'
                            : 'bg-white dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100'
                        }`}
                      >
                        {pg}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setLedgerPage((prev) => Math.min(prev + 1, 3))}
                      className="h-6 px-1.5 rounded bg-white dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 text-[10px]"
                    >
                      Next
                    </button>
                    <button
                      type="button"
                      onClick={() => setLedgerPage(3)}
                      className="h-6 px-1.5 rounded bg-white dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 text-[10px]"
                    >
                      Last
                    </button>
                  </div>
                </div>

                {/* Table: Exact Columns from Screenshot 3 (#, HEAD, NAME, ACTION) */}
                <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2 px-3 w-8 text-zinc-500">#</th>
                        <th className="py-2 px-3 w-16">HEAD</th>
                        <th className="py-2 px-3">NAME</th>
                        <th className="py-2 px-3 text-right w-20">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {pagedLedgers.map((l, idx) => (
                        <tr
                          key={l.id}
                          className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="py-2 px-3 font-mono text-zinc-500">
                            {(ledgerPage - 1) * 10 + idx + 1}
                          </td>
                          <td className="py-2 px-3 text-zinc-400 font-mono text-[11px]">
                            {l.headName}
                          </td>
                          <td className="py-2 px-3 font-semibold text-zinc-900 dark:text-zinc-100">
                            <span className="inline-flex items-center">
                              {l.hasFlag && (
                                <Bookmark className="h-3 w-3 text-emerald-600 fill-emerald-600 inline-block mr-1.5 -mt-0.5" />
                              )}
                              <span>{l.name}</span>
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {l.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => toast(`Editing ledger ${l.name}`, 'info')}
                                  className="h-6 w-6 rounded-full bg-cyan-100 hover:bg-cyan-200 text-cyan-700 dark:bg-cyan-950/50 dark:hover:bg-cyan-900/60 dark:text-cyan-300 inline-flex items-center justify-center transition-colors"
                                  title="Edit Ledger"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setLedgersList((prev) => prev.filter((it) => it.id !== l.id));
                                  toast(`Removed ledger ${l.name}`, 'info');
                                }}
                                className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                                title="Delete Ledger"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </div>

              {/* Right Column: LEDGER HEADS (Screenshot 3 Match) */}
              <div className="space-y-2">
                <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-white">
                        <Search className="h-3.5 w-3.5 text-zinc-500" />
                        <span>LEDGER HEADS</span>
                        <RotateCcw
                          className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                          onClick={() => {
                            setLedgerHeadSearchQuery('');
                            setLedgerHeadPage(1);
                            toast('Ledger heads refreshed', 'info');
                          }}
                        />
                      </div>
                      <Input
                        value={ledgerHeadSearchQuery}
                        onChange={(e) => setLedgerHeadSearchQuery(e.target.value)}
                        placeholder="Search head..."
                        className="h-7 text-xs w-36"
                      />
                    </div>
                    {/* Green ADD button from Screenshot 3 */}
                    <Button
                      type="button"
                      onClick={() => setShowAddLedgerHeadModal(true)}
                      className="h-7 px-3 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3 w-3" />
                      <span>ADD</span>
                    </Button>
                  </div>
                </Card>

                {/* Sub-bar: Records count, Per Page, Pagination (Screenshot 3 Match) */}
                <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px]">
                      {(ledgerHeadPage - 1) * 10 + 1}-{Math.min(ledgerHeadPage * 10, filteredLedgerHeads.length)} OF {filteredLedgerHeads.length} RECORDS
                    </span>
                    <span className="px-1.5 py-0.5 rounded border border-black/[0.06] text-[10px] bg-zinc-50 dark:bg-zinc-800">
                      10 / page ▾
                    </span>
                  </div>

                  {/* Pagination Buttons: [1] [2] */}
                  <div className="flex items-center gap-1 text-[11px] font-semibold">
                    {[1, 2].map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => setLedgerHeadPage(pg)}
                        className={`h-6 min-w-[22px] px-1.5 rounded flex items-center justify-center transition-all ${
                          ledgerHeadPage === pg
                            ? 'bg-[#FF5A36] text-white font-bold shadow-sm'
                            : 'bg-white dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100'
                        }`}
                      >
                        {pg}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Table: Exact Columns from Screenshot 3 (#, NAME, ACTION) */}
                <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2 px-3 w-8 text-zinc-500">#</th>
                        <th className="py-2 px-3">NAME</th>
                        <th className="py-2 px-3 text-right w-16">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {pagedLedgerHeads.map((lh, idx) => (
                        <tr
                          key={lh.id}
                          className={`transition-colors ${
                            lh.name === 'Purchase'
                              ? 'bg-[#FFF0EB] dark:bg-[#FF5A36]/15 text-[#FF5A36] dark:text-[#FFA38C] font-bold'
                              : 'hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <td className="py-2 px-3 font-mono text-zinc-500">
                            {(ledgerHeadPage - 1) * 10 + idx + 1}
                          </td>
                          <td className="py-2 px-3 font-semibold text-zinc-900 dark:text-zinc-100">
                            <span className="inline-flex items-center">
                              {lh.hasFlag && (
                                <Bookmark className="h-3 w-3 text-emerald-600 fill-emerald-600 inline-block mr-1.5 -mt-0.5" />
                              )}
                              <span>{lh.name}</span>
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setLedgerHeadsList((prev) => prev.filter((it) => it.id !== lh.id));
                                toast(`Removed head ${lh.name}`, 'info');
                              }}
                              className="h-6 w-6 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 inline-flex items-center justify-center transition-colors"
                              title="Delete Head"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL: ADD VEHICLE (Screenshot 2 Match)                */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddVehicleModal}
        onClose={() => setShowAddVehicleModal(false)}
        title="ADD VEHICLE"
      >
        <form onSubmit={handleSaveQuickVehicle} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {/* Row 1: Ownership, Supplier, Number */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ownership <span className="text-rose-600 font-bold">*</span>
              </label>
              <div className="flex items-center gap-3 h-9">
                <label className="flex items-center gap-1 cursor-pointer text-xs font-medium">
                  <input
                    type="radio"
                    name="vehOwn"
                    value="Our"
                    checked={vehModalOwnership === 'Our'}
                    onChange={() => setVehModalOwnership('Our')}
                    className="h-3.5 w-3.5 text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                  />
                  <span>Our</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer text-xs font-medium">
                  <input
                    type="radio"
                    name="vehOwn"
                    value="Other"
                    checked={vehModalOwnership === 'Other'}
                    onChange={() => setVehModalOwnership('Other')}
                    className="h-3.5 w-3.5 text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                  />
                  <span>Other</span>
                </label>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Supplier
              </label>
              <select
                value={vehModalSupplier}
                onChange={(e) => setVehModalSupplier(e.target.value)}
                className="w-full h-9 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-medium"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Number <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={vehModalNumber}
                onChange={(e) => setVehModalNumber(e.target.value)}
                placeholder="e.g. KL 11 AC 766"
                className="h-9 text-xs font-mono font-bold uppercase"
                required
              />
            </div>
          </div>

          {/* Row 2: Driver, Loader, Bata Percentage */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Driver
              </label>
              <Input
                value={vehModalDriver}
                onChange={(e) => setVehModalDriver(e.target.value)}
                placeholder="Select Driver"
                className="h-9 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Loader
              </label>
              <Input
                value={vehModalLoader}
                onChange={(e) => setVehModalLoader(e.target.value)}
                placeholder="Select Loader"
                className="h-9 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Bata Percentage
              </label>
              <Input
                type="number"
                value={vehModalBataPct}
                onChange={(e) => setVehModalBataPct(e.target.value)}
                placeholder="10"
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          {/* Row 3: Dimensions & CFT */}
          <div className="p-3 rounded-xl border border-black/[0.06] dark:border-white/[0.06] bg-zinc-50/70 dark:bg-zinc-800/50 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              <span>Vehicle Dimension & Volume</span>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="radio" name="punit" defaultChecked className="h-3 w-3" />
                  <span>cm</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="radio" name="punit" className="h-3 w-3" />
                  <span>in</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-0.5">Length</label>
                <Input placeholder="330" className="h-8 text-xs font-mono" />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-0.5">Breadth</label>
                <Input placeholder="190" className="h-8 text-xs font-mono" />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-0.5">Height</label>
                <Input placeholder="45" className="h-8 text-xs font-mono" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#FF5A36] dark:text-[#FFA38C] block mb-0.5">
                  CFT Volume
                </label>
                <Input
                  type="number"
                  value={vehModalCft}
                  onChange={(e) => setVehModalCft(e.target.value)}
                  className="h-8 text-xs font-mono font-bold text-[#FF5A36] dark:text-[#FFA38C]"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              onClick={() => {
                setVehModalNumber('');
                setVehModalDriver('');
                setVehModalLoader('');
              }}
              className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
            >
              RESET
            </Button>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium">
                <input
                  type="checkbox"
                  checked={vehModalAutoClose}
                  onChange={(e) => setVehModalAutoClose(e.target.checked)}
                  className="h-4 w-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                />
                <span>Auto Close</span>
              </label>

              <Button
                type="submit"
                className="h-8 px-5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white"
              >
                SAVE Alt+S
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 6. MODAL: ADD PARTY / SUPPLIER (Screenshot 3 Match)       */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddSupplierModal}
        onClose={() => setShowAddSupplierModal(false)}
        title="ADD PARTY"
      >
        <form onSubmit={handleSaveQuickSupplier} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={supModalName}
                onChange={(e) => setSupModalName(e.target.value)}
                placeholder="e.g. Western Ghats Blasting & Mining"
                className="h-9 text-xs font-bold"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                C/o (Care of)
              </label>
              <Input
                value={supModalCareOf}
                onChange={(e) => setSupModalCareOf(e.target.value)}
                placeholder="Select Party / Manager"
                className="h-9 text-xs"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                State
              </label>
              <Input
                value={supModalState}
                onChange={(e) => setSupModalState(e.target.value)}
                className="h-9 text-xs font-bold"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                GST Number:
              </label>
              <Input
                value={supModalGst}
                onChange={(e) => setSupModalGst(e.target.value)}
                placeholder="32AAAAA0000A1Z5"
                className="h-9 text-xs font-mono uppercase"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Mobile No:
              </label>
              <Input
                value={supModalMobile}
                onChange={(e) => setSupModalMobile(e.target.value)}
                placeholder="+91 98470 00000"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Price Category
              </label>
              <Input
                defaultValue="Retail"
                className="h-9 text-xs font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Address
              </label>
              <textarea
                value={supModalAddress}
                onChange={(e) => setSupModalAddress(e.target.value)}
                placeholder="Quarry Zone, Hill Road..."
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Cr Limit (₹)
              </label>
              <Input
                type="number"
                value={supModalCrLimit}
                onChange={(e) => setSupModalCrLimit(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Dr Limit (₹)
              </label>
              <Input
                type="number"
                value={supModalDrLimit}
                onChange={(e) => setSupModalDrLimit(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              onClick={() => {
                setSupModalName('');
                setSupModalGst('');
                setSupModalMobile('');
                setSupModalAddress('');
              }}
              className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
            >
              RESET
            </Button>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium">
                <input
                  type="checkbox"
                  checked={supModalAutoClose}
                  onChange={(e) => setSupModalAutoClose(e.target.checked)}
                  className="h-4 w-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                />
                <span>Auto Close</span>
              </label>

              <Button
                type="submit"
                className="h-8 px-5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white"
              >
                SAVE Alt+S
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 7. MODAL: ADD FREIGHT (Screenshot 2 Exact Match)          */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddFreightModal}
        onClose={() => setShowAddFreightModal(false)}
        title="ADD FREIGHT"
        maxWidth="4xl"
      >
        <form onSubmit={handleSaveNewSingleFreight} className="space-y-4 text-xs">
          {/* Top Master Selector Strip (Screenshot 2 Match) */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3 bg-zinc-50/70 dark:bg-zinc-800/40 rounded-xl border border-black/[0.04] dark:border-white/[0.06]">
            <div>
              <div className="flex items-center gap-1 mb-1 font-semibold text-zinc-700 dark:text-zinc-300">
                <span>Place</span>
                <span title="Filter place rules" className="text-[10px] text-zinc-400 cursor-help">ⓘ</span>
              </div>
              <select
                value={freightModalPlace}
                onChange={(e) => setFreightModalPlace(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium"
              >
                <option value="">No Options / Select Place</option>
                {placesList.map((p) => (
                  <option key={p.id} value={p.name}>{p.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Category
              </label>
              <select
                value={freightModalCategory}
                onChange={(e) => setFreightModalCategory(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium"
              >
                <option value="">Select Category</option>
                <option value="Retail">Retail</option>
                <option value="Wholesale">Wholesale</option>
                <option value="Special Project">Special Project</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Party
              </label>
              <select
                value={freightModalParty}
                onChange={(e) => setFreightModalParty(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Vehicle
              </label>
              <select
                value={freightModalVehicle}
                onChange={(e) => setFreightModalVehicle(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium"
              >
                <option value="">Select Vehicle</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.number}>{v.number}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Dynamic Red-Bordered Freight Line (Screenshot 2 Match) */}
          <div className="border border-rose-300 dark:border-rose-800 rounded-xl p-3 bg-rose-50/20 dark:bg-rose-950/10 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-400">
              <span className="w-4 h-4 rounded-full border border-rose-500 flex items-center justify-center text-[10px]">1</span>
              <span>Place</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-8 gap-2 items-center">
              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Place *</label>
                <select
                  value={freightModalPlace}
                  onChange={(e) => setFreightModalPlace(e.target.value)}
                  className="w-full h-8 px-1.5 rounded border border-rose-200 dark:border-rose-900 bg-white dark:bg-zinc-900 text-xs font-bold"
                  required
                >
                  <option value="">Select Place</option>
                  {placesList.map((p) => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Category</label>
                <select
                  value={freightModalCategory}
                  onChange={(e) => setFreightModalCategory(e.target.value)}
                  className="w-full h-8 px-1.5 rounded border border-rose-200 dark:border-rose-900 bg-white dark:bg-zinc-900 text-xs"
                >
                  <option value="">Select Catg</option>
                  <option value="Retail">Retail</option>
                  <option value="Wholesale">Wholesale</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Party</label>
                <select
                  value={freightModalParty}
                  onChange={(e) => setFreightModalParty(e.target.value)}
                  className="w-full h-8 px-1.5 rounded border border-rose-200 dark:border-rose-900 bg-white dark:bg-zinc-900 text-xs"
                >
                  <option value="">Select Supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Vehicle</label>
                <select
                  value={freightModalVehicle}
                  onChange={(e) => setFreightModalVehicle(e.target.value)}
                  className="w-full h-8 px-1.5 rounded border border-rose-200 dark:border-rose-900 bg-white dark:bg-zinc-900 text-xs"
                >
                  <option value="">Select Vehicle</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.number}>{v.number}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Min Qty *</label>
                <Input
                  value={freightModalMinQty}
                  onChange={(e) => setFreightModalMinQty(e.target.value)}
                  placeholder="92 CFT"
                  className="h-8 text-xs font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Rent (₹) *</label>
                <Input
                  type="number"
                  value={freightModalRent}
                  onChange={(e) => setFreightModalRent(e.target.value)}
                  placeholder="1200"
                  className="h-8 text-xs font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Bata (₹)</label>
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    value={freightModalBata}
                    onChange={(e) => setFreightModalBata(e.target.value)}
                    placeholder="100"
                    disabled={!freightModalHasBata}
                    className="h-8 text-xs font-mono w-16"
                  />
                  <select
                    value={freightModalHasBata ? 'Yes' : 'No'}
                    onChange={(e) => setFreightModalHasBata(e.target.value === 'Yes')}
                    className="h-8 px-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[10px]"
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block mb-0.5">Wage (₹)</label>
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    value={freightModalWage}
                    onChange={(e) => setFreightModalWage(e.target.value)}
                    placeholder="150"
                    disabled={!freightModalHasWage}
                    className="h-8 text-xs font-mono w-16"
                  />
                  <select
                    value={freightModalHasWage ? 'Yes' : 'No'}
                    onChange={(e) => setFreightModalHasWage(e.target.value === 'Yes')}
                    className="h-8 px-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[10px]"
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer (Screenshot 2 Match) */}
          <div className="flex items-center justify-between pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={freightModalAutoClose}
                onChange={(e) => setFreightModalAutoClose(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-600 cursor-pointer"
              />
              <span className="font-semibold text-zinc-700 dark:text-zinc-300 text-xs">
                Auto Close
              </span>
            </label>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddFreightModal(false)}
                className="h-8 px-4 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-8 px-6 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-sm transition-all"
              >
                SAVE
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 7.1 MODAL: ADD FREIGHTS TO PLACES (Screenshot 3 Match)     */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddMultipleFreightModal}
        onClose={() => {
          setShowAddMultipleFreightModal(false);
          setBulkFreightDataLoaded(false);
        }}
        title="ADD FREIGHTS TO PLACES"
        maxWidth="2xl"
      >
        <div className="space-y-4 text-xs">
          {/* Green Title: LOAD DATA (Screenshot 3 Match) */}
          <div className="text-center">
            <h3 className="text-sm font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              LOAD DATA
            </h3>
          </div>

          {/* Form Filter Fields (Screenshot 3 Match) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end p-3 bg-zinc-50/70 dark:bg-zinc-800/40 rounded-xl border border-black/[0.04] dark:border-white/[0.06]">
            <div>
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Category
              </label>
              <select
                value={bulkFreightCategory}
                onChange={(e) => setBulkFreightCategory(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-900 dark:text-white"
              >
                <option value="Select">Select</option>
                <option value="100 cft">100 cft</option>
                <option value="200 cft">200 cft</option>
                <option value="300 cft">300 cft</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Min-Qty
              </label>
              <Input
                type="number"
                value={bulkFreightMinQty}
                onChange={(e) => setBulkFreightMinQty(e.target.value)}
                className="h-8 text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Place Limit
              </label>
              <select
                value={bulkFreightPlaceLimit}
                onChange={(e) => setBulkFreightPlaceLimit(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium"
              >
                <option value="All Places">All Places</option>
                <option value="Top 5 Places">Top 5 Places</option>
                <option value="Top 10 Places">Top 10 Places</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Action
              </label>
              <div className="flex items-center gap-3 h-8">
                <label className="flex items-center gap-1 cursor-pointer font-medium">
                  <input
                    type="radio"
                    name="bulkAction"
                    value="Add"
                    checked={bulkFreightAction === 'Add'}
                    onChange={() => setBulkFreightAction('Add')}
                    className="h-3.5 w-3.5 text-blue-600"
                  />
                  <span>Add</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer font-medium">
                  <input
                    type="radio"
                    name="bulkAction"
                    value="Edit"
                    checked={bulkFreightAction === 'Edit'}
                    onChange={() => setBulkFreightAction('Edit')}
                    className="h-3.5 w-3.5 text-blue-600"
                  />
                  <span>Edit</span>
                </label>
              </div>
            </div>

            <div>
              <Button
                type="button"
                onClick={() => {
                  setBulkFreightDataLoaded(true);
                  toast(`Loaded place data for category ${bulkFreightCategory}`, 'success');
                }}
                className="w-full h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm"
              >
                Load
              </Button>
            </div>
          </div>

          {/* Status Text / Loaded Places Table (Screenshot 3 Match) */}
          {!bulkFreightDataLoaded ? (
            <div className="py-6 text-center">
              <span className="text-rose-500 font-extrabold text-base tracking-wide animate-pulse">
                Please Load Data
              </span>
            </div>
          ) : (
            <div className="space-y-2 border border-emerald-200 dark:border-emerald-900/60 rounded-xl p-3 bg-emerald-50/20 dark:bg-emerald-950/10">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <span>Loaded {placesList.length} Places Ready for Bulk Freight Setup</span>
                <span className="text-[11px] font-normal text-zinc-500">Category: {bulkFreightCategory} | Min Qty: {bulkFreightMinQty} CFT</span>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                {placesList.map((p) => (
                  <div key={p.id} className="py-1.5 px-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-800 dark:text-zinc-200">{p.name} ({p.distanceKm} km)</span>
                    <span className="font-mono font-bold text-zinc-900 dark:text-white">Est. Rent: ₹{p.distanceKm * 150}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Save Button (Screenshot 3 Match) */}
          <div className="flex items-center justify-between pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
            <div className="text-zinc-500 text-xs">
              {bulkFreightDataLoaded ? 'Click SAVE to apply bulk freight rules' : 'Load data to preview routes'}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowAddMultipleFreightModal(false);
                  setBulkFreightDataLoaded(false);
                }}
                className="h-8 px-4 text-xs font-bold"
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={handleSaveBulkFreight}
                disabled={!bulkFreightDataLoaded}
                className="h-8 px-6 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-sm disabled:opacity-40"
              >
                SAVE
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* ========================================================= */}
      {/* 7.2 MODAL: ADD INVOICE BATCH (Screenshot 4 Match)         */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddInvoiceBatchModal}
        onClose={() => setShowAddInvoiceBatchModal(false)}
        title="ADD PURCHASE BILL INVOICE BATCH"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveNewInvoiceBatch} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Date <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={invoiceBatchModalDate}
                onChange={(e) => setInvoiceBatchModalDate(e.target.value)}
                placeholder="12-09-2026"
                className="h-8 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Firm GST <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={invoiceBatchModalFirm}
                onChange={(e) => setInvoiceBatchModalFirm(e.target.value)}
                placeholder="BETA GRANITES"
                className="h-8 text-xs font-bold"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Batch Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={invoiceBatchModalName}
                onChange={(e) => setInvoiceBatchModalName(e.target.value)}
                placeholder="e.g. Purchase Regular Intake 2026"
                className="h-8 text-xs font-bold"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Tax Applicable
              </label>
              <select
                value={invoiceBatchModalTax}
                onChange={(e) => setInvoiceBatchModalTax(e.target.value as 'Yes' | 'No')}
                className="w-full h-8 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold"
              >
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Start No: <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                type="number"
                value={invoiceBatchModalStartNo}
                onChange={(e) => setInvoiceBatchModalStartNo(e.target.value)}
                placeholder="1"
                className="h-8 text-xs font-mono font-bold"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Prefix
              </label>
              <Input
                value={invoiceBatchModalPrefix}
                onChange={(e) => setInvoiceBatchModalPrefix(e.target.value)}
                placeholder="PB-"
                className="h-8 text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Suffix
              </label>
              <Input
                value={invoiceBatchModalSuffix}
                onChange={(e) => setInvoiceBatchModalSuffix(e.target.value)}
                placeholder="—"
                className="h-8 text-xs font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddInvoiceBatchModal(false)}
              className="h-8 px-4 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-6 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-sm"
            >
              SAVE BATCH
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 8. MODAL: PURCHASE VOUCHER / RECEIPT PRINT PREVIEW        */}
      {/* ========================================================= */}
      {printBillData && (
        <Modal
          isOpen={!!printBillData}
          onClose={() => setPrintBillData(null)}
          title={`PURCHASE VOUCHER — #${printBillData.billNo}`}
        >
          <div className="space-y-4">
            <div className="p-4 bg-white text-zinc-950 font-mono text-xs rounded-lg border border-zinc-200 shadow-inner space-y-3">
              {/* Receipt Header */}
              <div className="text-center border-b border-dashed border-zinc-300 pb-2">
                <h2 className="font-black text-sm uppercase tracking-wide">BETA GRANITES</h2>
                <p className="text-[10px] text-zinc-600">QUARRY & CRUSHER STONE PURCHASE INTAKE</p>
                <p className="text-[10px] text-zinc-500">GSTIN: 32AABCB1234F1Z1 | Kondotty, Kerala</p>
                <div className="mt-1 font-bold text-xs bg-zinc-100 py-0.5 rounded">
                  GOODS RECEIVED NOTE (GRN) #{printBillData.billNo}
                </div>
              </div>

              {/* Meta */}
              <div className="grid grid-cols-2 gap-2 text-[11px] border-b border-dashed border-zinc-200 pb-2">
                <div>
                  <span className="text-zinc-500">Date/Time:</span>
                  <div className="font-bold">{printBillData.timestamp}</div>
                </div>
                <div>
                  <span className="text-zinc-500">Vehicle:</span>
                  <div className="font-bold text-xs">{printBillData.vehicleNumber}</div>
                </div>
                <div>
                  <span className="text-zinc-500">Supplier:</span>
                  <div className="font-bold truncate">{printBillData.supplierName}</div>
                </div>
                <div>
                  <span className="text-zinc-500">Place / Driver:</span>
                  <div className="font-bold">{printBillData.place} ({printBillData.driverName})</div>
                </div>
                <div>
                  <span className="text-zinc-500">Trips / Loader:</span>
                  <div className="font-bold">{printBillData.trips} Trips ({printBillData.loaderName})</div>
                </div>
                <div>
                  <span className="text-zinc-500">Salesman:</span>
                  <div className="font-bold">{printBillData.salesman || 'rameesh'}</div>
                </div>
              </div>

              {/* Item Table */}
              <div className="border-b border-dashed border-zinc-200 pb-2">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="text-left py-1">Material</th>
                      <th className="text-right py-1">Qty</th>
                      <th className="text-right py-1">Rate</th>
                      <th className="text-right py-1">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printBillData.items.map((it) => (
                      <tr key={it.id}>
                        <td className="font-bold py-0.5">{it.productName}</td>
                        <td className="text-right py-0.5">{it.quantity} {it.unit}</td>
                        <td className="text-right py-0.5">₹{it.rate}</td>
                        <td className="text-right font-bold py-0.5">₹{it.amount.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial Breakdown */}
              <div className="space-y-1 text-[11px] border-b border-dashed border-zinc-200 pb-2">
                <div className="flex justify-between">
                  <span>Freight Charges:</span>
                  <span className="font-bold">₹{printBillData.freightAmount.toFixed(1)}</span>
                </div>
                {printBillData.additivesIncome > 0 && (
                  <div className="flex justify-between text-blue-700">
                    <span>Additives / Income:</span>
                    <span>+₹{printBillData.additivesIncome.toFixed(1)}</span>
                  </div>
                )}
                {printBillData.deductivesExpense > 0 && (
                  <div className="flex justify-between text-rose-700">
                    <span>Deductives / Rejections:</span>
                    <span>-₹{printBillData.deductivesExpense.toFixed(1)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-xs pt-1 border-t border-zinc-200">
                  <span>Net Payable Amount:</span>
                  <span>₹{printBillData.netAmount.toFixed(1)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Paid (Cash/Bank):</span>
                  <span>₹{(printBillData.paidCash + printBillData.paidBank).toFixed(1)}</span>
                </div>
                <div className="flex justify-between font-bold text-rose-700">
                  <span>Pending Balance:</span>
                  <span>₹{printBillData.balanceAmount.toFixed(1)}</span>
                </div>
              </div>

              {/* Signatures */}
              <div className="flex justify-between text-[9px] text-zinc-500 pt-3">
                <div className="text-center">
                  <div className="border-t border-zinc-400 w-24 pt-1">Driver Sign</div>
                </div>
                <div className="text-center">
                  <div className="border-t border-zinc-400 w-24 pt-1">Weighbridge Clerk</div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
              <span className="text-xs text-zinc-500">
                Paper: <strong className="text-zinc-800 dark:text-zinc-200">{printBillData.paperSize}</strong>
              </span>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPrintBillData(null)}
                  className="h-8 text-xs font-bold"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={() => window.print()}
                  className="h-8 px-4 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Slip</span>
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 8. MODAL: ADD PRICE RULE (Screenshot 3 Match)             */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddPriceModal}
        onClose={() => setShowAddPriceModal(false)}
        title="ADD PURCHASE PRICE RULE"
      >
        <form onSubmit={handleSaveNewPriceRule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Party / Supplier <span className="text-rose-600 font-bold">*</span>
              </label>
              <select
                value={priceModalParty}
                onChange={(e) => setPriceModalParty(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-bold"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Category
              </label>
              <select
                value={priceModalCategory}
                onChange={(e) => setPriceModalCategory(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
              >
                <option value="Retail">Retail</option>
                <option value="Wholesale">Wholesale</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Product / Material
              </label>
              <select
                value={priceModalProduct}
                onChange={(e) => setPriceModalProduct(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
              >
                {materials.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Min Qty
              </label>
              <Input
                value={priceModalMinQty}
                onChange={(e) => setPriceModalMinQty(e.target.value)}
                placeholder="1CFT"
                className="h-8 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Rate (1) (₹)
              </label>
              <Input
                type="number"
                value={priceModalRate1}
                onChange={(e) => setPriceModalRate1(e.target.value)}
                placeholder="35"
                className="h-8 text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Rate (2) (₹)
              </label>
              <Input
                type="number"
                value={priceModalRate2}
                onChange={(e) => setPriceModalRate2(e.target.value)}
                placeholder="35"
                className="h-8 text-xs font-mono font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Relation / Conversion Ratio
              </label>
              <Input
                value={priceModalRelation}
                onChange={(e) => setPriceModalRelation(e.target.value)}
                placeholder="1 CFT = 1 CFT"
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddPriceModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
            >
              Save Price Rule
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 9. MODAL: ADD PRICE CATEGORY (Screenshot 4 Match)         */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddPriceCategoryModal}
        onClose={() => setShowAddPriceCategoryModal(false)}
        title="ADD PRICE CATEGORY"
      >
        <form onSubmit={handleSaveNewPriceCategory} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Category Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={priceCatModalName}
                onChange={(e) => setPriceCatModalName(e.target.value)}
                placeholder="e.g. Special Project Rate"
                className="h-8 text-xs font-bold"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Badge Color Style
              </label>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium">
                  <input
                    type="radio"
                    name="catTag"
                    value="lightsalmon"
                    checked={priceCatModalTag === 'lightsalmon'}
                    onChange={() => setPriceCatModalTag('lightsalmon')}
                    className="h-3.5 w-3.5 text-rose-600"
                  />
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFA07A] text-[#2d1406]">
                    lightsalmon
                  </span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium">
                  <input
                    type="radio"
                    name="catTag"
                    value="khaki"
                    checked={priceCatModalTag === 'khaki'}
                    onChange={() => setPriceCatModalTag('khaki')}
                    className="h-3.5 w-3.5 text-amber-600"
                  />
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F0E68C] text-[#2e2704]">
                    khaki
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddPriceCategoryModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
            >
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 10. MODAL: ADD SUPPLY PLACE / QUARRY PIT                  */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddPlaceModal}
        onClose={() => setShowAddPlaceModal(false)}
        title="ADD QUARRY PIT / SUPPLY PLACE"
      >
        <form onSubmit={handleSaveNewPlace} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Pit / Place Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={placeModalName}
                onChange={(e) => setPlaceModalName(e.target.value)}
                placeholder="e.g. Kondotty Northern Quarry Pit"
                className="h-8 text-xs font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                District
              </label>
              <Input
                value={placeModalDistrict}
                onChange={(e) => setPlaceModalDistrict(e.target.value)}
                placeholder="Malappuram"
                className="h-8 text-xs"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Distance from Yard (Km)
              </label>
              <Input
                type="number"
                value={placeModalDistance}
                onChange={(e) => setPlaceModalDistance(e.target.value)}
                placeholder="10"
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Pit Supervisor
              </label>
              <Input
                value={placeModalSupervisor}
                onChange={(e) => setPlaceModalSupervisor(e.target.value)}
                placeholder="Supervisor Name"
                className="h-8 text-xs"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Royalty Rate / CFT (₹)
              </label>
              <Input
                type="number"
                step="0.1"
                value={placeModalRoyalty}
                onChange={(e) => setPlaceModalRoyalty(e.target.value)}
                placeholder="3.5"
                className="h-8 text-xs font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddPlaceModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
            >
              Save Place
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 11. MODAL: ADD COMMISSION / LOADER RULE                   */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddCommissionModal}
        onClose={() => setShowAddCommissionModal(false)}
        title="ADD AGENT COMMISSION / LOADER WAGE"
      >
        <form onSubmit={handleSaveNewCommission} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Agent / Gang Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={commModalName}
                onChange={(e) => setCommModalName(e.target.value)}
                placeholder="e.g. Aslam Loader Crew"
                className="h-8 text-xs font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Classification Type
              </label>
              <select
                value={commModalType}
                onChange={(e) =>
                  setCommModalType(
                    e.target.value as 'Loader Gang' | 'Mining Broker' | 'Transport Agent' | 'Member'
                  )
                }
                className="w-full h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
              >
                <option value="Loader Gang">Loader Gang</option>
                <option value="Mining Broker">Mining Broker</option>
                <option value="Transport Agent">Transport Agent</option>
                <option value="Member">Member</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Phone Number
              </label>
              <Input
                value={commModalPhone}
                onChange={(e) => setCommModalPhone(e.target.value)}
                placeholder="+91 98470 ..."
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Rate / CFT (₹)
              </label>
              <Input
                type="number"
                step="0.1"
                value={commModalRateCft}
                onChange={(e) => setCommModalRateCft(e.target.value)}
                placeholder="1.5"
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Rate / Trip (₹)
              </label>
              <Input
                type="number"
                value={commModalRateTrip}
                onChange={(e) => setCommModalRateTrip(e.target.value)}
                placeholder="150"
                className="h-8 text-xs font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddCommissionModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
            >
              Save Commission Rule
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 12. MODAL: ADD LEDGER                                     */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddLedgerModal}
        onClose={() => setShowAddLedgerModal(false)}
        title="ADD PURCHASE LEDGER"
      >
        <form onSubmit={handleSaveNewLedger} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ledger Title <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={ledgerModalName}
                onChange={(e) => setLedgerModalName(e.target.value)}
                placeholder="e.g. Calicut Blasting Chemical Co"
                className="h-8 text-xs font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ledger Head
              </label>
              <select
                value={ledgerModalHead}
                onChange={(e) => setLedgerModalHead(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
              >
                {ledgerHeadsList.map((h) => (
                  <option key={h.id} value={h.name}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Account Code
              </label>
              <Input
                value={ledgerModalCode}
                onChange={(e) => setLedgerModalCode(e.target.value)}
                placeholder="RAW-005"
                className="h-8 text-xs font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Contact Phone
              </label>
              <Input
                value={ledgerModalPhone}
                onChange={(e) => setLedgerModalPhone(e.target.value)}
                placeholder="+91 98470 ..."
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Opening Balance (₹)
              </label>
              <Input
                type="number"
                value={ledgerModalBalance}
                onChange={(e) => setLedgerModalBalance(e.target.value)}
                placeholder="0"
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddLedgerModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
            >
              Save Ledger
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 13. MODAL: ADD LEDGER HEAD                                */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddLedgerHeadModal}
        onClose={() => setShowAddLedgerHeadModal(false)}
        title="ADD LEDGER HEAD"
      >
        <form onSubmit={handleSaveNewLedgerHead} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Head Title <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={headModalName}
                onChange={(e) => setHeadModalName(e.target.value)}
                placeholder="e.g. Quarry Machinery Spares"
                className="h-8 text-xs font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Head Group Type
              </label>
              <select
                value={headModalType}
                onChange={(e) =>
                  setHeadModalType(
                    e.target.value as 'DIRECT_EXPENSE' | 'RAW_MATERIAL' | 'LIABILITY' | 'EQUITY'
                  )
                }
                className="w-full h-8 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
              >
                <option value="RAW_MATERIAL">RAW MATERIAL</option>
                <option value="DIRECT_EXPENSE">DIRECT EXPENSE</option>
                <option value="LIABILITY">LIABILITY</option>
                <option value="EQUITY">EQUITY</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddLedgerHeadModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-4 text-xs font-bold bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm"
            >
              Save Ledger Head
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
