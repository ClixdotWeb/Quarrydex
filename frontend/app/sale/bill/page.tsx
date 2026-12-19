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
  ChevronsLeft,
  ChevronsRight,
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
  ChevronUp,
  Receipt,
  DollarSign,
  User,
  Scale,
  MapPin,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { formatCurrency, formatWeight } from '@/lib/formatters';

// ==========================================
// Types
// ==========================================
export type BillStatus = 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';

export interface SaleBillItem {
  id: string;
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  lastRate?: number;
  rate: number;
  amount: number;
}

export interface SaleBillRecord {
  id: string;
  billNo: string;
  timestamp: string;
  companyName: string;
  vehicleId: string;
  vehicleNumber: string;
  customerId: string;
  customerName: string;
  driverName: string;
  hasDriverRent: boolean;
  driverRentAmount: number;
  priceCategory: string; // 'Retail' | 'Wholesale'
  refNo?: string;
  items: SaleBillItem[];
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
  status: BillStatus;
}

export interface VehicleOption {
  id: string;
  number: string;
  driver: string;
  cft: number;
  customerId?: string;
  ownership: string;
}

// Initial Mock Vehicles
const INITIAL_VEHICLES: VehicleOption[] = [
  { id: 'v-01', number: 'KL 11 AC 766', driver: 'Manoj Kumar', cft: 92, customerId: 'c-01', ownership: 'Other' },
  { id: 'v-02', number: 'KL 11 AG 999', driver: 'Alas Driver', cft: 88, customerId: 'c-02', ownership: 'Other' },
  { id: 'v-03', number: 'KL 11 BM 6537', driver: 'Aji Tipper', cft: 138, customerId: 'c-03', ownership: 'Our' },
  { id: 'v-04', number: 'KL 01 AM 9438', driver: 'Sujith K.P.', cft: 80, customerId: 'c-01', ownership: 'Other' },
  { id: 'v-05', number: 'KL 01 BE 1016', driver: 'Rahim Khan', cft: 82, customerId: 'c-04', ownership: 'Other' },
];

// Initial Mock Customers
const INITIAL_CUSTOMERS = [
  { id: 'c-01', name: 'Metro Infrastructure Ltd', phone: '+91 98470 12345', place: 'Calicut', balance: 245000 },
  { id: 'c-02', name: 'Calicut Bypass Roadways', phone: '+91 98470 23456', place: 'Ramanattukara', balance: 184500 },
  { id: 'c-03', name: 'Sobha Developers Yard', phone: '+91 98470 34567', place: 'Kondotty', balance: 520000 },
  { id: 'c-04', name: 'Direct Cash Counter', phone: '+91 98470 00000', place: 'Local Counter', balance: 0 },
];

// Initial Mock Products
const INITIAL_PRODUCTS = [
  { id: 'p-01', name: '20mm Metal', defaultUnit: 'CFT', rate: 39.5, lastRate: 38.0 },
  { id: 'p-02', name: '12 Mm', defaultUnit: 'CFT', rate: 36.5, lastRate: 36.0 },
  { id: 'p-03', name: 'Dust', defaultUnit: 'CFT', rate: 28.0, lastRate: 27.5 },
  { id: 'p-04', name: 'GSB', defaultUnit: 'CFT', rate: 27.0, lastRate: 26.0 },
  { id: 'p-05', name: '40 Mm', defaultUnit: 'CFT', rate: 34.5, lastRate: 34.0 },
  { id: 'p-06', name: '6 MM', defaultUnit: 'CFT', rate: 30.5, lastRate: 30.0 },
  { id: 'p-07', name: 'Boulder', defaultUnit: 'CFT', rate: 35.0, lastRate: 35.0 },
  { id: 'p-08', name: 'Quarry Waste', defaultUnit: 'CFT', rate: 18.5, lastRate: 18.0 },
  { id: 'p-09', name: 'Soiling', defaultUnit: 'CFT', rate: 18.0, lastRate: 17.5 },
];

// Initial Mock Bills
const INITIAL_BILLS: SaleBillRecord[] = [
  {
    id: 'sb-1042',
    billNo: 'SB-1042',
    timestamp: '12-09-2026 18:45:12',
    companyName: 'BETA GRANITES',
    vehicleId: 'v-01',
    vehicleNumber: 'KL 11 AC 766',
    customerId: 'c-01',
    customerName: 'Metro Infrastructure Ltd',
    driverName: 'Manoj Kumar',
    hasDriverRent: true,
    driverRentAmount: 250,
    priceCategory: 'Retail',
    items: [
      {
        id: 'item-1',
        productId: 'p-01',
        productName: '20mm Metal',
        unit: 'CFT',
        quantity: 92,
        rate: 39.5,
        lastRate: 38.0,
        amount: 3634,
      },
    ],
    freightAmount: 0,
    roundAmount: 0,
    netAmount: 3634,
    paidCash: 3634,
    paidBank: 0,
    bankName: 'KGB',
    balanceAmount: 0,
    partyTotalBalance: 245000,
    donationAmount: 0,
    paperSize: 'Thermal 3" (80mm)',
    status: 'ACTIVE',
  },
  {
    id: 'sb-1041',
    billNo: 'SB-1041',
    timestamp: '12-09-2026 17:30:20',
    companyName: 'BETA GRANITES',
    vehicleId: 'v-02',
    vehicleNumber: 'KL 11 AG 999',
    customerId: 'c-02',
    customerName: 'Calicut Bypass Roadways',
    driverName: 'Alas Driver',
    hasDriverRent: false,
    driverRentAmount: 0,
    priceCategory: 'Retail',
    items: [
      {
        id: 'item-1',
        productId: 'p-03',
        productName: 'Dust',
        unit: 'CFT',
        quantity: 88,
        rate: 28.0,
        lastRate: 27.5,
        amount: 2464,
      },
    ],
    freightAmount: 0,
    roundAmount: 0,
    netAmount: 2464,
    paidCash: 0,
    paidBank: 2464,
    bankName: 'HDFC Bank',
    balanceAmount: 0,
    partyTotalBalance: 184500,
    donationAmount: 0,
    paperSize: 'Thermal 3" (80mm)',
    status: 'ACTIVE',
  },
  {
    id: 'sb-1040',
    billNo: 'SB-1040',
    timestamp: '12-09-2026 16:15:05',
    companyName: 'BETA GRANITES',
    vehicleId: 'v-03',
    vehicleNumber: 'KL 11 BM 6537',
    customerId: 'c-03',
    customerName: 'Sobha Developers Yard',
    driverName: 'Aji Tipper',
    hasDriverRent: true,
    driverRentAmount: 350,
    priceCategory: 'Retail',
    items: [
      {
        id: 'item-1',
        productId: 'p-02',
        productName: '12 Mm',
        unit: 'CFT',
        quantity: 138,
        rate: 36.5,
        lastRate: 36.0,
        amount: 5037,
      },
    ],
    freightAmount: 0,
    roundAmount: 0,
    netAmount: 5037,
    paidCash: 1000,
    paidBank: 0,
    bankName: 'KGB',
    balanceAmount: 4037,
    partyTotalBalance: 524037,
    donationAmount: 0,
    paperSize: 'Thermal 3" (80mm)',
    status: 'ACTIVE',
  },
];

// ==========================================
// Configs Types & Initial Datasets
// ==========================================
export interface PriceDetailItem {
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
  rRate1: number;
  rRate2: number;
}

export interface PriceCategoryItem {
  id: string;
  name: string;
  colorName: string;
  bgColor: string;
  textColor: string;
}

export interface FreightConfigItem {
  id: string;
  place: string;
  category: string;
  party: string;
  vehicle: string;
  minQty: number;
  rent: number;
  bata: number;
  wage: number;
}

export interface InvoiceBatchItem {
  id: string;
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

export interface LedgerMappingItem {
  id: string;
  purpose: string;
  accountName: string;
  accountGroup: string;
  type: 'Dr' | 'Cr';
}

const INITIAL_PRICE_DETAILS: PriceDetailItem[] = [
  { id: 'pd-1', code: '10', party: 'AJS', category: 'Retail', product: '12 Mm', minQty: '1 CFT', rate1: 36.5, rate2: 36.5, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 36.5, rRate2: 36.5 },
  { id: 'pd-2', code: '13', party: 'AJS', category: 'Retail', product: '20mmMetal', minQty: '1 CFT', rate1: 39.5, rate2: 39.5, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 39.5, rRate2: 39.5 },
  { id: 'pd-3', code: '14', party: 'AJS', category: 'Retail', product: '25 Mm', minQty: '1 CFT', rate1: 34.5, rate2: 34.5, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 34.5, rRate2: 34.5 },
  { id: 'pd-4', code: '11', party: 'AJS', category: 'Retail', product: '40 Mm', minQty: '1 CFT', rate1: 34.5, rate2: 34.5, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 34.5, rRate2: 34.5 },
  { id: 'pd-5', code: '12', party: 'AJS', category: 'Retail', product: '6 Mm', minQty: '1 CFT', rate1: 38.5, rate2: 38.5, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 38.5, rRate2: 38.5 },
  { id: 'pd-6', code: '11', party: 'AJS', category: 'Retail', product: 'Dust', minQty: '1 CFT', rate1: 28.0, rate2: 28.0, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 28.0, rRate2: 28.0 },
  { id: 'pd-7', code: '211', party: 'Armaan', category: 'Retail', product: '12 Mm', minQty: '1 CFT', rate1: 41.0, rate2: 41.0, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 41.0, rRate2: 41.0 },
  { id: 'pd-8', code: '238', party: 'Armaan', category: 'Retail', product: '20mmMetal', minQty: '1 CFT', rate1: 39.5, rate2: 39.5, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 39.5, rRate2: 39.5 },
  { id: 'pd-9', code: '231', party: 'Armaan', category: 'Retail', product: '25 Mm', minQty: '1 CFT', rate1: 39.0, rate2: 39.0, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 39.0, rRate2: 39.0 },
  { id: 'pd-10', code: '245', party: 'Metro Infrastructure Ltd', category: 'Retail', product: 'Dust', minQty: '1 CFT', rate1: 27.5, rate2: 27.5, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 27.5, rRate2: 27.5 },
  { id: 'pd-11', code: '246', party: 'Calicut Bypass Roadways', category: 'Wholesale', product: 'GSB', minQty: '1 CFT', rate1: 26.0, rate2: 26.0, hsnCode: '2517', tax: '5%', relation: '1 CFT = 1 CFT', rMinQty: '1 CFT', rRate1: 26.0, rRate2: 26.0 },
];

const INITIAL_PRICE_CATEGORIES: PriceCategoryItem[] = [
  { id: 'cat-1', name: 'Retail', colorName: 'lightsalmon', bgColor: '#FFA07A', textColor: '#5c1d11' },
  { id: 'cat-2', name: 'Wholesale', colorName: 'khaki', bgColor: '#F0E68C', textColor: '#4d4300' },
];

const INITIAL_FREIGHT_CONFIGS: FreightConfigItem[] = [
  { id: 'fc-1', place: 'Calicut Bypass', category: 'Highway', party: 'Latheef', vehicle: 'KL 10 AR 7706', minQty: 0, rent: 1800, bata: 0, wage: 0 },
  { id: 'fc-2', place: 'Kondotty Quarry Site', category: 'Local', party: 'Metro Infrastructure Ltd', vehicle: 'KL 11 AC 766', minQty: 100, rent: 2200, bata: 50, wage: 0 },
  { id: 'fc-3', place: 'Ramanattukara Junction', category: 'General', party: 'Calicut Bypass Roadways', vehicle: 'KL 11 AG 999', minQty: 0, rent: 1500, bata: 0, wage: 0 },
];

const INITIAL_INVOICE_BATCHES: InvoiceBatchItem[] = [
  { id: 'ib-1', date: '01-05-2022', firmGst: 'BETA GRANITES', name: 'Sale Start Up', tax: 'Yes', gstType: 'Regular B2B', stateType: 'Kerala (Intra-State)', startNo: 1, prefix: 'SB/22-23/', suffix: '' },
  { id: 'ib-2', date: '01-05-2022', firmGst: 'BETA GRANITES', name: 'Sale Start Up', tax: 'No', gstType: 'Non-GST Retail', stateType: 'Local Counter', startNo: 1, prefix: 'RET/', suffix: '' },
];

const INITIAL_LEDGER_MAPPINGS: LedgerMappingItem[] = [
  { id: 'lm-1', purpose: 'Aggregate Sales Income', accountName: 'Sales - Aggregates & Crushed Metal', accountGroup: 'Sales Accounts', type: 'Cr' },
  { id: 'lm-2', purpose: 'Cash Counter Collections', accountName: 'Cash at Weighbridge Counter', accountGroup: 'Cash-in-hand', type: 'Dr' },
  { id: 'lm-3', purpose: 'Bank Remittance Account', accountName: 'Kerala Gramin Bank (KGB) - A/c 4012', accountGroup: 'Bank Accounts', type: 'Dr' },
  { id: 'lm-4', purpose: 'Freight & Cartage Recovery', accountName: 'Freight Charges Income', accountGroup: 'Direct Income', type: 'Cr' },
  { id: 'lm-5', purpose: 'Round Off Discrepancy', accountName: 'Round Off Differences', accountGroup: 'Indirect Expense/Income', type: 'Cr' },
  { id: 'lm-6', purpose: 'CGST Output (2.5%)', accountName: 'Duties & Taxes - CGST Output 2.5%', accountGroup: 'Duties & Taxes', type: 'Cr' },
  { id: 'lm-7', purpose: 'SGST Output (2.5%)', accountName: 'Duties & Taxes - SGST Output 2.5%', accountGroup: 'Duties & Taxes', type: 'Cr' },
  { id: 'lm-8', purpose: 'Welfare / Charity Cess', accountName: 'Local Welfare Fund Collection', accountGroup: 'Current Liabilities', type: 'Cr' },
];

export interface LedgerItem {
  id: string;
  head: string;
  name: string;
  isSystem?: boolean;
}

export interface LedgerHeadItem {
  id: string;
  name: string;
  isSystem?: boolean;
}

const INITIAL_LEDGERS: LedgerItem[] = [
  { id: 'l-1', head: '', name: 'Ali Water Service', isSystem: false },
  { id: 'l-2', head: '', name: 'Bank Charge', isSystem: true },
  { id: 'l-3', head: '', name: 'Bank Deposit', isSystem: true },
  { id: 'l-4', head: '', name: 'Bank Interest', isSystem: true },
  { id: 'l-5', head: '', name: 'Bank Opening', isSystem: true },
  { id: 'l-6', head: '', name: 'Bank Receipt', isSystem: false },
  { id: 'l-7', head: '', name: 'Bank Withdrawal', isSystem: true },
  { id: 'l-8', head: '', name: 'Car Exp', isSystem: false },
  { id: 'l-9', head: '', name: 'Cash Receipt', isSystem: false },
  { id: 'l-10', head: 'Maintenance', name: 'Equipment Grease & Lubes', isSystem: false },
  { id: 'l-11', head: 'Machine Rent', name: 'JCB 3DX Excavator Rent', isSystem: true },
  { id: 'l-12', head: 'Bata', name: 'Tipper Driver Local Bata', isSystem: true },
];

const INITIAL_LEDGER_HEADS: LedgerHeadItem[] = [
  { id: 'lh-1', name: 'Bata', isSystem: true },
  { id: 'lh-2', name: 'Commissions', isSystem: true },
  { id: 'lh-3', name: 'Fixed Assets', isSystem: true },
  { id: 'lh-4', name: 'General Inc/Exp', isSystem: true },
  { id: 'lh-5', name: 'Investments', isSystem: true },
  { id: 'lh-6', name: 'Machine Rent', isSystem: true },
  { id: 'lh-7', name: 'Maintenance', isSystem: true },
  { id: 'lh-8', name: 'Profit Share', isSystem: true },
  { id: 'lh-9', name: 'Purchase', isSystem: true },
  { id: 'lh-10', name: 'Sales Income', isSystem: true },
  { id: 'lh-11', name: 'Direct Quarry Expenses', isSystem: true },
];

export default function SaleBillPage() {
  const { toast } = useToast();

  // Active top tab: 'Add' (Default for fast billing!) | 'List' | 'Configs'
  const [activeTab, setActiveTab] = useState<'Add' | 'List' | 'Configs'>('Add');

  // Master Data
  const [bills, setBills] = useState<SaleBillRecord[]>(INITIAL_BILLS);
  const [vehicles, setVehicles] = useState<VehicleOption[]>(INITIAL_VEHICLES);
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [products] = useState(INITIAL_PRODUCTS);

  // ==========================================
  // CONFIGS STATE (Prices, Freights, Invoice, Ledgers)
  // ==========================================
  const [configSubTab, setConfigSubTab] = useState<'Prices' | 'Freights' | 'Invoice' | 'Ledgers'>('Prices');
  const [priceTertiaryTab, setPriceTertiaryTab] = useState<'Prices' | 'Price Category'>('Prices');

  const [priceDetails, setPriceDetails] = useState<PriceDetailItem[]>(INITIAL_PRICE_DETAILS);
  const [priceCategories, setPriceCategories] = useState<PriceCategoryItem[]>(INITIAL_PRICE_CATEGORIES);
  const [freightConfigs, setFreightConfigs] = useState<FreightConfigItem[]>(INITIAL_FREIGHT_CONFIGS);
  const [invoiceBatches, setInvoiceBatches] = useState<InvoiceBatchItem[]>(INITIAL_INVOICE_BATCHES);
  const [ledgerMappings, setLedgerMappings] = useState<LedgerMappingItem[]>(INITIAL_LEDGER_MAPPINGS);

  // Search & Filter state for Configs
  const [priceSearchQuery, setPriceSearchQuery] = useState('');
  const [priceCategoryFilter, setPriceCategoryFilter] = useState('ALL');
  const [pricePartyFilter, setPricePartyFilter] = useState('ALL');
  const [freightSearchQuery, setFreightSearchQuery] = useState('');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');

  // Modals for Configs
  const [showAddPriceModal, setShowAddPriceModal] = useState(false);
  const [newPriceParty, setNewPriceParty] = useState('');
  const [newPriceCategory, setNewPriceCategory] = useState('Retail');
  const [newPriceProduct, setNewPriceProduct] = useState('12 Mm');
  const [newPriceMinQty, setNewPriceMinQty] = useState('1 CFT');
  const [newPriceRate1, setNewPriceRate1] = useState('36.5');
  const [newPriceRate2, setNewPriceRate2] = useState('36.5');

  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('lightsalmon');

  const [showAddFreightConfigModal, setShowAddFreightConfigModal] = useState(false);
  const [newFreightPlace, setNewFreightPlace] = useState('');
  const [newFreightCategory, setNewFreightCategory] = useState('General');
  const [newFreightParty, setNewFreightParty] = useState('');
  const [newFreightVehicle, setNewFreightVehicle] = useState('');
  const [newFreightMinQty, setNewFreightMinQty] = useState('0');
  const [newFreightRent, setNewFreightRent] = useState('1800');
  const [newFreightBata, setNewFreightBata] = useState('0');
  const [newFreightWage, setNewFreightWage] = useState('0');

  const [showAddInvoiceBatchModal, setShowAddInvoiceBatchModal] = useState(false);
  const [newBatchDate, setNewBatchDate] = useState('01-05-2022');
  const [newBatchFirmGst, setNewBatchFirmGst] = useState('BETA GRANITES');
  const [newBatchName, setNewBatchName] = useState('Sale Start Up');
  const [newBatchTax, setNewBatchTax] = useState<'Yes' | 'No'>('Yes');
  const [newBatchGstType, setNewBatchGstType] = useState('Regular B2B');
  const [newBatchStateType, setNewBatchStateType] = useState('Kerala (Intra-State)');
  const [newBatchStartNo, setNewBatchStartNo] = useState('1');
  const [newBatchPrefix, setNewBatchPrefix] = useState('SB/26-27/');
  const [newBatchSuffix, setNewBatchSuffix] = useState('');

  // Ledgers and Ledger Heads State (Split View - Screenshot 1)
  const [ledgersList, setLedgersList] = useState<LedgerItem[]>(INITIAL_LEDGERS);
  const [ledgerHeadsList, setLedgerHeadsList] = useState<LedgerHeadItem[]>(INITIAL_LEDGER_HEADS);
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState('');
  const [ledgerHeadSearchQuery, setLedgerHeadSearchQuery] = useState('');
  const [showAddLedgerModal, setShowAddLedgerModal] = useState(false);
  const [showAddLedgerHeadModal, setShowAddLedgerHeadModal] = useState(false);
  const [newLedgerName, setNewLedgerName] = useState('');
  const [newLedgerHead, setNewLedgerHead] = useState('Maintenance');
  const [newLedgerHeadName, setNewLedgerHeadName] = useState('');

  // Local Data Menu (Screenshot 2)
  const [showLocalDataMenu, setShowLocalDataMenu] = useState(false);
  const [localProductsCached, setLocalProductsCached] = useState(true);
  const [localPricesCached, setLocalPricesCached] = useState(true);

  // Live Clock for timestamp badge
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

  // BILL FORM STATE (Screenshot 1)
  const [currentBillNum, setCurrentBillNum] = useState(1043);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [driverNameInput, setDriverNameInput] = useState('');
  const [hasDriverRent, setHasDriverRent] = useState(true);
  const [driverRentAmount, setDriverRentAmount] = useState('250');
  const [priceCategory, setPriceCategory] = useState('Retail');
  const [refNoInput, setRefNoInput] = useState('');

  // Items in current bill
  const [billItems, setBillItems] = useState<SaleBillItem[]>([
    {
      id: 'item-1',
      productId: INITIAL_PRODUCTS[0].id,
      productName: INITIAL_PRODUCTS[0].name,
      unit: INITIAL_PRODUCTS[0].defaultUnit,
      quantity: 92,
      lastRate: INITIAL_PRODUCTS[0].lastRate,
      rate: INITIAL_PRODUCTS[0].rate,
      amount: 92 * INITIAL_PRODUCTS[0].rate,
    },
  ]);

  // Payment and deductions
  const [freightInput, setFreightInput] = useState('0');
  const [roundInput, setRoundInput] = useState('0');
  const [paidCashInput, setPaidCashInput] = useState('');
  const [paidBankInput, setPaidBankInput] = useState('');
  const [selectedBank, setSelectedBank] = useState('KGB');
  const [donationInput, setDonationInput] = useState('');
  const [paperSize, setPaperSize] = useState('Thermal 3" (80mm)');
  const [remark1Input, setRemark1Input] = useState('');
  const [remark2Input, setRemark2Input] = useState('');

  // LIST TAB STATE (Screenshot 4 & 5)
  const [searchQuery, setSearchQuery] = useState('');
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [showOnlyToday, setShowOnlyToday] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Dropdown menus in List Tab (Screenshot 4 & 5)
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [copyOriginal, setCopyOriginal] = useState(true);
  const [copyDuplicate, setCopyDuplicate] = useState(false);
  const [copyTriplicate, setCopyTriplicate] = useState(false);
  const [copyGatePass, setCopyGatePass] = useState(false);

  // PRINT PREVIEW MODAL
  const [printBillData, setPrintBillData] = useState<SaleBillRecord | null>(null);

  // QUICK ADD VEHICLE MODAL (Screenshot 2)
  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const [vehModalNumber, setVehModalNumber] = useState('');
  const [vehModalOwnership, setVehModalOwnership] = useState<'Our' | 'Other'>('Other');
  const [vehModalCustomer, setVehModalCustomer] = useState('');
  const [vehModalDriver, setVehModalDriver] = useState('');
  const [vehModalCft, setVehModalCft] = useState('92');
  const [vehModalAutoClose, setVehModalAutoClose] = useState(true);

  // QUICK ADD FREIGHT MODAL (Screenshot 3)
  const [showAddFreightModal, setShowAddFreightModal] = useState(false);
  const [freightModalPlace, setFreightModalPlace] = useState('');
  const [freightModalRate, setFreightModalRate] = useState('500');
  const [freightModalBata, setFreightModalBata] = useState('100');

  // Input refs for keyboard shortcuts
  const vehicleSelectRef = useRef<HTMLSelectElement>(null);
  const customerSelectRef = useRef<HTMLSelectElement>(null);
  const paidCashRef = useRef<HTMLInputElement>(null);

  // Calculations for Net Amount and Balance
  const itemsTotal = useMemo(() => {
    return billItems.reduce((acc, item) => acc + item.amount, 0);
  }, [billItems]);

  const netAmount = useMemo(() => {
    const freight = parseFloat(freightInput) || 0;
    const round = parseFloat(roundInput) || 0;
    const donation = parseFloat(donationInput) || 0;
    return Math.max(0, itemsTotal + freight + round + donation);
  }, [itemsTotal, freightInput, roundInput, donationInput]);

  const balanceAmount = useMemo(() => {
    const cash = parseFloat(paidCashInput) || 0;
    const bank = parseFloat(paidBankInput) || 0;
    return Math.max(0, netAmount - (cash + bank));
  }, [netAmount, paidCashInput, paidBankInput]);

  // Selected Customer party balance
  const currentCustomerBalance = useMemo(() => {
    const cust = customers.find((c) => c.id === selectedCustomerId);
    return cust ? cust.balance + balanceAmount : balanceAmount;
  }, [customers, selectedCustomerId, balanceAmount]);

  // Handle vehicle selection with auto-fill
  const handleVehicleChange = (vehId: string) => {
    setSelectedVehicleId(vehId);
    const veh = vehicles.find((v) => v.id === vehId);
    if (veh) {
      setDriverNameInput(veh.driver);
      if (veh.customerId) {
        setSelectedCustomerId(veh.customerId);
      }
      // Update item quantity to vehicle CFT if single item
      if (billItems.length === 1 && veh.cft > 0) {
        setBillItems((prev) =>
          prev.map((it, idx) =>
            idx === 0 ? { ...it, quantity: veh.cft, amount: veh.cft * it.rate } : it
          )
        );
      }
    }
  };

  // Keyboard Shortcuts (Alt+V, Alt+P, Alt+C, Alt+R, Alt+S)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        vehicleSelectRef.current?.focus();
      } else if (e.altKey && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        customerSelectRef.current?.focus();
      } else if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        paidCashRef.current?.focus();
      } else if (e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        // Auto round to nearest rupee
        const currentTotal = itemsTotal + (parseFloat(freightInput) || 0);
        const rounded = Math.round(currentTotal);
        setRoundInput((rounded - currentTotal).toFixed(2));
      } else if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (activeTab === 'Add') {
          handleSaveBill();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, itemsTotal, freightInput, selectedVehicleId, selectedCustomerId, billItems]);

  // Update item in table
  const handleUpdateItem = (
    index: number,
    field: 'productId' | 'quantity' | 'rate' | 'unit',
    value: any
  ) => {
    setBillItems((prev) => {
      const copy = [...prev];
      const target = { ...copy[index] };

      if (field === 'productId') {
        const prod = products.find((p) => p.id === value);
        if (prod) {
          target.productId = prod.id;
          target.productName = prod.name;
          target.unit = prod.defaultUnit;
          target.rate = prod.rate;
          target.lastRate = prod.lastRate;
          target.amount = target.quantity * prod.rate;
        }
      } else if (field === 'quantity') {
        const qty = parseFloat(value) || 0;
        target.quantity = qty;
        target.amount = qty * target.rate;
      } else if (field === 'rate') {
        const r = parseFloat(value) || 0;
        target.rate = r;
        target.amount = target.quantity * r;
      } else if (field === 'unit') {
        target.unit = value;
      }

      copy[index] = target;
      return copy;
    });
  };

  // Add new product item line
  const handleAddProductLine = () => {
    const defaultProd = products[0];
    setBillItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        productId: defaultProd.id,
        productName: defaultProd.name,
        unit: defaultProd.defaultUnit,
        quantity: 100,
        rate: defaultProd.rate,
        lastRate: defaultProd.lastRate,
        amount: 100 * defaultProd.rate,
      },
    ]);
  };

  // Remove product item line
  const handleRemoveItem = (index: number) => {
    if (billItems.length <= 1) {
      toast('At least one item is required', 'error');
      return;
    }
    setBillItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Reset Bill Form
  const handleResetBill = () => {
    setSelectedVehicleId('');
    setSelectedCustomerId('');
    setDriverNameInput('');
    setHasDriverRent(false);
    setDriverRentAmount('0');
    setRefNoInput('');
    setFreightInput('0');
    setRoundInput('0');
    setPaidCashInput('');
    setPaidBankInput('');
    setDonationInput('');
    setRemark1Input('');
    setRemark2Input('');
    setBillItems([
      {
        id: 'item-1',
        productId: products[0].id,
        productName: products[0].name,
        unit: products[0].defaultUnit,
        quantity: 92,
        rate: products[0].rate,
        lastRate: products[0].lastRate,
        amount: 92 * products[0].rate,
      },
    ]);
    toast('Billing form reset', 'info');
  };

  // Save Sale Bill
  const handleSaveBill = () => {
    if (!selectedVehicleId) {
      toast('Please select a vehicle (Alt+V)', 'error');
      return;
    }
    if (!selectedCustomerId) {
      toast('Please select a customer (Alt+P)', 'error');
      return;
    }

    const veh = vehicles.find((v) => v.id === selectedVehicleId);
    const cust = customers.find((c) => c.id === selectedCustomerId);

    const newBill: SaleBillRecord = {
      id: `sb-${currentBillNum}`,
      billNo: `SB-${currentBillNum}`,
      timestamp: currentClock || '12-09-2026 18:56:47',
      companyName: 'BETA GRANITES',
      vehicleId: selectedVehicleId,
      vehicleNumber: veh?.number || 'KL 11 AC 766',
      customerId: selectedCustomerId,
      customerName: cust?.name || 'Direct Customer',
      driverName: driverNameInput || veh?.driver || 'Unassigned',
      hasDriverRent,
      driverRentAmount: parseFloat(driverRentAmount) || 0,
      priceCategory,
      refNo: refNoInput || undefined,
      items: billItems,
      freightAmount: parseFloat(freightInput) || 0,
      roundAmount: parseFloat(roundInput) || 0,
      netAmount,
      paidCash: parseFloat(paidCashInput) || 0,
      paidBank: parseFloat(paidBankInput) || 0,
      bankName: selectedBank,
      balanceAmount,
      partyTotalBalance: currentCustomerBalance,
      donationAmount: parseFloat(donationInput) || 0,
      paperSize,
      remark1: remark1Input || undefined,
      remark2: remark2Input || undefined,
      status: 'ACTIVE',
    };

    setBills((prev) => [newBill, ...prev]);
    setCurrentBillNum((prev) => prev + 1);

    toast(`Sale Bill #${newBill.billNo} generated successfully!`, 'success');

    // Automatically show Print Preview
    setPrintBillData(newBill);

    // Reset for next rapid billing
    handleResetBill();
  };

  // Save Quick Vehicle from Modal (Screenshot 2)
  const handleSaveQuickVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehModalNumber.trim()) {
      toast('Vehicle number is required', 'error');
      return;
    }

    const newVeh = {
      id: `v-${Date.now()}`,
      number: vehModalNumber.trim().toUpperCase(),
      driver: vehModalDriver || 'Driver',
      cft: parseFloat(vehModalCft) || 92,
      customerId: vehModalCustomer || undefined,
      ownership: vehModalOwnership,
    };

    setVehicles((prev) => [newVeh, ...prev]);
    setSelectedVehicleId(newVeh.id);
    setDriverNameInput(newVeh.driver);
    if (newVeh.customerId) setSelectedCustomerId(newVeh.customerId);

    toast(`Vehicle ${newVeh.number} added and selected`, 'success');

    if (vehModalAutoClose) {
      setShowAddVehicleModal(false);
      setVehModalNumber('');
    }
  };

  // Filtered Bills for List tab
  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchBill = b.billNo.toLowerCase().includes(q);
        const matchVeh = b.vehicleNumber.toLowerCase().includes(q);
        const matchCust = b.customerName.toLowerCase().includes(q);
        const matchDriver = b.driverName.toLowerCase().includes(q);
        if (!matchBill && !matchVeh && !matchCust && !matchDriver) {
          return false;
        }
      }

      if (showOnlyToday) {
        // Mock today match
        return b.timestamp.includes('12-09-2026');
      }

      return true;
    });
  }, [bills, searchQuery, showOnlyToday]);

  const totalRecords = filteredBills.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedBills = useMemo(() => {
    return filteredBills.slice(startIndex, startIndex + pageSize);
  }, [filteredBills, startIndex, pageSize]);

  // Bulk Status Update (Screenshot 4)
  const handleBulkStatus = (status: BillStatus) => {
    if (selectedBillIds.length === 0) {
      toast('Please select at least one bill', 'error');
      return;
    }
    setBills((prev) =>
      prev.map((b) => (selectedBillIds.includes(b.id) ? { ...b, status } : b))
    );
    toast(`Updated status to ${status} for ${selectedBillIds.length} bills`, 'success');
    setShowStatusMenu(false);
  };

  // Bulk Delete (Screenshot 5)
  const handleBulkDelete = () => {
    if (selectedBillIds.length === 0) {
      toast('Please select at least one bill', 'error');
      return;
    }
    if (confirm(`Delete ${selectedBillIds.length} selected bills?`)) {
      setBills((prev) => prev.filter((b) => !selectedBillIds.includes(b.id)));
      setSelectedBillIds([]);
      toast('Bills deleted successfully', 'info');
      setShowActionMenu(false);
    }
  };

  // ==========================================
  // CONFIGS TAB HANDLERS & COMPUTED LISTS
  // ==========================================
  const handleSavePriceDetail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPriceParty.trim()) {
      toast('Party name is required', 'error');
      return;
    }
    const r1 = parseFloat(newPriceRate1) || 0;
    const r2 = parseFloat(newPriceRate2) || r1;
    const newItem: PriceDetailItem = {
      id: `pd-${Date.now()}`,
      code: String(Math.floor(10 + Math.random() * 900)),
      party: newPriceParty.trim(),
      category: newPriceCategory,
      product: newPriceProduct,
      minQty: newPriceMinQty,
      rate1: r1,
      rate2: r2,
      hsnCode: '2517',
      tax: '5%',
      relation: `${newPriceMinQty} = ${newPriceMinQty}`,
      rMinQty: newPriceMinQty,
      rRate1: r1,
      rRate2: r2,
    };
    setPriceDetails((prev) => [newItem, ...prev]);
    toast(`Price rule for ${newItem.party} - ${newItem.product} added`, 'success');
    setShowAddPriceModal(false);
    setNewPriceParty('');
  };

  const handleDeletePriceDetail = (id: string) => {
    setPriceDetails((prev) => prev.filter((item) => item.id !== id));
    toast('Price rule deleted', 'info');
  };

  const handleSavePriceCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      toast('Category name is required', 'error');
      return;
    }
    const colorMap: Record<string, { bg: string; text: string }> = {
      lightsalmon: { bg: '#FFA07A', text: '#5c1d11' },
      khaki: { bg: '#F0E68C', text: '#4d4300' },
      lightblue: { bg: '#ADD8E6', text: '#0e3a47' },
      lightgreen: { bg: '#90EE90', text: '#0e4a0e' },
      plum: { bg: '#DDA0DD', text: '#4a154a' },
    };
    const c = colorMap[newCategoryColor] || { bg: '#FFA07A', text: '#5c1d11' };
    const newCat: PriceCategoryItem = {
      id: `cat-${Date.now()}`,
      name: newCategoryName.trim(),
      colorName: newCategoryColor,
      bgColor: c.bg,
      textColor: c.text,
    };
    setPriceCategories((prev) => [...prev, newCat]);
    toast(`Price category ${newCat.name} created`, 'success');
    setShowAddCategoryModal(false);
    setNewCategoryName('');
  };

  const handleDeletePriceCategory = (id: string) => {
    if (priceCategories.length <= 1) {
      toast('At least one price category must be kept', 'error');
      return;
    }
    setPriceCategories((prev) => prev.filter((c) => c.id !== id));
    toast('Price category removed', 'info');
  };

  const handleSaveFreightConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFreightPlace.trim() && !newFreightParty.trim()) {
      toast('Please enter a Place or Party name', 'error');
      return;
    }
    const newFc: FreightConfigItem = {
      id: `fc-${Date.now()}`,
      place: newFreightPlace.trim() || 'General Route',
      category: newFreightCategory,
      party: newFreightParty.trim() || 'All Parties',
      vehicle: newFreightVehicle.trim() || 'Any Vehicle',
      minQty: parseFloat(newFreightMinQty) || 0,
      rent: parseFloat(newFreightRent) || 0,
      bata: parseFloat(newFreightBata) || 0,
      wage: parseFloat(newFreightWage) || 0,
    };
    setFreightConfigs((prev) => [newFc, ...prev]);
    toast(`Freight rule for ${newFc.place} saved`, 'success');
    setShowAddFreightConfigModal(false);
    setNewFreightPlace('');
  };

  const handleAdjustFreightRent = (id: string, delta: number) => {
    setFreightConfigs((prev) =>
      prev.map((fc) => (fc.id === id ? { ...fc, rent: Math.max(0, fc.rent + delta) } : fc))
    );
  };

  const handleDeleteFreightConfig = (id: string) => {
    setFreightConfigs((prev) => prev.filter((fc) => fc.id !== id));
    toast('Freight configuration removed', 'info');
  };

  const handleSaveInvoiceBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchName.trim()) {
      toast('Batch name is required', 'error');
      return;
    }
    const newIb: InvoiceBatchItem = {
      id: `ib-${Date.now()}`,
      date: newBatchDate,
      firmGst: newBatchFirmGst,
      name: newBatchName.trim(),
      tax: newBatchTax,
      gstType: newBatchGstType,
      stateType: newBatchStateType,
      startNo: parseInt(newBatchStartNo, 10) || 1,
      prefix: newBatchPrefix,
      suffix: newBatchSuffix,
    };
    setInvoiceBatches((prev) => [...prev, newIb]);
    toast(`Invoice batch ${newIb.name} configured`, 'success');
    setShowAddInvoiceBatchModal(false);
  };

  const handleDeleteInvoiceBatch = (id: string) => {
    setInvoiceBatches((prev) => prev.filter((ib) => ib.id !== id));
    toast('Invoice batch removed', 'info');
  };

  // Filtered Price Details
  const filteredPrices = useMemo(() => {
    return priceDetails.filter((item) => {
      if (priceCategoryFilter !== 'ALL' && item.category !== priceCategoryFilter) {
        return false;
      }
      if (pricePartyFilter !== 'ALL' && item.party !== pricePartyFilter) {
        return false;
      }
      if (priceSearchQuery.trim()) {
        const q = priceSearchQuery.toLowerCase().trim();
        const matchParty = item.party.toLowerCase().includes(q);
        const matchProduct = item.product.toLowerCase().includes(q);
        const matchCode = item.code.includes(q);
        if (!matchParty && !matchProduct && !matchCode) return false;
      }
      return true;
    });
  }, [priceDetails, priceCategoryFilter, pricePartyFilter, priceSearchQuery]);

  // Filtered Freights
  const filteredFreights = useMemo(() => {
    return freightConfigs.filter((item) => {
      if (!freightSearchQuery.trim()) return true;
      const q = freightSearchQuery.toLowerCase().trim();
      return (
        item.place.toLowerCase().includes(q) ||
        item.party.toLowerCase().includes(q) ||
        item.vehicle.toLowerCase().includes(q)
      );
    });
  }, [freightConfigs, freightSearchQuery]);

  // Filtered Invoice Batches
  const filteredInvoiceBatches = useMemo(() => {
    return invoiceBatches.filter((item) => {
      if (!invoiceSearchQuery.trim()) return true;
      const q = invoiceSearchQuery.toLowerCase().trim();
      return (
        item.name.toLowerCase().includes(q) ||
        item.firmGst.toLowerCase().includes(q) ||
        item.prefix.toLowerCase().includes(q)
      );
    });
  }, [invoiceBatches, invoiceSearchQuery]);

  // Ledgers Handlers (Screenshot 1 Match)
  const handleSaveLedger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLedgerName.trim()) {
      toast('Ledger name is required', 'error');
      return;
    }
    const item: LedgerItem = {
      id: `l-${Date.now()}`,
      name: newLedgerName.trim(),
      head: newLedgerHead,
      isSystem: false,
    };
    setLedgersList((prev) => [item, ...prev]);
    toast(`Ledger ${item.name} created successfully`, 'success');
    setShowAddLedgerModal(false);
    setNewLedgerName('');
  };

  const handleDeleteLedger = (id: string) => {
    setLedgersList((prev) => prev.filter((l) => l.id !== id));
    toast('Ledger removed', 'info');
  };

  const handleSaveLedgerHead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLedgerHeadName.trim()) {
      toast('Ledger Head name is required', 'error');
      return;
    }
    const item: LedgerHeadItem = {
      id: `lh-${Date.now()}`,
      name: newLedgerHeadName.trim(),
      isSystem: false,
    };
    setLedgerHeadsList((prev) => [...prev, item]);
    toast(`Ledger Head ${item.name} created`, 'success');
    setShowAddLedgerHeadModal(false);
    setNewLedgerHeadName('');
  };

  const handleDeleteLedgerHead = (id: string) => {
    setLedgerHeadsList((prev) => prev.filter((lh) => lh.id !== id));
    toast('Ledger Head removed', 'info');
  };

  const filteredLedgers = useMemo(() => {
    if (!ledgerSearchQuery.trim()) return ledgersList;
    const q = ledgerSearchQuery.toLowerCase().trim();
    return ledgersList.filter(
      (l) => l.name.toLowerCase().includes(q) || l.head.toLowerCase().includes(q)
    );
  }, [ledgersList, ledgerSearchQuery]);

  const filteredLedgerHeads = useMemo(() => {
    if (!ledgerHeadSearchQuery.trim()) return ledgerHeadsList;
    const q = ledgerHeadSearchQuery.toLowerCase().trim();
    return ledgerHeadsList.filter((lh) => lh.name.toLowerCase().includes(q));
  }, [ledgerHeadsList, ledgerHeadSearchQuery]);

  return (
    <div className="space-y-3 pb-12">
      {/* ========================================================= */}
      {/* 1. TOP BAR: TABS (Add | List | Configs) & Local Data      */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-2">
        {/* Left: Tabs */}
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

          {/* Local Data Interactive Dropdown (Screenshot 2 Match) */}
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
              <div className="absolute left-0 mt-1 w-48 bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl shadow-xl z-50 py-1.5 overflow-hidden text-xs animate-in fade-in zoom-in-95 duration-100">
                <div
                  onClick={() => toast('Products offline dataset cached (9 products)', 'info')}
                  className="px-3 py-1.5 flex items-center justify-between text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Products</span>
                  </div>
                  <div className="flex items-center gap-1 text-zinc-400">
                    <span title="Inspect Products Cache">
                      <Search className="h-3 w-3 hover:text-zinc-800 dark:hover:text-white" />
                    </span>
                    <span title="List Cache">
                      <Layers className="h-3 w-3 hover:text-zinc-800 dark:hover:text-white" />
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => toast('Prices offline dataset cached (11 price rules)', 'info')}
                  className="px-3 py-1.5 flex items-center justify-between text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Prices</span>
                  </div>
                  <div className="flex items-center gap-1 text-zinc-400">
                    <span title="Inspect Prices Cache">
                      <Search className="h-3 w-3 hover:text-zinc-800 dark:hover:text-white" />
                    </span>
                    <span title="List Cache">
                      <Layers className="h-3 w-3 hover:text-zinc-800 dark:hover:text-white" />
                    </span>
                  </div>
                </div>

                <div className="border-t border-black/[0.06] dark:border-white/[0.06] mt-1 pt-1.5 px-2 pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLocalDataMenu(false);
                      toast('Local offline cache cleared and reloaded from server', 'info');
                    }}
                    className="w-full py-1 px-3 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white text-center transition-colors shadow-sm"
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
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-black/[0.04] dark:border-white/[0.06] text-xs font-bold text-zinc-700 dark:text-zinc-300">
            <Receipt className="h-3.5 w-3.5 text-zinc-500" />
            <span className="uppercase text-[10px] tracking-wider">SALE BILL</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: ADD (MAIN BILLING TERMINAL - Screenshot 1 Match)*/}
      {/* ========================================================= */}
      {activeTab === 'Add' && (
        <div className="space-y-3">
          {/* TOP STRIP: Bill No Navigator, Clock, Company, Retail / Ref No */}
          <Card className="p-2.5 px-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Left: Bill No with < and > */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded-lg border border-emerald-600 dark:border-emerald-700 overflow-hidden bg-emerald-700 text-white font-bold font-mono">
                <button
                  type="button"
                  onClick={() => setCurrentBillNum((p) => Math.max(1001, p - 1))}
                  className="px-2 py-1 hover:bg-emerald-800 transition-colors"
                  title="Previous Bill"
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
                  title="Next Bill"
                >
                  &gt;
                </button>
              </div>

              {/* Timestamp Badge (Red and Black block in Screenshot 1) */}
              <div className="flex items-center rounded-lg overflow-hidden border border-black/[0.1] font-mono font-bold text-[11px] shadow-sm">
                <span className="bg-rose-600 text-white px-2.5 py-1">
                  {currentClock.split(' ')[0] || '12-09-2026'}
                </span>
                <span className="bg-black text-white px-2 py-1 tracking-wider">
                  {currentClock.split(' ').slice(1).join(' ') || '18 56 47'}
                </span>
              </div>

              {/* Company Name */}
              <div className="font-black tracking-wider text-xs text-zinc-800 dark:text-zinc-200 uppercase px-2">
                BETA GRANITES
              </div>
            </div>

            {/* Right: Retail badge + Ref No */}
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-md text-[11px] font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-black/[0.04]">
                Retail
              </span>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-zinc-400 font-bold uppercase">Ref No:</span>
                <input
                  type="text"
                  value={refNoInput}
                  onChange={(e) => setRefNoInput(e.target.value)}
                  placeholder="Optional..."
                  className="h-7 w-24 px-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-mono"
                />
              </div>
            </div>
          </Card>

          {/* MAIN FORM CONTAINER (Screenshot 1) */}
          <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-4">
            {/* ROW 1: VEHICLE ALT+V, CUSTOMER ALT+P, DRIVER, RENT */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              {/* VEHICLE ALT+V */}
              <div className="sm:col-span-4">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#FF5A36] dark:text-[#FF7A59] flex items-center gap-1">
                    <span>VEHICLE</span>
                    <kbd className="text-[9px] px-1 rounded bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] font-mono">
                      ALT+V
                    </kbd>
                  </label>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    ref={vehicleSelectRef}
                    value={selectedVehicleId}
                    onChange={(e) => handleVehicleChange(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#FF5A36]/30 dark:border-[#FF5A36]/40 bg-white dark:bg-zinc-900 text-xs font-bold font-mono focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                  >
                    <option value="">Select Vehicle</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.number} ({v.cft} CFT - {v.driver})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowAddVehicleModal(true)}
                    className="h-9 w-9 rounded-lg border border-[#FF5A36]/30 dark:border-[#FF5A36]/40 bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] hover:opacity-90 flex items-center justify-center font-bold text-base transition-colors shrink-0"
                    title="Quick Add Vehicle"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* CUSTOMER ALT+P */}
              <div className="sm:col-span-4">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#FF5A36] dark:text-[#FF7A59] flex items-center gap-1">
                    <span>CUSTOMER</span>
                    <kbd className="text-[9px] px-1 rounded bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] font-mono">
                      ALT+P
                    </kbd>
                  </label>
                  {selectedCustomerId && (
                    <span className="text-[10px] text-zinc-400 font-mono">
                      Bal: ₹{customers.find((c) => c.id === selectedCustomerId)?.balance.toLocaleString()}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    ref={customerSelectRef}
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#FF5A36]/30 dark:border-[#FF5A36]/40 bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                  >
                    <option value="">Select Customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.place})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => toast('Customer add modal available in Parties page', 'info')}
                    className="h-9 w-9 rounded-lg border border-[#FF5A36]/30 dark:border-[#FF5A36]/40 bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] hover:opacity-90 flex items-center justify-center font-bold text-base transition-colors shrink-0"
                    title="Quick Add Customer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* DRIVER */}
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                  DRIVER
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    value={driverNameInput}
                    onChange={(e) => setDriverNameInput(e.target.value)}
                    placeholder="Select Driver"
                    className="h-9 text-xs font-medium"
                  />
                  <input
                    type="checkbox"
                    title="Driver Active"
                    defaultChecked
                    className="h-4 w-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                  />
                </div>
              </div>

              {/* RENT / TRIP */}
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                  RENT
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    value={driverRentAmount}
                    onChange={(e) => setDriverRentAmount(e.target.value)}
                    placeholder="0"
                    className="h-9 text-xs font-mono w-20"
                  />
                  <input
                    type="checkbox"
                    checked={hasDriverRent}
                    onChange={(e) => setHasDriverRent(e.target.checked)}
                    className="h-4 w-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36] cursor-pointer"
                    title="Enable Rent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddFreightModal(true)}
                    className="h-9 w-8 rounded-lg border border-[#FF5A36]/30 bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] dark:text-[#FFA38C] hover:bg-[#FFE5DC] flex items-center justify-center font-bold text-sm transition-colors shrink-0"
                    title="Add Freight / Rent Master"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* ROW 2: PRODUCTS ENTRY GRID (Screenshot 1 Exact Columns) */}
            <div className="border border-black/[0.08] dark:border-white/[0.08] rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">
                      <span className="text-[#FF5A36] dark:text-[#FF7A59]">ITEM</span>
                      <kbd className="text-[9px] px-1 rounded bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] font-mono ml-1">
                        ALT+E
                      </kbd>
                    </th>
                    <th className="py-2.5 px-3 w-32">QTY</th>
                    <th className="py-2.5 px-3 w-24 text-center">LAST ?</th>
                    <th className="py-2.5 px-3 w-28 text-right">RATE</th>
                    <th className="py-2.5 px-3 w-32 text-right">AMOUNT</th>
                    <th className="py-2.5 px-3 w-12 text-center">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {billItems.map((item, index) => (
                    <tr key={item.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                      <td className="py-2.5 px-3 text-center font-mono text-zinc-400 text-[11px]">
                        {index + 1}
                      </td>

                      {/* Product Selector */}
                      <td className="py-2.5 px-3">
                        <select
                          value={item.productId}
                          onChange={(e) => handleUpdateItem(index, 'productId', e.target.value)}
                          className="w-full h-8 px-2.5 rounded-md border border-[#FF5A36]/30 dark:border-[#FF5A36]/40 bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (₹{p.rate} / {p.defaultUnit})
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Quantity & Unit */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => handleUpdateItem(index, 'quantity', e.target.value)}
                            className="w-20 h-8 px-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-mono font-bold text-zinc-900 dark:text-white"
                          />
                          <span className="text-[11px] font-bold text-zinc-500 font-mono">
                            {item.unit}
                          </span>
                        </div>
                      </td>

                      {/* Last Rate Tooltip Button */}
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.lastRate) {
                              handleUpdateItem(index, 'rate', item.lastRate);
                              toast(`Applied last billed rate: ₹${item.lastRate}`, 'info');
                            }
                          }}
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-black/[0.04]"
                          title="Click to apply last billed rate"
                        >
                          {item.lastRate ? `₹${item.lastRate}` : '—'}
                        </button>
                      </td>

                      {/* Rate */}
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          step="any"
                          value={item.rate}
                          onChange={(e) => handleUpdateItem(index, 'rate', e.target.value)}
                          className="w-24 h-8 px-2 text-right rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-mono font-bold text-zinc-900 dark:text-white"
                        />
                      </td>

                      {/* Amount */}
                      <td className="py-2.5 px-3 text-right font-mono font-black text-zinc-950 dark:text-white text-xs">
                        ₹{item.amount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}
                      </td>

                      {/* Delete */}
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(index)}
                          className="p-1 rounded text-zinc-400 hover:text-rose-600"
                          title="Remove Line"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Add More Items Button */}
              <div className="p-2 bg-zinc-50/50 dark:bg-zinc-800/30 border-t border-black/[0.04] dark:border-white/[0.05] flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleAddProductLine}
                  className="text-xs font-bold text-[#FF5A36] dark:text-[#FFA38C] hover:underline inline-flex items-center gap-1.5 px-2 py-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Product Line (Multi-Item Bill)</span>
                </button>

                <div className="text-xs font-bold text-zinc-600 dark:text-zinc-400 px-3">
                  Items Subtotal: <strong className="text-zinc-950 dark:text-white font-mono">₹{itemsTotal.toLocaleString()}</strong>
                </div>
              </div>
            </div>

            {/* ROW 3: FREIGHT, ROUND, NET AMOUNT, PAID (CASH/BANK), BALANCE (Screenshot 1) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
              {/* FREIGHT */}
              <div className="sm:col-span-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                  FREIGHT
                </label>
                <Input
                  type="number"
                  value={freightInput}
                  onChange={(e) => setFreightInput(e.target.value)}
                  placeholder="0"
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              {/* ROUND ALT+R */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    ROUND
                  </label>
                  <kbd className="text-[9px] px-1 rounded bg-zinc-100 dark:bg-zinc-800 font-mono">
                    ALT+R
                  </kbd>
                </div>
                <Input
                  type="number"
                  step="any"
                  value={roundInput}
                  onChange={(e) => setRoundInput(e.target.value)}
                  placeholder="0"
                  className="h-9 text-xs font-mono"
                />
              </div>

              {/* NET AMOUNT (Highlight Card) */}
              <div className="sm:col-span-3">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#FF5A36] dark:text-[#FF7A59] block mb-1">
                  NET AMOUNT
                </label>
                <div className="h-9 px-3 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-mono font-black text-sm flex items-center justify-between shadow-sm">
                  <span>TOTAL</span>
                  <span className="text-[#FF5A36] dark:text-[#FF7A59]">₹{netAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}</span>
                </div>
              </div>

              {/* PAID ALT+C (By Cash & By Bank) */}
              <div className="sm:col-span-3">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#FF5A36] dark:text-[#FF7A59] flex items-center gap-1">
                    <span>PAID</span>
                    <kbd className="text-[9px] px-1 rounded bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] font-mono">
                      ALT+C
                    </kbd>
                  </label>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {selectedBank}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Input
                    ref={paidCashRef}
                    type="number"
                    value={paidCashInput}
                    onChange={(e) => setPaidCashInput(e.target.value)}
                    placeholder="By Cash"
                    className="h-9 text-xs font-mono font-bold"
                  />
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      value={paidBankInput}
                      onChange={(e) => setPaidBankInput(e.target.value)}
                      placeholder="By Bank"
                      className="h-9 text-xs font-mono font-bold"
                    />
                    <select
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className="h-9 px-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[10px] font-bold"
                    >
                      <option value="KGB">KGB</option>
                      <option value="HDFC">HDFC</option>
                      <option value="Federal">FDRL</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* BALANCE & TOT-BALANCE */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                    BALANCE
                  </label>
                  <span className="text-[9px] text-zinc-400 font-mono">
                    TOT: ₹{currentCustomerBalance.toLocaleString()}
                  </span>
                </div>
                <div className="h-9 px-2.5 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-mono font-black text-xs flex items-center justify-between">
                  <span>DUE</span>
                  <span>₹{balanceAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}</span>
                </div>
              </div>
            </div>

            {/* ROW 4: REMARKS (Screenshot 1 Bottom Strip) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-black/[0.04] dark:border-white/[0.06]">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  REMARK 1
                </label>
                <Input
                  value={remark1Input}
                  onChange={(e) => setRemark1Input(e.target.value)}
                  placeholder="e.g. Site gate delivery token..."
                  className="h-8 text-xs"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  REMARK 2
                </label>
                <Input
                  value={remark2Input}
                  onChange={(e) => setRemark2Input(e.target.value)}
                  placeholder="e.g. Weighbridge gross verified..."
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* ROW 5: RESET, PAPER SIZE, SAVE Alt+s (Screenshot 1 Footer) */}
            <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              {/* Left: Reset */}
              <button
                type="button"
                onClick={handleResetBill}
                className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>RESET</span>
              </button>

              {/* Right: Paper Size, Print Checkbox, SAVE Alt+s */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-zinc-500 font-semibold text-[11px]">Paper Size:</span>
                  <select
                    value={paperSize}
                    onChange={(e) => setPaperSize(e.target.value)}
                    className="h-8 px-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold"
                  >
                    <option value="Thermal 3&quot; (80mm)">Thermal 3" (80mm)</option>
                    <option value="A5 (Half Sheet)">A5 (Half Sheet)</option>
                    <option value="A4 (Full Sheet)">A4 (Full Sheet)</option>
                  </select>
                </div>

                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    defaultChecked
                    className="h-4 w-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                  />
                  <Printer className="h-3.5 w-3.5 text-zinc-500" />
                </label>

                <button
                  type="button"
                  onClick={handleSaveBill}
                  className="h-9 px-6 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-[#FF5A36]/20 border-0 transition-all active:scale-[0.98] hover:scale-[1.02]"
                >
                  <Check className="h-4 w-4" />
                  <span>SAVE</span>
                  <kbd className="text-[10px] uppercase font-mono px-1 py-0.2 rounded bg-black/20 text-white ml-0.5">
                    Alt+s
                  </kbd>
                </button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. TAB 2: LIST (BILLS TABLE WITH STATUS & ACTION MENUS)   */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-3">
          {/* SEARCH BILLS COLLAPSIBLE CARD (Screenshot 4 & 5) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-xl shadow-sm">
            <div
              onClick={() => setIsFilterExpanded(!isFilterExpanded)}
              className="p-3 px-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors select-none"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <Search className="h-3.5 w-3.5 text-zinc-400" />
                <span>SEARCH BILLS</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                    setShowOnlyToday(false);
                    setCurrentPage(1);
                  }}
                  title="Reset Filters"
                  className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-400 hover:text-zinc-900 transition-colors ml-1"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>

              <div className="text-zinc-400">
                {isFilterExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </div>
            </div>

            {isFilterExpanded && (
              <div className="p-4 pt-1 border-t border-black/[0.04] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Search Bill No / Vehicle / Customer
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="e.g. SB-1042, KL 11, Metro..."
                    className="h-9 text-xs"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setShowOnlyToday(!showOnlyToday)}
                    className={`h-9 px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                      showOnlyToday
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{showOnlyToday ? "Showing Today's Bills Only" : "Show Today's Bills"}</span>
                  </button>
                </div>
              </div>
            )}
          </Card>

          {/* ACTION TOOLBAR MATCHING SCREENSHOT 4 & 5 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 text-xs">
            {/* Left: Checkbox + STATUS ▾ and ACTION ▾ Dropdowns */}
            <div className="flex items-center gap-2">
              <label className="flex items-center cursor-pointer p-1">
                <input
                  type="checkbox"
                  checked={
                    paginatedBills.length > 0 &&
                    selectedBillIds.length === paginatedBills.length
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedBillIds(paginatedBills.map((b) => b.id));
                    } else {
                      setSelectedBillIds([]);
                    }
                  }}
                  className="h-4 w-4 rounded text-emerald-600 border-zinc-300"
                />
              </label>

              {/* STATUS ▾ Button & Dropdown (Screenshot 4) */}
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
                  <div className="absolute left-0 top-8 w-36 bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl shadow-xl p-1 z-30 space-y-0.5">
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

              {/* ACTION ▾ Button & Dropdown (Screenshot 5) */}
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
                  <div className="absolute left-0 top-8 w-48 bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] rounded-xl shadow-xl p-2.5 z-30 space-y-2">
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      className="w-full text-left px-2 py-1 rounded text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>

                    <div className="pt-1 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          window.print();
                          setShowActionMenu(false);
                        }}
                        className="w-full py-1.5 px-3 rounded-md bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-sm"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Print Bill</span>
                      </button>

                      {/* Checkboxes for Copy types matching Screenshot 5 */}
                      <div className="space-y-1 pt-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={copyDuplicate}
                            onChange={(e) => setCopyDuplicate(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>DUPLICATE COPY</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={copyTriplicate}
                            onChange={(e) => setCopyTriplicate(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>TRIPLICATE COPY</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={copyOriginal}
                            onChange={(e) => setCopyOriginal(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>ORIGINAL COPY</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={copyGatePass}
                            onChange={(e) => setCopyGatePass(e.target.checked)}
                            className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36]"
                          />
                          <span>GATE PASS</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Center 1-click button: Show Today's Bills (Screenshot 4 & 5) */}
              <button
                type="button"
                onClick={() => setShowOnlyToday(!showOnlyToday)}
                className={`h-7 px-3 rounded-lg text-xs font-bold transition-all ${
                  showOnlyToday
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-amber-500/90 hover:bg-amber-500 text-white shadow-sm'
                }`}
              >
                {showOnlyToday ? '✓ Showing Today' : "Show Today's Bills"}
              </button>
            </div>

            {/* Right: Quick Search, Export & Pagination */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Quicksearch..."
                  className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-40 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-700 dark:text-zinc-300"
                >
                  <Printer className="h-3 w-3 inline mr-1" />
                  <span>Print</span>
                </button>
              </div>

              {/* Pagination */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-2 font-mono text-xs font-bold">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* MAIN BILLS DATA TABLE */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3 w-10 text-center">#</th>
                    <th className="py-3 px-3.5">BILL NO</th>
                    <th className="py-3 px-3.5">DATE & TIME</th>
                    <th className="py-3 px-3.5">VEHICLE</th>
                    <th className="py-3 px-3.5">CUSTOMER</th>
                    <th className="py-3 px-3.5">PRODUCT & QTY</th>
                    <th className="py-3 px-3.5 text-right">NET AMOUNT</th>
                    <th className="py-3 px-3.5 text-right">PAID</th>
                    <th className="py-3 px-3.5 text-right">BALANCE</th>
                    <th className="py-3 px-3.5 text-center">STATUS</th>
                    <th className="py-3 px-3.5 text-center w-24">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedBills.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-zinc-400">
                        No sale bills found matching the current search criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedBills.map((bill, index) => {
                      const isSelected = selectedBillIds.includes(bill.id);
                      return (
                        <tr
                          key={bill.id}
                          onClick={() => setPrintBillData(bill)}
                          className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors group"
                        >
                          {/* Checkbox & Index */}
                          <td
                            className="py-3 px-3 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedBillIds((p) => [...p, bill.id]);
                                } else {
                                  setSelectedBillIds((p) => p.filter((id) => id !== bill.id));
                                }
                              }}
                              className="h-3.5 w-3.5 rounded text-[#FF5A36] focus:ring-[#FF5A36] accent-[#FF5A36] border-zinc-300"
                            />
                          </td>

                          {/* Bill No */}
                          <td className="py-3 px-3.5 font-mono font-bold text-zinc-950 dark:text-white">
                            <span className="group-hover:underline">{bill.billNo}</span>
                          </td>

                          {/* Date & Time */}
                          <td className="py-3 px-3.5 font-mono text-[11px] text-zinc-500 whitespace-nowrap">
                            {bill.timestamp}
                          </td>

                          {/* Vehicle */}
                          <td className="py-3 px-3.5 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                            {bill.vehicleNumber}
                            <div className="text-[10px] text-zinc-400 font-normal font-sans">
                              {bill.driverName}
                            </div>
                          </td>

                          {/* Customer */}
                          <td className="py-3 px-3.5 font-semibold text-zinc-800 dark:text-zinc-200">
                            {bill.customerName}
                          </td>

                          {/* Product & Qty */}
                          <td className="py-3 px-3.5 font-medium text-zinc-700 dark:text-zinc-300">
                            {bill.items.map((it) => (
                              <div key={it.id} className="text-xs">
                                <strong>{it.productName}</strong>: {it.quantity} {it.unit}
                              </div>
                            ))}
                          </td>

                          {/* Net Amount */}
                          <td className="py-3 px-3.5 text-right font-mono font-black text-zinc-950 dark:text-white">
                            ₹{bill.netAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}
                          </td>

                          {/* Paid */}
                          <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            ₹{(bill.paidCash + bill.paidBank).toLocaleString('en-IN', {
                              minimumFractionDigits: 1,
                            })}
                          </td>

                          {/* Balance */}
                          <td className="py-3 px-3.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                            {bill.balanceAmount > 0
                              ? `₹${bill.balanceAmount.toLocaleString('en-IN', {
                                  minimumFractionDigits: 1,
                                })}`
                              : '—'}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3.5 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                bill.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : bill.status === 'SUSPENDED'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {bill.status}
                            </span>
                          </td>

                          {/* Action */}
                          <td
                            className="py-3 px-3.5 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => setPrintBillData(bill)}
                                className="p-1 rounded text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100"
                                title="Print Receipt"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`Cancel bill ${bill.billNo}?`)) {
                                    setBills((prev) =>
                                      prev.map((b) =>
                                        b.id === bill.id ? { ...b, status: 'CANCELLED' } : b
                                      )
                                    );
                                    toast(`Bill ${bill.billNo} cancelled`, 'info');
                                  }
                                }}
                                className="p-1 rounded text-zinc-400 hover:text-rose-600 hover:bg-zinc-100"
                                title="Cancel Bill"
                              >
                                <X className="h-3.5 w-3.5" />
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
      {/* 4. TAB 3: CONFIGS (Sale Bill Preferences)                 */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <div className="space-y-4">
          {/* Secondary Sub-Tabs: Prices | Freights | Invoice | Ledgers */}
          <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-1">
            <div className="flex items-center gap-2">
              {(['Prices', 'Freights', 'Invoice', 'Ledgers'] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setConfigSubTab(sub)}
                  className={`px-4 py-2 text-xs font-bold border-b-2 transition-all ${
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
              Synced with Server
            </span>
          </div>

          {/* ========================================================= */}
          {/* 4.1 SUBTAB 1: PRICES (Screenshots 1, 2 & 3)               */}
          {/* ========================================================= */}
          {configSubTab === 'Prices' && (
            <div className="space-y-3">
              {/* Tertiary Tabs: Prices | Price Category (Screenshot 1, 2, 3) */}
              <div className="flex items-center gap-3 border-b border-black/[0.06] dark:border-white/[0.06] pb-1">
                {(['Prices', 'Price Category'] as const).map((tTab) => (
                  <button
                    key={tTab}
                    type="button"
                    onClick={() => setPriceTertiaryTab(tTab)}
                    className={`pb-1.5 text-xs font-bold border-b-2 transition-all ${
                      priceTertiaryTab === tTab
                        ? 'border-[#FF5A36] text-[#FF5A36] dark:text-[#FFA38C]'
                        : 'border-transparent text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tTab}
                  </button>
                ))}
              </div>

              {/* A. TERTIARY: PRICES (Screenshots 1 & 2) */}
              {priceTertiaryTab === 'Prices' && (
                <div className="space-y-3">
                  {/* Action & Filter Strip */}
                  <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      {/* Left: Title & Search */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider mr-2">
                          <Search className="h-3.5 w-3.5 text-zinc-500" />
                          <span>PRICE DETAILS</span>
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
                          <option value="AJS">AJS</option>
                          <option value="Armaan">Armaan</option>
                          <option value="Metro Infrastructure Ltd">Metro Infrastructure</option>
                          <option value="Calicut Bypass Roadways">Calicut Bypass</option>
                        </select>
                      </div>

                      {/* Right: + ADD Button (Red in Screenshot 1 & 2) */}
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          onClick={() => setShowAddPriceModal(true)}
                          className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>ADD</span>
                          <ChevronDown className="h-3 w-3 ml-0.5 opacity-70" />
                        </Button>
                      </div>
                    </div>
                  </Card>

                  {/* Sub-bar: Records count & Per Page (Screenshot 2) */}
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
                      <button type="button" className="px-2 py-0.5 rounded bg-[#FF5A36] text-white font-bold">
                        1
                      </button>
                      <button type="button" className="px-2 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800">
                        2
                      </button>
                      <button type="button" className="px-2 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800">
                        3
                      </button>
                      <button type="button" className="px-2 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800">
                        Next
                      </button>
                      <button type="button" className="px-2 py-0.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800">
                        Last
                      </button>
                    </div>
                  </div>

                  {/* Table: Exact columns from Screenshot 2 */}
                  <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                            <th className="py-2 px-3 text-center">#</th>
                            <th className="py-2 px-3">PARTY</th>
                            <th className="py-2 px-3">CATEGORY</th>
                            <th className="py-2 px-3">PRODUCT</th>
                            <th className="py-2 px-3">MIN QTY</th>
                            <th className="py-2 px-3 text-right">RATE (1)</th>
                            <th className="py-2 px-3 text-right">RATE (2)</th>
                            <th className="py-2 px-3">HSN CODE</th>
                            <th className="py-2 px-3">TAX</th>
                            <th className="py-2 px-3 text-center">RELATION</th>
                            <th className="py-2 px-3">R-MIN QTY</th>
                            <th className="py-2 px-3 text-right">R-RATE (1)</th>
                            <th className="py-2 px-3 text-right">R-RATE (2)</th>
                            <th className="py-2 px-3 text-center">ACTION</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                          {filteredPrices.length === 0 ? (
                            <tr>
                              <td colSpan={14} className="py-8 text-center text-zinc-500">
                                <div className="space-y-2">
                                  <p className="font-semibold">No price rules found</p>
                                  <Button
                                    type="button"
                                    onClick={() => setShowAddPriceModal(true)}
                                    className="h-7 text-xs bg-rose-600 hover:bg-rose-700 text-white"
                                  >
                                    + Add New Price Rule
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ) : (
                            filteredPrices.map((item, idx) => (
                              <tr
                                key={item.id}
                                className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                              >
                                <td className="py-2 px-3 font-mono text-zinc-400 text-center whitespace-nowrap">
                                  <span className="font-bold text-rose-600 dark:text-rose-400 mr-1">{idx + 1}</span>
                                  <span className="text-[10px] text-zinc-400">({item.code})</span>
                                </td>
                                <td className="py-2 px-3 font-bold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                                  {item.party}
                                </td>
                                <td className="py-2 px-3">
                                  <span
                                    className="px-2 py-0.5 rounded text-[10px] font-bold"
                                    style={{
                                      backgroundColor: item.category === 'Retail' ? '#FFA07A' : '#F0E68C',
                                      color: item.category === 'Retail' ? '#5c1d11' : '#4d4300',
                                    }}
                                  >
                                    {item.category}
                                  </span>
                                </td>
                                <td className="py-2 px-3 font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                                  {item.product}
                                </td>
                                <td className="py-2 px-3 font-mono text-zinc-600 dark:text-zinc-400">
                                  {item.minQty}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-zinc-950 dark:text-white">
                                  {item.rate1}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-zinc-950 dark:text-white">
                                  {item.rate2}
                                </td>
                                <td className="py-2 px-3 font-mono text-zinc-500">{item.hsnCode || '2517'}</td>
                                <td className="py-2 px-3 text-zinc-500">{item.tax || '5%'}</td>
                                <td className="py-2 px-3 text-center">
                                  <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                    {item.relation}
                                  </span>
                                </td>
                                <td className="py-2 px-3 font-mono text-zinc-600 dark:text-zinc-400">
                                  {item.rMinQty}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-zinc-700 dark:text-zinc-300">
                                  {item.rRate1}/CFT
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-zinc-700 dark:text-zinc-300">
                                  {item.rRate2}/CFT
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePriceDetail(item.id)}
                                    className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center mx-auto transition-colors"
                                    title="Delete Price Rule"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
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

              {/* B. TERTIARY: PRICE CATEGORY (Screenshot 3) */}
              {priceTertiaryTab === 'Price Category' && (
                <div className="space-y-3 max-w-4xl">
                  {/* Action Strip */}
                  <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                        <Search className="h-3.5 w-3.5 text-zinc-500" />
                        <span>PRICE CATEGORY</span>
                        <RotateCcw
                          className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                          onClick={() => toast('Price categories refreshed', 'info')}
                        />
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={() => setShowAddCategoryModal(true)}
                      className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>ADD</span>
                    </Button>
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

                  {/* Table (Screenshot 3 Match) */}
                  <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                          <th className="py-2.5 px-4 w-16 text-center">#</th>
                          <th className="py-2.5 px-4">NAME</th>
                          <th className="py-2.5 px-4 text-right w-32">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                        {priceCategories.map((cat, idx) => (
                          <tr
                            key={cat.id}
                            className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-zinc-500 text-center">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-zinc-900 dark:text-zinc-100">{cat.name}</span>
                                <span
                                  className="px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold"
                                  style={{
                                    backgroundColor: cat.bgColor,
                                    color: cat.textColor,
                                  }}
                                >
                                  {cat.colorName}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => toast(`Editing ${cat.name}`, 'info')}
                                  className="h-6 w-6 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-400 flex items-center justify-center transition-colors"
                                  title="Edit Category"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePriceCategory(cat.id)}
                                  className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center transition-colors"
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
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* 4.2 SUBTAB 2: FREIGHTS (Screenshot 4)                     */}
          {/* ========================================================= */}
          {configSubTab === 'Freights' && (
            <div className="space-y-3">
              {/* Action Strip */}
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
                          toast('Freight search reset', 'info');
                        }}
                      />
                    </div>

                    <div className="relative w-64">
                      <Input
                        value={freightSearchQuery}
                        onChange={(e) => setFreightSearchQuery(e.target.value)}
                        placeholder="Search Place, Party, Vehicle..."
                        className="h-8 text-xs pl-7"
                      />
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      onClick={() => setShowAddFreightConfigModal(true)}
                      className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>ADD</span>
                      <ChevronDown className="h-3 w-3 ml-0.5 opacity-70" />
                    </Button>
                    <Button
                      type="button"
                      onClick={() => toast('Bulk Freight Matrix Import opened', 'info')}
                      className="h-8 px-4 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>ADD MULTIPLE</span>
                      <ChevronDown className="h-3 w-3 ml-0.5 opacity-70" />
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Sub-bar */}
              <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                <span className="font-mono">
                  1-{filteredFreights.length} OF {freightConfigs.length} RECORDS
                </span>
                <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                  Per Page (100)
                </span>
              </div>

              {/* Table (Screenshot 4 Match) */}
              <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2.5 px-3 text-center w-12">#</th>
                        <th className="py-2.5 px-3">Place</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Party</th>
                        <th className="py-2.5 px-3">Vehicle</th>
                        <th className="py-2.5 px-3 text-center">Min Qty</th>
                        <th className="py-2.5 px-3 text-right">Rent</th>
                        <th className="py-2.5 px-3 text-center">Bata</th>
                        <th className="py-2.5 px-3 text-right">Wage</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {filteredFreights.map((fc, idx) => (
                        <tr
                          key={fc.id}
                          className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-zinc-500 text-center">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-zinc-900 dark:text-zinc-100">
                            {fc.place}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-500">{fc.category}</td>
                          <td className="py-2.5 px-3 font-bold text-zinc-800 dark:text-zinc-200">
                            {fc.party}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                            {fc.vehicle}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-zinc-600">
                            {fc.minQty}
                          </td>
                          {/* Rent with up/down adjusters matching Screenshot 4 */}
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center gap-1 font-mono font-bold text-zinc-950 dark:text-white bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded border border-black/[0.04]">
                              <span>₹{fc.rent}</span>
                              <div className="flex items-center gap-0.5 text-zinc-400">
                                <button
                                  type="button"
                                  onClick={() => handleAdjustFreightRent(fc.id, -50)}
                                  className="hover:text-zinc-900 dark:hover:text-white px-0.5 font-mono"
                                  title="Decrease Rent by ₹50"
                                >
                                  &lt;
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustFreightRent(fc.id, 50)}
                                  className="hover:text-zinc-900 dark:hover:text-white px-0.5 font-mono"
                                  title="Increase Rent by ₹50"
                                >
                                  &gt;
                                </button>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono">
                            <span className="text-zinc-600 dark:text-zinc-400">
                              {fc.bata > 0 ? `₹${fc.bata}` : '0'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-zinc-500">
                            {fc.wage > 0 ? `₹${fc.wage}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => toast(`Editing Freight for ${fc.place}`, 'info')}
                                className="h-6 w-6 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-400 flex items-center justify-center transition-colors"
                                title="Edit Freight"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFreightConfig(fc.id)}
                                className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center transition-colors"
                                title="Delete Freight"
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
          {/* 4.3 SUBTAB 3: INVOICE BATCHES (Screenshot 5)              */}
          {/* ========================================================= */}
          {configSubTab === 'Invoice' && (
            <div className="space-y-3">
              {/* Action Strip */}
              <Card className="p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider mr-2">
                      <Search className="h-3.5 w-3.5 text-zinc-500" />
                      <span>SALE BILL INVOICE BATCHES</span>
                      <RotateCcw
                        className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                        onClick={() => {
                          setInvoiceSearchQuery('');
                          toast('Invoice search reset', 'info');
                        }}
                      />
                    </div>

                    <div className="relative w-64">
                      <Input
                        value={invoiceSearchQuery}
                        onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                        placeholder="Search Batch, Firm GST, Prefix..."
                        className="h-8 text-xs pl-7"
                      />
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                    </div>
                  </div>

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

              {/* Sub-bar */}
              <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                <span className="font-mono">
                  1-{filteredInvoiceBatches.length} OF {invoiceBatches.length} RECORDS
                </span>
                <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[11px] bg-zinc-50 dark:bg-zinc-800">
                  Per Page (10)
                </span>
              </div>

              {/* Table (Screenshot 5 Match) */}
              <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2.5 px-3 text-center w-12">#</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Firm GST</th>
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3 text-center">Tax</th>
                        <th className="py-2.5 px-3">GST Type</th>
                        <th className="py-2.5 px-3">State Type</th>
                        <th className="py-2.5 px-3 text-center">Start No</th>
                        <th className="py-2.5 px-3 font-mono">Prefix</th>
                        <th className="py-2.5 px-3 font-mono">Suffix</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {filteredInvoiceBatches.map((ib, idx) => (
                        <tr
                          key={ib.id}
                          className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-zinc-500 text-center">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-600 dark:text-zinc-400">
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
                          <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">{ib.gstType}</td>
                          <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">{ib.stateType}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                            {ib.startNo}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#FF5A36] dark:text-[#FFA38C]">
                            {ib.prefix || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-500">{ib.suffix || '—'}</td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => toast(`Editing batch ${ib.name}`, 'info')}
                                className="h-6 w-6 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-400 flex items-center justify-center transition-colors"
                                title="Edit Batch"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteInvoiceBatch(ib.id)}
                                className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center transition-colors"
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
          {/* 4.4 SUBTAB 4: LEDGERS (Accounting Integration)            */}
          {/* ========================================================= */}
          {/* ========================================================= */}
          {/* 4.4 SUBTAB 4: LEDGERS (Split View - Screenshot 1 Match)   */}
          {/* ========================================================= */}
          {configSubTab === 'Ledgers' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left Column: LEDGERS */}
              <div className="space-y-3">
                {/* Header Strip */}
                <Card className="p-2.5 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                        <Search className="h-3.5 w-3.5 text-zinc-500" />
                        <span>LEDGERS</span>
                        <RotateCcw
                          className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                          onClick={() => {
                            setLedgerSearchQuery('');
                            toast('Ledger filter reset', 'info');
                          }}
                        />
                      </div>
                      <Input
                        value={ledgerSearchQuery}
                        onChange={(e) => setLedgerSearchQuery(e.target.value)}
                        placeholder="Search..."
                        className="h-7 text-xs w-28 sm:w-36"
                      />
                    </div>

                    <Button
                      type="button"
                      onClick={() => setShowAddLedgerModal(true)}
                      className="h-7 px-3 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3 w-3" />
                      <span>ADD</span>
                      <ChevronDown className="h-2.5 w-2.5 opacity-70" />
                    </Button>
                  </div>
                </Card>

                {/* Sub-bar */}
                <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                  <span className="font-mono text-[11px]">
                    1-{filteredLedgers.length} OF {ledgersList.length} RECORDS
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[10px] bg-zinc-50 dark:bg-zinc-800">
                      10 / page ▾
                    </span>
                    <div className="flex items-center gap-0.5 font-mono text-[11px] ml-1">
                      <button type="button" className="px-1.5 py-0.5 rounded bg-[#FF5A36] text-white font-bold">1</button>
                      <button type="button" className="px-1.5 py-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">2</button>
                      <button type="button" className="px-1.5 py-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">3</button>
                      <button type="button" className="px-1.5 py-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">Next</button>
                      <button type="button" className="px-1.5 py-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">Last</button>
                    </div>
                  </div>
                </div>

                {/* Table matching left column in Screenshot 1 */}
                <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                          <th className="py-2.5 px-3 w-10 text-center">#</th>
                          <th className="py-2.5 px-3 w-28">HEAD</th>
                          <th className="py-2.5 px-3">NAME</th>
                          <th className="py-2.5 px-3 text-right w-24">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                        {filteredLedgers.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-bold text-zinc-400 text-center">{idx + 1}</td>
                            <td className="py-2.5 px-3 text-zinc-500 font-medium text-[11px]">
                              {item.head ? (
                                <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                                  {item.head}
                                </span>
                              ) : (
                                <span className="text-zinc-300 dark:text-zinc-600">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-zinc-900 dark:text-zinc-100">
                              <div className="flex items-center gap-1.5">
                                {item.isSystem && <span className="text-emerald-600 dark:text-emerald-400 text-xs">⛳</span>}
                                <span>{item.name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => toast(`Editing ${item.name}`, 'info')}
                                  className="h-6 w-6 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-400 flex items-center justify-center transition-colors"
                                  title="Edit Ledger"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLedger(item.id)}
                                  className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center transition-colors"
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
                  </div>
                </Card>
              </div>

              {/* Right Column: LEDGER HEADS */}
              <div className="space-y-3">
                {/* Header Strip */}
                <Card className="p-2.5 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                        <Search className="h-3.5 w-3.5 text-zinc-500" />
                        <span>LEDGER HEADS</span>
                        <RotateCcw
                          className="h-3.5 w-3.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer ml-1"
                          onClick={() => {
                            setLedgerHeadSearchQuery('');
                            toast('Ledger Heads filter reset', 'info');
                          }}
                        />
                      </div>
                      <Input
                        value={ledgerHeadSearchQuery}
                        onChange={(e) => setLedgerHeadSearchQuery(e.target.value)}
                        placeholder="Search..."
                        className="h-7 text-xs w-28 sm:w-36"
                      />
                    </div>

                    <Button
                      type="button"
                      onClick={() => setShowAddLedgerHeadModal(true)}
                      className="h-7 px-3 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg flex items-center gap-1 shadow-sm"
                    >
                      <Plus className="h-3 w-3" />
                      <span>ADD</span>
                      <ChevronDown className="h-2.5 w-2.5 opacity-70" />
                    </Button>
                  </div>
                </Card>

                {/* Sub-bar */}
                <div className="flex items-center justify-between text-xs px-1 text-zinc-500">
                  <span className="font-mono text-[11px]">
                    1-{filteredLedgerHeads.length} OF {ledgerHeadsList.length} RECORDS
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="px-2 py-0.5 rounded border border-black/[0.06] text-[10px] bg-zinc-50 dark:bg-zinc-800">
                      10 / page ▾
                    </span>
                    <div className="flex items-center gap-0.5 font-mono text-[11px] ml-1">
                      <button type="button" className="px-1.5 py-0.5 rounded bg-[#FF5A36] text-white font-bold">1</button>
                      <button type="button" className="px-1.5 py-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">2</button>
                    </div>
                  </div>
                </div>

                {/* Table matching right column in Screenshot 1 */}
                <Card className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        <th className="py-2.5 px-3 w-10 text-center">#</th>
                        <th className="py-2.5 px-3">NAME</th>
                        <th className="py-2.5 px-3 text-right w-20">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                      {filteredLedgerHeads.map((lh, idx) => (
                        <tr key={lh.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-zinc-400 text-center">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-semibold text-zinc-900 dark:text-zinc-100">
                            <div className="flex items-center gap-1.5">
                              <span className="text-emerald-600 dark:text-emerald-400 text-xs">⛳</span>
                              <span>{lh.name}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteLedgerHead(lh.id)}
                              className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center ml-auto transition-colors"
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
      {/* 5. MODAL: QUICK ADD VEHICLE (Screenshot 2 Match)          */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddVehicleModal}
        onClose={() => setShowAddVehicleModal(false)}
        title="ADD VEHICLE"
      >
        <form onSubmit={handleSaveQuickVehicle} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {/* Row 1: Ownership, Customer, Number * (Screenshot 2) */}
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
                  />
                  <span>Other</span>
                </label>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Customer
              </label>
              <select
                value={vehModalCustomer}
                onChange={(e) => setVehModalCustomer(e.target.value)}
                className="w-full h-9 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs"
              >
                <option value="">Select Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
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
                onChange={(e) => setVehModalNumber(e.target.value.toUpperCase())}
                placeholder="KL 11 AC 766"
                required
                autoFocus
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
          </div>

          {/* Row 2: Driver, Category, Measurement Unit, Length */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Driver
              </label>
              <Input
                value={vehModalDriver}
                onChange={(e) => setVehModalDriver(e.target.value)}
                placeholder="Driver Name"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Category
              </label>
              <select className="w-full h-9 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs">
                <option value="200cft">200 cft</option>
                <option value="100cft">100 cft</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Unit
              </label>
              <div className="flex items-center gap-3 h-9 text-xs">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="radio" name="vehUnit" value="in" />
                  <span>in</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="radio" name="vehUnit" value="cm" defaultChecked />
                  <span>cm</span>
                </label>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                CFT
              </label>
              <Input
                type="number"
                value={vehModalCft}
                onChange={(e) => setVehModalCft(e.target.value)}
                placeholder="92"
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
          </div>

          {/* Footer (Screenshot 2) */}
          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setVehModalNumber('');
                setVehModalDriver('');
              }}
              className="h-8 px-3 rounded-lg bg-rose-600 text-white font-bold text-xs"
            >
              RESET
            </button>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={vehModalAutoClose}
                  onChange={(e) => setVehModalAutoClose(e.target.checked)}
                  className="h-4 w-4 rounded text-rose-600"
                />
                <span>Auto Close</span>
              </label>

              <button
                type="submit"
                className="h-8 px-5 rounded-lg bg-blue-600 text-white font-bold text-xs"
              >
                SAVE Alt+s
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 6. MODAL: QUICK ADD FREIGHT (Screenshot 3 Match)          */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddFreightModal}
        onClose={() => setShowAddFreightModal(false)}
        title="ADD FREIGHT"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Place
              </label>
              <Input
                value={freightModalPlace}
                onChange={(e) => setFreightModalPlace(e.target.value)}
                placeholder="e.g. Ramanattukara"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Rate (₹)
              </label>
              <Input
                type="number"
                value={freightModalRate}
                onChange={(e) => setFreightModalRate(e.target.value)}
                placeholder="500"
                className="h-9 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Driver Bata (₹)
              </label>
              <Input
                type="number"
                value={freightModalBata}
                onChange={(e) => setFreightModalBata(e.target.value)}
                placeholder="100"
                className="h-9 text-xs font-mono"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                onClick={() => {
                  setFreightInput(freightModalRate);
                  setShowAddFreightModal(false);
                  toast(`Applied freight rate: ₹${freightModalRate}`, 'success');
                }}
                className="h-9 w-full text-xs font-bold bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
              >
                Apply Freight
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* ========================================================= */}
      {/* 7. MODAL: PRINT RECEIPT (Professional Quarry Slip)        */}
      {/* ========================================================= */}
      {printBillData && (
        <Modal
          isOpen={!!printBillData}
          onClose={() => setPrintBillData(null)}
          title={`Bill Slip: ${printBillData.billNo}`}
        >
          <div className="space-y-4 pt-1">
            {/* Thermal Receipt Visual Container */}
            <div className="border border-zinc-300 dark:border-zinc-700 rounded-xl p-5 bg-white text-zinc-950 font-mono text-xs space-y-3 shadow-md max-w-md mx-auto">
              {/* Header */}
              <div className="text-center border-b border-dashed border-zinc-300 pb-3">
                <h2 className="font-black text-sm tracking-wider">BETA GRANITES</h2>
                <div className="text-[10px] text-zinc-600">Quarry & M-Sand Crusher Unit</div>
                <div className="text-[10px] text-zinc-500 font-bold mt-1">
                  TAX INVOICE / SALE SLIP
                </div>
              </div>

              {/* Bill Details */}
              <div className="flex justify-between text-[11px] border-b border-dashed border-zinc-200 pb-2">
                <div>
                  <div>Bill: <strong>{printBillData.billNo}</strong></div>
                  <div>Veh: <strong>{printBillData.vehicleNumber}</strong></div>
                  <div>Driver: {printBillData.driverName}</div>
                </div>
                <div className="text-right">
                  <div>Date: {printBillData.timestamp.split(' ')[0]}</div>
                  <div>Time: {printBillData.timestamp.split(' ').slice(1).join(':')}</div>
                  <div>Type: {printBillData.priceCategory}</div>
                </div>
              </div>

              {/* Customer */}
              <div className="text-[11px] border-b border-dashed border-zinc-200 pb-2">
                Customer: <strong>{printBillData.customerName}</strong>
              </div>

              {/* Line Items */}
              <div className="border-b border-dashed border-zinc-200 pb-2">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="text-zinc-500 text-[10px] uppercase">
                      <th>Item</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Rate</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printBillData.items.map((it) => (
                      <tr key={it.id}>
                        <td className="font-bold">{it.productName}</td>
                        <td className="text-right">{it.quantity} {it.unit}</td>
                        <td className="text-right">₹{it.rate}</td>
                        <td className="text-right font-bold">₹{it.amount.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="space-y-1 text-[11px] border-b border-dashed border-zinc-200 pb-2">
                <div className="flex justify-between">
                  <span>Net Amount:</span>
                  <span className="font-black text-xs">₹{printBillData.netAmount.toFixed(1)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Cash Paid:</span>
                  <span>₹{printBillData.paidCash.toFixed(1)}</span>
                </div>
                {printBillData.paidBank > 0 && (
                  <div className="flex justify-between text-zinc-600">
                    <span>Bank ({printBillData.bankName}):</span>
                    <span>₹{printBillData.paidBank.toFixed(1)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-rose-700">
                  <span>Due Balance:</span>
                  <span>₹{printBillData.balanceAmount.toFixed(1)}</span>
                </div>
              </div>

              {/* Footer */}
              <div className="text-center text-[10px] text-zinc-500 pt-1">
                <div>Thank you for your business!</div>
                <div>Gate Pass & Scale Verified</div>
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
                  <span>Print Receipt</span>
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 8. MODAL: ADD PRICE RULE                                 */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddPriceModal}
        onClose={() => setShowAddPriceModal(false)}
        title="ADD PRICE RULE"
      >
        <form onSubmit={handleSavePriceDetail} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Party / Customer Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={newPriceParty}
                onChange={(e) => setNewPriceParty(e.target.value)}
                placeholder="e.g. AJS or Metro Infrastructure"
                className="h-9 text-xs"
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Price Category
                </label>
                <select
                  value={newPriceCategory}
                  onChange={(e) => setNewPriceCategory(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-bold"
                >
                  <option value="Retail">Retail (lightsalmon)</option>
                  <option value="Wholesale">Wholesale (khaki)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Product
                </label>
                <select
                  value={newPriceProduct}
                  onChange={(e) => setNewPriceProduct(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-bold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Min Qty
                </label>
                <Input
                  value={newPriceMinQty}
                  onChange={(e) => setNewPriceMinQty(e.target.value)}
                  placeholder="1 CFT"
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Rate (1) ₹ <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  type="number"
                  step="0.1"
                  value={newPriceRate1}
                  onChange={(e) => setNewPriceRate1(e.target.value)}
                  placeholder="36.5"
                  className="h-9 text-xs font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Rate (2) ₹
                </label>
                <Input
                  type="number"
                  step="0.1"
                  value={newPriceRate2}
                  onChange={(e) => setNewPriceRate2(e.target.value)}
                  placeholder="36.5"
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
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
              className="h-8 px-5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
            >
              Save Price Rule
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 9. MODAL: ADD PRICE CATEGORY                              */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddCategoryModal}
        onClose={() => setShowAddCategoryModal(false)}
        title="ADD PRICE CATEGORY"
      >
        <form onSubmit={handleSavePriceCategory} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Category Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Bulk Commercial or Govt Tender"
                className="h-9 text-xs font-bold"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Color Tag Theme
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { name: 'lightsalmon', bg: '#FFA07A', label: 'Light Salmon' },
                  { name: 'khaki', bg: '#F0E68C', label: 'Khaki' },
                  { name: 'lightblue', bg: '#ADD8E6', label: 'Light Blue' },
                  { name: 'lightgreen', bg: '#90EE90', label: 'Light Green' },
                  { name: 'plum', bg: '#DDA0DD', label: 'Plum' },
                ].map((col) => (
                  <button
                    key={col.name}
                    type="button"
                    onClick={() => setNewCategoryColor(col.name)}
                    className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-all ${
                      newCategoryColor === col.name
                        ? 'border-[#FF5A36] ring-2 ring-[#FF5A36]/20'
                        : 'border-black/[0.08] dark:border-white/[0.08]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: col.bg }}
                    />
                    <span className="text-[11px] font-semibold truncate">{col.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddCategoryModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
            >
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 10. MODAL: ADD FREIGHT CONFIG                             */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddFreightConfigModal}
        onClose={() => setShowAddFreightConfigModal(false)}
        title="ADD FREIGHT CONFIGURATION"
      >
        <form onSubmit={handleSaveFreightConfig} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Destination Place <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  value={newFreightPlace}
                  onChange={(e) => setNewFreightPlace(e.target.value)}
                  placeholder="e.g. Calicut Bypass or Kondotty"
                  className="h-9 text-xs font-semibold"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Route Category
                </label>
                <select
                  value={newFreightCategory}
                  onChange={(e) => setNewFreightCategory(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-bold"
                >
                  <option value="General">General Route</option>
                  <option value="Highway">Highway Stretch</option>
                  <option value="Local">Local Proximity</option>
                  <option value="Hilly">High Altitude / Ghat Road</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Party / Customer
                </label>
                <Input
                  value={newFreightParty}
                  onChange={(e) => setNewFreightParty(e.target.value)}
                  placeholder="e.g. Latheef or Metro Infrastructure"
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Vehicle (Optional)
                </label>
                <Input
                  value={newFreightVehicle}
                  onChange={(e) => setNewFreightVehicle(e.target.value)}
                  placeholder="e.g. KL 10 AR 7706 or Leave Blank"
                  className="h-9 text-xs font-mono uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Min Qty
                </label>
                <Input
                  type="number"
                  value={newFreightMinQty}
                  onChange={(e) => setNewFreightMinQty(e.target.value)}
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Rent (₹) <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  type="number"
                  value={newFreightRent}
                  onChange={(e) => setNewFreightRent(e.target.value)}
                  placeholder="1800"
                  className="h-9 text-xs font-mono font-bold text-zinc-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Driver Bata (₹)
                </label>
                <Input
                  type="number"
                  value={newFreightBata}
                  onChange={(e) => setNewFreightBata(e.target.value)}
                  placeholder="0"
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Wage (₹)
                </label>
                <Input
                  type="number"
                  value={newFreightWage}
                  onChange={(e) => setNewFreightWage(e.target.value)}
                  placeholder="0"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddFreightConfigModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
            >
              Save Freight Rule
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 11. MODAL: ADD INVOICE BATCH                              */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddInvoiceBatchModal}
        onClose={() => setShowAddInvoiceBatchModal(false)}
        title="ADD SALE BILL INVOICE BATCH"
      >
        <form onSubmit={handleSaveInvoiceBatch} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Effective Date
                </label>
                <Input
                  value={newBatchDate}
                  onChange={(e) => setNewBatchDate(e.target.value)}
                  className="h-9 text-xs font-mono"
                  placeholder="DD-MM-YYYY"
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Firm GST / Business Name
                </label>
                <Input
                  value={newBatchFirmGst}
                  onChange={(e) => setNewBatchFirmGst(e.target.value)}
                  className="h-9 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Batch Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={newBatchName}
                onChange={(e) => setNewBatchName(e.target.value)}
                placeholder="e.g. Sale Start Up or GST B2B 2026"
                className="h-9 text-xs font-bold"
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Tax Applicable
                </label>
                <select
                  value={newBatchTax}
                  onChange={(e) => setNewBatchTax(e.target.value as 'Yes' | 'No')}
                  className="w-full h-9 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-bold"
                >
                  <option value="Yes">Yes (Tax Invoice)</option>
                  <option value="No">No (Retail / Non-GST)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  GST Type
                </label>
                <select
                  value={newBatchGstType}
                  onChange={(e) => setNewBatchGstType(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
                >
                  <option value="Regular B2B">Regular B2B</option>
                  <option value="Non-GST Retail">Non-GST Retail</option>
                  <option value="Composition">Composition</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  State Type
                </label>
                <select
                  value={newBatchStateType}
                  onChange={(e) => setNewBatchStateType(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold"
                >
                  <option value="Kerala (Intra-State)">Kerala (Intra-State)</option>
                  <option value="Inter-State">Inter-State</option>
                  <option value="Local Counter">Local Counter</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Start Number
                </label>
                <Input
                  type="number"
                  value={newBatchStartNo}
                  onChange={(e) => setNewBatchStartNo(e.target.value)}
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Prefix
                </label>
                <Input
                  value={newBatchPrefix}
                  onChange={(e) => setNewBatchPrefix(e.target.value)}
                  placeholder="SB/26-27/"
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Suffix
                </label>
                <Input
                  value={newBatchSuffix}
                  onChange={(e) => setNewBatchSuffix(e.target.value)}
                  placeholder="Optional"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddInvoiceBatchModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-8 px-5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
            >
              Save Invoice Batch
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 12. MODAL: ADD LEDGER (Screenshot 1 Match)                */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddLedgerModal}
        onClose={() => setShowAddLedgerModal(false)}
        title="ADD LEDGER"
      >
        <form onSubmit={handleSaveLedger} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ledger Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={newLedgerName}
                onChange={(e) => setNewLedgerName(e.target.value)}
                placeholder="e.g. Ali Water Service, Fuel Expense"
                className="h-9 text-xs font-semibold"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ledger Head (Category)
              </label>
              <select
                value={newLedgerHead}
                onChange={(e) => setNewLedgerHead(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800 text-xs font-bold"
              >
                {ledgerHeadsList.map((lh) => (
                  <option key={lh.id} value={lh.name}>
                    {lh.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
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
              className="h-8 px-5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
            >
              Save Ledger
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 13. MODAL: ADD LEDGER HEAD (Screenshot 1 Match)           */}
      {/* ========================================================= */}
      <Modal
        isOpen={showAddLedgerHeadModal}
        onClose={() => setShowAddLedgerHeadModal(false)}
        title="ADD LEDGER HEAD"
      >
        <form onSubmit={handleSaveLedgerHead} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ledger Head Name <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={newLedgerHeadName}
                onChange={(e) => setNewLedgerHeadName(e.target.value)}
                placeholder="e.g. Welfare Cess, Site Electricity"
                className="h-9 text-xs font-semibold"
                required
                autoFocus
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.08] dark:border-white/[0.08]">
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
              className="h-8 px-5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              Save Head
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
