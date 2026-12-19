'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  BookOpen,
  Search,
  RotateCcw,
  Plus,
  Printer,
  FileSpreadsheet,
  FileText,
  X,
  ChevronDown,
  ChevronUp,
  Calendar,
  Check,
  AlertTriangle,
  Wallet,
  Building2,
  CreditCard,
  Phone,
  MessageCircle,
  Eye,
  Sliders,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownLeft,
  Truck,
  Bookmark,
  ExternalLink,
  ChevronRight,
  Settings,
  Scale,
  DollarSign,
  Layers,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';

// ==========================================
// TYPES & DATA STRUCTURES (Internal only)
// ==========================================
type PageTab = 'OUTSTANDINGS' | 'ACCOUNTS' | 'CONFIGS';
type PartyCategory = 'Customer' | 'Supplier' | 'Third party' | 'Care of';
type BalanceFilter = 'ALL' | 'DR' | 'CR' | 'ZERO';

interface PartyOutstanding {
  id: string;
  serialNo: number;
  name: string;
  careOf: string;
  category: PartyCategory;
  phone: string;
  gstin?: string;
  crAmount: number;
  drAmount: number;
  closingBalance: number; // positive for Dr (receivable), negative for Cr (payable)
  lastDate: string;
  lastDoc: string;
}

interface DayBookEntry {
  id: string;
  serialNo: number;
  date: string;
  voucherType: 'Sale' | 'Purchase' | 'Receipt' | 'Payment' | 'Journal';
  description: string;
  particulars: string;
  vehicleNo?: string;
  product?: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

interface StatementEntry {
  id: string;
  date: string;
  docNo: string;
  type: string;
  particulars: string;
  debit: number;
  credit: number;
  balance: number;
}

// Initial Mock Parties Outstandings (Matching Legacy Screenshot details)
const SAMPLE_PARTIES: PartyOutstanding[] = [
  {
    id: 'p-01',
    serialNo: 1,
    name: 'AIS',
    careOf: 'Raneesh',
    category: 'Customer',
    phone: '+91 98471 20031',
    gstin: '32AABCA1122D1Z4',
    crAmount: 0,
    drAmount: 1073639.5,
    closingBalance: 1073639.5,
    lastDate: '12-09-2026',
    lastDoc: 'Sale: TI3123',
  },
  {
    id: 'p-02',
    serialNo: 2,
    name: 'ASLAM BOULDER',
    careOf: 'Office',
    category: 'Supplier',
    phone: '+91 94470 55432',
    gstin: '32AAAFB4455C1Z9',
    crAmount: 7000.0,
    drAmount: 0,
    closingBalance: -7000.0,
    lastDate: '11-09-2026',
    lastDoc: 'Purchase: PB1042',
  },
  {
    id: 'p-03',
    serialNo: 3,
    name: 'BICHAVA BOULDER',
    careOf: 'Mujeeb',
    category: 'Supplier',
    phone: '+91 98951 88992',
    gstin: '32AAGFB8899H1ZX',
    crAmount: 112000.0,
    drAmount: 0,
    closingBalance: -112000.0,
    lastDate: '10-09-2026',
    lastDoc: 'Purchase: PB1039',
  },
  {
    id: 'p-04',
    serialNo: 4,
    name: 'Bichava',
    careOf: 'Office',
    category: 'Customer',
    phone: '+91 97455 12345',
    gstin: '32AABCB7766M1Z2',
    crAmount: 0,
    drAmount: 265559.5,
    closingBalance: 265559.5,
    lastDate: '12-09-2026',
    lastDoc: 'Sale: TI3120',
  },
  {
    id: 'p-05',
    serialNo: 5,
    name: 'METRO INFRASTRUCTURE',
    careOf: 'Raneesh',
    category: 'Customer',
    phone: '+91 94471 22334',
    gstin: '32AAACM5566K1Z8',
    crAmount: 0,
    drAmount: 1245000.0,
    closingBalance: 1245000.0,
    lastDate: '12-09-2026',
    lastDoc: 'Sale: TI3124',
  },
  {
    id: 'p-06',
    serialNo: 6,
    name: 'SUNRISE HIGHWAYS JV',
    careOf: 'Office',
    category: 'Customer',
    phone: '+91 98950 11223',
    gstin: '32AAAFS9988C1Z0',
    crAmount: 0,
    drAmount: 3400000.0,
    closingBalance: 3400000.0,
    lastDate: '09-09-2026',
    lastDoc: 'Cash: REC-802',
  },
  {
    id: 'p-07',
    serialNo: 7,
    name: 'KAVUMKAL CRUSHERS',
    careOf: 'Mujeeb',
    category: 'Third party',
    phone: '+91 98462 77110',
    gstin: '32AABCK9900L1ZQ',
    crAmount: 45000.0,
    drAmount: 0,
    closingBalance: -45000.0,
    lastDate: '08-09-2026',
    lastDoc: 'Jobwork: JW-109',
  },
  {
    id: 'p-08',
    serialNo: 8,
    name: 'WESTERN GHATS MINING',
    careOf: 'Raneesh',
    category: 'Supplier',
    phone: '+91 98460 77881',
    gstin: '32AAAFW1122D1Z9',
    crAmount: 385000.0,
    drAmount: 0,
    closingBalance: -385000.0,
    lastDate: '12-09-2026',
    lastDoc: 'Purchase: PB1044',
  },
  {
    id: 'p-09',
    serialNo: 9,
    name: 'ROYAL CONSTRUCTIONS',
    careOf: 'Office',
    category: 'Customer',
    phone: '+91 94460 33445',
    gstin: '32AAACR2233P1Z5',
    crAmount: 0,
    drAmount: 512400.0,
    closingBalance: 512400.0,
    lastDate: '11-09-2026',
    lastDoc: 'Sale: TI3118',
  },
  {
    id: 'p-10',
    serialNo: 10,
    name: 'AL-HIND LOGISTICS & TIPPERS',
    careOf: 'Mujeeb',
    category: 'Supplier',
    phone: '+91 98470 99881',
    gstin: '32AABCA8877K1Z3',
    crAmount: 234000.0,
    drAmount: 0,
    closingBalance: -234000.0,
    lastDate: '12-09-2026',
    lastDoc: 'Journal: JE-942',
  },
  {
    id: 'p-11',
    serialNo: 11,
    name: 'CALICUT CITY PROJECTS',
    careOf: 'Raneesh',
    category: 'Customer',
    phone: '+91 94473 11220',
    gstin: '32AAACC1234B1Z7',
    crAmount: 0,
    drAmount: 890500.0,
    closingBalance: 890500.0,
    lastDate: '07-09-2026',
    lastDoc: 'Sale: TI3089',
  },
  {
    id: 'p-12',
    serialNo: 12,
    name: 'MALABAR EXPLOSIVES & BLASTING',
    careOf: 'Office',
    category: 'Supplier',
    phone: '+91 98952 44331',
    gstin: '32AABCM6677N1Z8',
    crAmount: 180000.0,
    drAmount: 0,
    closingBalance: -180000.0,
    lastDate: '05-09-2026',
    lastDoc: 'Purchase: PB1022',
  },
];

// Initial Day Book Records (Matching Legacy Koter Day Book Screenshot)
const SAMPLE_DAY_BOOK: DayBookEntry[] = [
  {
    id: 'db-01',
    serialNo: 1,
    date: '12-09-2026 12:27 PM',
    voucherType: 'Sale',
    description: 'Sale: TI3123',
    particulars: 'Dust - 350 CFT * 29 = 10150',
    vehicleNo: 'KL 65 G 7728',
    product: 'Dust',
    debit: 10150.0,
    credit: 0,
    runningBalance: 95149589.2,
  },
  {
    id: 'db-02',
    serialNo: 2,
    date: '12-09-2026 11:45 AM',
    voucherType: 'Sale',
    description: 'Sale: TI3122',
    particulars: '20mm Metal - 420 CFT * 34 = 14280',
    vehicleNo: 'KL 11 AC 766',
    product: '20mm Metal',
    debit: 14280.0,
    credit: 0,
    runningBalance: 95139439.2,
  },
  {
    id: 'db-03',
    serialNo: 3,
    date: '12-09-2026 11:10 AM',
    voucherType: 'Receipt',
    description: 'Cash Receipt: REC-805',
    particulars: 'AIS - On Account Part Settlement (Cash)',
    debit: 0,
    credit: 50000.0,
    runningBalance: 95125159.2,
  },
  {
    id: 'db-04',
    serialNo: 4,
    date: '12-09-2026 10:30 AM',
    voucherType: 'Purchase',
    description: 'Purchase: PB1044',
    particulars: 'Western Ghats Mining - Boulders 32.40 MT @ 380',
    vehicleNo: 'KL 10 CD 8901',
    product: 'Boulder',
    debit: 0,
    credit: 12312.0,
    runningBalance: 95175159.2,
  },
  {
    id: 'db-05',
    serialNo: 5,
    date: '12-09-2026 10:05 AM',
    voucherType: 'Sale',
    description: 'Sale: TI3121',
    particulars: 'M-Sand - 400 CFT * 36 = 14400',
    vehicleNo: 'KL 11 AG 999',
    product: 'M-Sand',
    debit: 14400.0,
    credit: 0,
    runningBalance: 95187471.2,
  },
  {
    id: 'db-06',
    serialNo: 6,
    date: '12-09-2026 09:20 AM',
    voucherType: 'Payment',
    description: 'Diesel Account: PAY-912',
    particulars: 'Diesel Filling for Tipper KL 65 G 7728 (85 L)',
    vehicleNo: 'KL 65 G 7728',
    product: 'Diesel',
    debit: 0,
    credit: 8075.0,
    runningBalance: 95173071.2,
  },
  {
    id: 'db-07',
    serialNo: 7,
    date: '11-09-2026 05:40 PM',
    voucherType: 'Sale',
    description: 'Sale: TI3120',
    particulars: 'GSB - 500 CFT * 22 = 11000',
    vehicleNo: 'KL 01 AM 9438',
    product: 'GSB',
    debit: 11000.0,
    credit: 0,
    runningBalance: 95181146.2,
  },
  {
    id: 'db-08',
    serialNo: 8,
    date: '11-09-2026 04:15 PM',
    voucherType: 'Receipt',
    description: 'Bank Transfer: REC-804',
    particulars: 'Metro Infrastructure - NEFT against Sale TI3110',
    debit: 0,
    credit: 200000.0,
    runningBalance: 95170146.2,
  },
  {
    id: 'db-09',
    serialNo: 9,
    date: '11-09-2026 02:30 PM',
    voucherType: 'Journal',
    description: 'Journal: JE-941',
    particulars: 'Tipper Rent Adjustment: KL 11 BM 6537 (12 Trips)',
    vehicleNo: 'KL 11 BM 6537',
    product: 'Rent',
    debit: 0,
    credit: 18000.0,
    runningBalance: 95370146.2,
  },
  {
    id: 'db-10',
    serialNo: 10,
    date: '11-09-2026 11:00 AM',
    voucherType: 'Sale',
    description: 'Sale: TI3119',
    particulars: '10mm Metal - 300 CFT * 32 = 9600',
    vehicleNo: 'KL 11 BN 1787',
    product: '10mm Metal',
    debit: 9600.0,
    credit: 0,
    runningBalance: 95388146.2,
  },
];

export default function AccountsPage() {
  const toast = useToast();

  // Active Tab
  const [activeTab, setActiveTab] = useState<PageTab>('OUTSTANDINGS');

  // Outstandings Filter State
  const [isSearchOpen, setIsSearchOpen] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [careOfFilter, setCareOfFilter] = useState<string>('ALL');
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('ALL');
  const [asOnDate, setAsOnDate] = useState('2026-09-12');
  const [quickSearch, setQuickSearch] = useState('');
  const [perPage, setPerPage] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Day Book Filter State
  const [dayBookSearch, setDayBookSearch] = useState('');
  const [dayBookVoucherType, setDayBookVoucherType] = useState<string>('ALL');
  const [dayBookFromDate, setDayBookFromDate] = useState('2026-09-01');
  const [dayBookToDate, setDayBookToDate] = useState('2026-09-12');

  // Party Statement Drawer / Modal State
  const [selectedParty, setSelectedParty] = useState<PartyOutstanding | null>(null);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);

  // Voucher Detail Modal State
  const [selectedVoucher, setSelectedVoucher] = useState<DayBookEntry | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Filtered Outstandings Data
  const filteredParties = useMemo(() => {
    return SAMPLE_PARTIES.filter((party) => {
      // Category filter
      if (categoryFilter !== 'ALL' && party.category !== categoryFilter) {
        return false;
      }
      // Care of filter
      if (careOfFilter !== 'ALL' && party.careOf !== careOfFilter) {
        return false;
      }
      // Balance type filter
      if (balanceFilter === 'DR' && party.drAmount <= 0) return false;
      if (balanceFilter === 'CR' && party.crAmount <= 0) return false;
      if (balanceFilter === 'ZERO' && party.drAmount !== 0 && party.crAmount !== 0) return false;

      // Quick search
      if (quickSearch.trim()) {
        const q = quickSearch.toLowerCase();
        const matchesName = party.name.toLowerCase().includes(q);
        const matchesCareOf = party.careOf.toLowerCase().includes(q);
        const matchesPhone = party.phone.toLowerCase().includes(q);
        const matchesGstin = party.gstin?.toLowerCase().includes(q) ?? false;
        return matchesName || matchesCareOf || matchesPhone || matchesGstin;
      }

      return true;
    });
  }, [categoryFilter, careOfFilter, balanceFilter, quickSearch]);

  // Outstandings Summary Totals
  const totals = useMemo(() => {
    const totalDr = SAMPLE_PARTIES.reduce((acc, p) => acc + p.drAmount, 0);
    const totalCr = SAMPLE_PARTIES.reduce((acc, p) => acc + p.crAmount, 0);
    const net = totalDr - totalCr;
    return {
      totalDr,
      totalCr,
      net,
      totalCount: SAMPLE_PARTIES.length,
      drCount: SAMPLE_PARTIES.filter((p) => p.drAmount > 0).length,
      crCount: SAMPLE_PARTIES.filter((p) => p.crAmount > 0).length,
    };
  }, []);

  // Filtered Day Book Data
  const filteredDayBook = useMemo(() => {
    return SAMPLE_DAY_BOOK.filter((entry) => {
      if (dayBookVoucherType !== 'ALL' && entry.voucherType !== dayBookVoucherType) {
        return false;
      }
      if (dayBookSearch.trim()) {
        const q = dayBookSearch.toLowerCase();
        const matchesDesc = entry.description.toLowerCase().includes(q);
        const matchesPart = entry.particulars.toLowerCase().includes(q);
        const matchesVeh = entry.vehicleNo?.toLowerCase().includes(q) ?? false;
        const matchesProd = entry.product?.toLowerCase().includes(q) ?? false;
        return matchesDesc || matchesPart || matchesVeh || matchesProd;
      }
      return true;
    });
  }, [dayBookVoucherType, dayBookSearch]);

  // Sample Statement entries for modal
  const statementRecords: StatementEntry[] = useMemo(() => {
    if (!selectedParty) return [];
    return [
      {
        id: 'st-01',
        date: '01-09-2026',
        docNo: 'OB',
        type: 'Opening',
        particulars: 'Opening Balance Brought Forward',
        debit: selectedParty.drAmount > 0 ? selectedParty.drAmount * 0.7 : 0,
        credit: selectedParty.crAmount > 0 ? selectedParty.crAmount * 0.8 : 0,
        balance: selectedParty.drAmount > 0 ? selectedParty.drAmount * 0.7 : -selectedParty.crAmount * 0.8,
      },
      {
        id: 'st-02',
        date: '05-09-2026',
        docNo: 'TI3102',
        type: 'Sale',
        particulars: '20mm Aggregates 18.5 T (KL 65 G 7728)',
        debit: 18500.0,
        credit: 0,
        balance: (selectedParty.drAmount > 0 ? selectedParty.drAmount * 0.7 : 0) + 18500,
      },
      {
        id: 'st-03',
        date: '08-09-2026',
        docNo: 'REC-780',
        type: 'Receipt',
        particulars: 'Payment received via RTGS Bank Ref #99281',
        debit: 0,
        credit: 50000.0,
        balance: (selectedParty.drAmount > 0 ? selectedParty.drAmount * 0.7 : 0) + 18500 - 50000,
      },
      {
        id: 'st-04',
        date: '12-09-2026',
        docNo: selectedParty.lastDoc,
        type: 'Sale',
        particulars: 'M-Sand 400 CFT @ ₹36/CFT Delivered',
        debit: selectedParty.drAmount > 0 ? selectedParty.drAmount - ((selectedParty.drAmount * 0.7) + 18500 - 50000) : 0,
        credit: selectedParty.crAmount > 0 ? selectedParty.crAmount * 0.2 : 0,
        balance: selectedParty.closingBalance,
      },
    ];
  }, [selectedParty]);

  const handleOpenStatement = (party: PartyOutstanding) => {
    setSelectedParty(party);
    setIsStatementModalOpen(true);
  };

  const handleOpenVoucher = (entry: DayBookEntry) => {
    setSelectedVoucher(entry);
    setIsVoucherModalOpen(true);
  };

  const handleResetFilters = () => {
    setCategoryFilter('ALL');
    setCareOfFilter('ALL');
    setBalanceFilter('ALL');
    setQuickSearch('');
    setAsOnDate('2026-09-12');
    toast.show('Filters reset to default', 'info');
  };

  return (
    <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11] text-neutral-900 dark:text-neutral-100 pb-16 font-sans">
      {/* ========================================================================= */}
      {/* TOP HEADER BAR (Finexy Modern Pill Style)                                 */}
      {/* ========================================================================= */}
      <div className="bg-white/90 dark:bg-[#18181b]/90 border-b border-black/[0.04] dark:border-white/[0.06] px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          {/* Main Module Pill Tabs with Liquid Glass Gliding Pill & Sound */}
          <SegmentedTabs
            activeTab={activeTab}
            onChange={(tabId) => setActiveTab(tabId as any)}
            layoutId="accountsModuleTabPill"
            tabs={[
              { id: 'OUTSTANDINGS', label: 'Outstandings' },
              { id: 'ACCOUNTS', label: 'Day Book' },
              { id: 'CONFIGS', label: 'Configs' },
            ]}
          />

          <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1 hidden sm:block" />

          {/* Quick Action Button with Finexy Gradient Orange */}
          <button
            onClick={() => toast.show('Opening quick receipt voucher...', 'info')}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-5 finexy-gradient-orange text-white text-xs font-bold rounded-full shadow-md shadow-[#FF5A36]/20 hover:opacity-95 transition-all leading-none whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ADD VOUCHER</span>
          </button>
        </div>

        {/* Right Badge Identifier */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-1.5 bg-neutral-950 dark:bg-white dark:text-neutral-950 text-white rounded-full text-xs font-bold tracking-wider uppercase shadow-xs">
            <span className="w-2 h-2 rounded-full bg-[#FF4D26]" />
            <span>ACCOUNTS</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: OUTSTANDINGS (Parties's Outstandings View)                          */}
      {/* ========================================================================= */}
      {activeTab === 'OUTSTANDINGS' && (
        <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
          {/* SEARCH OUTSTANDINGS ACCORDION */}
          <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] overflow-hidden transition-all">
            <div
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="px-5 py-3.5 bg-neutral-50/50 dark:bg-zinc-800/40 border-b border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-neutral-900 dark:text-white">
                <Search className="w-3.5 h-3.5 text-[#FF4D26]" />
                <span className="tracking-wide uppercase">SEARCH OUTSTANDINGS</span>
                <RotateCcw
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetFilters();
                  }}
                  className="w-3 h-3 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer ml-1"
                />
              </div>
              <div className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200">
                {isSearchOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </div>

            {isSearchOpen && (
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs bg-white dark:bg-[#18181b]">
                {/* 1. Party Category */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                    Party Category
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full bg-white dark:bg-[#252529] border border-[#e5e7eb] dark:border-[#38383e] rounded px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                  >
                    <option value="ALL">All Categories</option>
                    <option value="Customer">Customer</option>
                    <option value="Supplier">Supplier</option>
                    <option value="Third party">Third party</option>
                    <option value="Care of">Care of</option>
                  </select>
                </div>

                {/* 2. Care Of */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                    Care Of
                  </label>
                  <select
                    value={careOfFilter}
                    onChange={(e) => setCareOfFilter(e.target.value)}
                    className="w-full bg-white dark:bg-[#252529] border border-[#e5e7eb] dark:border-[#38383e] rounded px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                  >
                    <option value="ALL">All Care Of</option>
                    <option value="Raneesh">Raneesh</option>
                    <option value="Office">Office</option>
                    <option value="Mujeeb">Mujeeb</option>
                  </select>
                </div>

                {/* 3. Balance Type */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                    Balance Type
                  </label>
                  <select
                    value={balanceFilter}
                    onChange={(e) => setBalanceFilter(e.target.value as BalanceFilter)}
                    className="w-full bg-white dark:bg-[#252529] border border-[#e5e7eb] dark:border-[#38383e] rounded px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                  >
                    <option value="ALL">All Balances (Dr & Cr)</option>
                    <option value="DR">Dr (Receivable from Customer)</option>
                    <option value="CR">Cr (Payable to Supplier)</option>
                    <option value="ZERO">Zero / Cleared</option>
                  </select>
                </div>

                {/* 4. As On Date */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                    As On Date
                  </label>
                  <input
                    type="date"
                    value={asOnDate}
                    onChange={(e) => setAsOnDate(e.target.value)}
                    className="w-full bg-white dark:bg-[#252529] border border-[#e5e7eb] dark:border-[#38383e] rounded px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                  />
                </div>

                {/* 5. Filter Action */}
                <div className="flex items-end gap-2">
                  <button
                    onClick={() => toast.success('Outstandings recalculated as on ' + asOnDate)}
                    className="flex-1 bg-neutral-950 hover:bg-neutral-800 text-white py-2 px-4 rounded-xl text-xs font-bold transition-all shadow-xs"
                  >
                    APPLY
                  </button>
                  <button
                    onClick={handleResetFilters}
                    className="bg-neutral-100 dark:bg-zinc-800 hover:bg-neutral-200 dark:hover:bg-zinc-700 text-neutral-700 dark:text-neutral-300 py-2 px-3 rounded-xl text-xs transition-colors font-medium"
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* SUMMARY CARDS STRIP (Finexy Style) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* CARD 1: Total Receivables */}
            <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] finexy-card-interactive flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Total Receivables (Dr)
                  </span>
                  <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-2">
                  ₹{totals.totalDr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="text-[11px] text-neutral-500 mt-3 pt-2.5 border-t border-neutral-100 dark:border-zinc-800 flex items-center justify-between">
                <span>{totals.drCount} Customer Accounts</span>
                <span className="text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full text-[10px]">Debit</span>
              </div>
            </div>

            {/* CARD 2: Total Payables */}
            <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] finexy-card-interactive flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Total Payables (Cr)
                  </span>
                  <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600">
                    <TrendingDown className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-2">
                  ₹{totals.totalCr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="text-[11px] text-neutral-500 mt-3 pt-2.5 border-t border-neutral-100 dark:border-zinc-800 flex items-center justify-between">
                <span>{totals.crCount} Supplier Accounts</span>
                <span className="text-rose-600 font-bold bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-full text-[10px]">Credit</span>
              </div>
            </div>

            {/* CARD 3: Net Outstanding Position (Signature Gradient Black Obsidian Card) */}
            <div className="finexy-gradient-black rounded-3xl p-5 shadow-lg finexy-card-interactive flex flex-col justify-between text-white">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-300">
                    Net Outstanding Position
                  </span>
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white">
                    <Scale className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono tracking-tight text-white mt-2">
                  ₹{Math.abs(totals.net).toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                  <span className="text-sm font-bold text-[#FF6B4A]">{totals.net >= 0 ? 'Dr' : 'Cr'}</span>
                </div>
              </div>
              <div className="text-[11px] text-neutral-400 mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                <span>Active Ledger Balance</span>
                <span className="font-bold text-white bg-white/20 px-2 py-0.5 rounded-full text-[10px]">
                  {totals.net >= 0 ? 'Net Receivable' : 'Net Payable'}
                </span>
              </div>
            </div>

            {/* CARD 4: Total Registered Parties */}
            <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] finexy-card-interactive flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Total Parties
                  </span>
                  <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-zinc-800 flex items-center justify-center text-neutral-700 dark:text-neutral-300">
                    <Building2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-neutral-950 dark:text-white mt-2">
                  {totals.totalCount} <span className="text-sm font-normal text-neutral-400">Parties</span>
                </div>
              </div>
              <div className="text-[11px] text-neutral-500 mt-3 pt-2.5 border-t border-neutral-100 dark:border-zinc-800 flex items-center justify-between">
                <span>As of {asOnDate}</span>
                <span className="text-emerald-600 font-semibold">100% Balanced</span>
              </div>
            </div>
          </div>

          {/* SUB-BAR (Finexy Clean White Card) */}
          <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
            {/* Left Counter & Per Page */}
            <div className="flex items-center gap-3">
              <span className="font-bold text-neutral-900 dark:text-white">
                1-{Math.min(perPage, filteredParties.length)} OF {filteredParties.length} RECORDS
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={perPage}
                  onChange={(e) => setPerPage(Number(e.target.value))}
                  className="bg-neutral-50 dark:bg-zinc-800 border border-neutral-200 dark:border-zinc-700 rounded-full px-2.5 py-1 text-xs text-neutral-700 dark:text-neutral-200"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                </select>
              </div>
            </div>

            {/* Middle Action Icons */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => toast.success('Exporting Outstandings as PDF...')}
                title="Export PDF"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-950 hover:bg-neutral-800 text-white rounded-full text-xs font-semibold shadow-2xs transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                onClick={() => toast.success('Exporting Outstandings to Excel...')}
                title="Export Excel"
                className="flex items-center gap-1.5 px-3 py-1.5 finexy-gradient-orange text-white rounded-full text-xs font-semibold shadow-2xs transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                onClick={() => window.print()}
                title="Print Report"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 dark:bg-zinc-800 hover:bg-neutral-200 text-neutral-800 dark:text-neutral-200 rounded-full text-xs font-semibold transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>

            {/* Right Quick Search */}
            <div className="flex items-center gap-1">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Quick search... (/)"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  className="bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-full pl-3 pr-8 py-1 text-xs text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-900 w-44 sm:w-56"
                />
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {/* TABLE CONTAINER (Finexy Pure White Card) */}
          <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.04)] overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 dark:border-zinc-800/80 flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-900 dark:text-white">
                Parties&apos;s Outstandings on {asOnDate}
              </span>
              <span className="text-[11px] text-neutral-400">
                Sorted by Closing Balance
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50/60 dark:bg-zinc-800/30 text-neutral-500 dark:text-neutral-400 border-b border-neutral-100 dark:border-zinc-800 font-semibold">
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4 min-w-[200px]">NAME</th>
                  <th className="py-3 px-4 min-w-[110px]">CARE OF</th>
                  <th className="py-3 px-4 text-right min-w-[130px]">CR</th>
                  <th className="py-3 px-4 text-right min-w-[130px]">DR</th>
                  <th className="py-3 px-4 text-right min-w-[150px]">CLOSING</th>
                  <th className="py-3 px-4 text-center min-w-[130px]">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/60">
                {filteredParties.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-rose-500 font-semibold">
                      ⚠️ NO RESULTS FOUND
                    </td>
                  </tr>
                ) : (
                  filteredParties.slice(0, perPage).map((party, idx) => {
                    const isDr = party.drAmount > 0;
                    const isCr = party.crAmount > 0;

                    return (
                      <tr
                        key={party.id}
                        className="hover:bg-neutral-50/80 dark:hover:bg-zinc-800/40 transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-3 px-4 text-center text-neutral-400 font-mono">
                          {idx + 1}
                        </td>

                        {/* Name + Category badge */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-neutral-900 dark:text-white hover:text-[#FF4D26] cursor-pointer transition-colors" onClick={() => handleOpenStatement(party)}>
                              {party.name}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${
                                party.category === 'Customer'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                                  : party.category === 'Supplier'
                                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                                  : 'bg-neutral-100 dark:bg-zinc-800 text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current" />
                              <span>{party.category}</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-400 flex items-center gap-2 mt-0.5 font-normal">
                            <span>{party.phone}</span>
                            {party.gstin && <span className="font-mono text-[10px]">• GST: {party.gstin}</span>}
                          </div>
                        </td>

                        {/* Care Of */}
                        <td className="py-2.5 px-3 font-medium text-neutral-700 dark:text-neutral-300">
                          {party.careOf || '-'}
                        </td>

                        {/* Credit Amount */}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-700 dark:text-rose-400">
                          {isCr ? `${party.crAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Cr` : '0.00'}
                        </td>

                        {/* Debit Amount */}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {isDr ? `${party.drAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Dr` : '0.00'}
                        </td>

                        {/* Closing Balance */}
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {party.drAmount > 0 ? (
                            <span className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded">
                              {party.drAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Dr
                            </span>
                          ) : party.crAmount > 0 ? (
                            <span className="text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded">
                              {party.crAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Cr
                            </span>
                          ) : (
                            <span className="text-neutral-500">0.00</span>
                          )}
                        </td>

                        {/* Action Icons */}
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Statement icon (Cyan) */}
                            <button
                              onClick={() => handleOpenStatement(party)}
                              title="View Ledger Statement"
                              className="w-7 h-7 rounded-full bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-200 dark:hover:bg-cyan-800 flex items-center justify-center transition-colors"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>

                            {/* WhatsApp Reminder (Emerald) */}
                            <button
                              onClick={() =>
                                toast.success(
                                  `WhatsApp statement link generated for ${party.name} (${party.phone})`
                                )
                              }
                              title="Send WhatsApp Reminder"
                              className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-800 flex items-center justify-center transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>

                            {/* Print mini statement */}
                            <button
                              onClick={() => {
                                handleOpenStatement(party);
                                setTimeout(() => window.print(), 300);
                              }}
                              title="Print Statement"
                              className="w-7 h-7 rounded-full bg-[#FFF0EB] dark:bg-[#FF5A36]/20 text-[#FF5A36] dark:text-[#FFA38C] hover:bg-[#FFE5DC] dark:hover:bg-[#FF5A36]/30 flex items-center justify-center transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {/* Footer Summary Row */}
              {filteredParties.length > 0 && (
                <tfoot>
                  <tr className="bg-[#f8f9fa] dark:bg-[#202025] font-bold text-neutral-800 dark:text-neutral-200 border-t-2 border-[#e5e7eb] dark:border-[#38383e]">
                    <td colSpan={3} className="py-2.5 px-3 text-right">
                      PAGE TOTAL:
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-700 dark:text-rose-400">
                      ₹
                      {filteredParties
                        .slice(0, perPage)
                        .reduce((acc, p) => acc + p.crAmount, 0)
                        .toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                      Cr
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-700 dark:text-emerald-400">
                      ₹
                      {filteredParties
                        .slice(0, perPage)
                        .reduce((acc, p) => acc + p.drAmount, 0)
                        .toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                      Dr
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#FF5A36] dark:text-[#FFA38C]">
                      ₹
                      {Math.abs(
                        filteredParties
                          .slice(0, perPage)
                          .reduce((acc, p) => acc + (p.drAmount - p.crAmount), 0)
                      ).toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                      {filteredParties
                        .slice(0, perPage)
                        .reduce((acc, p) => acc + (p.drAmount - p.crAmount), 0) >= 0
                        ? 'Dr'
                        : 'Cr'}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>

            {/* Pagination Controls */}
            <div className="px-4 py-2.5 bg-[#f8f9fa] dark:bg-[#202024] border-t border-[#f3f4f6] dark:border-[#2a2a2d] flex items-center justify-between text-xs">
              <div className="text-neutral-500">
                Showing 1 to {Math.min(perPage, filteredParties.length)} of {filteredParties.length} entries
              </div>
              <div className="flex items-center gap-1">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-[#e5e7eb] dark:border-[#38383e] bg-white dark:bg-[#252529] hover:bg-neutral-100 dark:hover:bg-[#2c2c31] disabled:opacity-50"
                >
                  Prev
                </button>
                <button className="px-2.5 py-1 rounded bg-[#FF5A36] text-white font-bold">
                  1
                </button>
                <button className="px-2.5 py-1 rounded border border-[#e5e7eb] dark:border-[#38383e] bg-white dark:bg-[#252529] hover:bg-neutral-100 dark:hover:bg-[#2c2c31]">
                  2
                </button>
                <button className="px-2.5 py-1 rounded border border-[#e5e7eb] dark:border-[#38383e] bg-white dark:bg-[#252529] hover:bg-neutral-100 dark:hover:bg-[#2c2c31]">
                  3
                </button>
                <button
                  onClick={() => toast.show('Page 2 loaded', 'info')}
                  className="px-2.5 py-1 rounded border border-[#e5e7eb] dark:border-[#38383e] bg-white dark:bg-[#252529] hover:bg-neutral-100 dark:hover:bg-[#2c2c31]"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: ACCOUNTS / DAY BOOK (Finexy Pure White Aesthetic)                  */}
      {/* ========================================================================= */}
      {activeTab === 'ACCOUNTS' && (
        <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
          {/* Day Book Filter Card (Finexy Pure White Card) */}
          <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100 dark:border-zinc-800 mb-4">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#FF4D26]" />
                <span>DAY BOOK (Bank, Office Excluded) From 01-09-2026 Up To 12-09-2026</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toast.success('Refreshing Day Book entries...')}
                  className="px-3 py-1.5 bg-neutral-950 hover:bg-neutral-800 text-white rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>REFRESH</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={dayBookFromDate}
                  onChange={(e) => setDayBookFromDate(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  Up To Date
                </label>
                <input
                  type="date"
                  value={dayBookToDate}
                  onChange={(e) => setDayBookToDate(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  Voucher Type
                </label>
                <select
                  value={dayBookVoucherType}
                  onChange={(e) => setDayBookVoucherType(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                >
                  <option value="ALL">All Types (Sale, Purchase, Cash)</option>
                  <option value="Sale">Sale Vouchers</option>
                  <option value="Purchase">Purchase Inward</option>
                  <option value="Receipt">Receipts</option>
                  <option value="Payment">Payments</option>
                  <option value="Journal">Journals</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  Filter Vehicle / Product
                </label>
                <input
                  type="text"
                  placeholder="e.g. KL 65 G 7728 or Dust"
                  value={dayBookSearch}
                  onChange={(e) => setDayBookSearch(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <div className="flex items-end gap-2">
                <button
                  onClick={() => toast.success('Applied Day Book date filter')}
                  className="flex-1 finexy-gradient-orange text-white py-2 px-4 rounded-xl text-xs font-bold shadow-xs hover:opacity-95 transition-all"
                >
                  SEARCH
                </button>
                <button
                  onClick={() => {
                    setDayBookSearch('');
                    setDayBookVoucherType('ALL');
                    setDayBookFromDate('2026-09-01');
                    setDayBookToDate('2026-09-12');
                  }}
                  className="bg-neutral-100 dark:bg-zinc-800 hover:bg-neutral-200 dark:hover:bg-zinc-700 text-neutral-700 dark:text-neutral-300 py-2 px-3 rounded-xl text-xs transition-colors font-medium"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* DAY BOOK METRIC SUMMARY CARDS (Finexy Style) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] finexy-card-interactive flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Total Day Debits (Inflow)
                </span>
                <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-2">
                  ₹1,24,65,800.00
                </div>
              </div>
              <div className="text-[11px] text-neutral-400 mt-3 pt-2.5 border-t border-neutral-100 dark:border-zinc-800">
                Crusher Sales & Recoveries
              </div>
            </div>

            <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] finexy-card-interactive flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Total Day Credits (Outflow)
                </span>
                <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-2">
                  ₹33,16,210.80
                </div>
              </div>
              <div className="text-[11px] text-neutral-400 mt-3 pt-2.5 border-t border-neutral-100 dark:border-zinc-800">
                Boulders, Diesel & Expenses
              </div>
            </div>

            <div className="finexy-gradient-black rounded-3xl p-5 shadow-lg finexy-card-interactive flex flex-col justify-between text-white">
              <div>
                <span className="text-xs font-bold text-neutral-300">
                  Net Period Movement
                </span>
                <div className="text-2xl font-black font-mono tracking-tight text-white mt-2">
                  ₹91,49,589.20 <span className="text-sm font-bold text-[#FF6B4A]">Dr</span>
                </div>
              </div>
              <div className="text-[11px] text-neutral-400 mt-3 pt-2.5 border-t border-white/10">
                Surplus Operating Flow
              </div>
            </div>

            <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] finexy-card-interactive flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Cumulative Day Balance
                </span>
                <div className="text-2xl font-black font-mono text-neutral-950 dark:text-white mt-2">
                  ₹9,51,49,589.20 <span className="text-xs text-neutral-400 font-normal">Dr</span>
                </div>
              </div>
              <div className="text-[11px] text-neutral-400 mt-3 pt-2.5 border-t border-neutral-100 dark:border-zinc-800">
                As on 12-09-2026 EOD
              </div>
            </div>
          </div>

          {/* DAY BOOK SUB-BAR */}
          <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="font-bold text-neutral-900 dark:text-white">
                1-{filteredDayBook.length} OF {filteredDayBook.length} RECORDS
              </span>
              <span className="text-neutral-400">| Per Page (10)</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => toast.success('Exporting Day Book as PDF...')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-950 hover:bg-neutral-800 text-white rounded-full text-xs font-semibold shadow-2xs transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                onClick={() => toast.success('Exporting Day Book to Excel...')}
                className="flex items-center gap-1.5 px-3 py-1.5 finexy-gradient-orange text-white rounded-full text-xs font-semibold shadow-2xs transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 dark:bg-zinc-800 hover:bg-neutral-200 text-neutral-800 dark:text-neutral-200 rounded-full text-xs font-semibold transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* DAY BOOK DATA TABLE (Finexy Pure White Rounded-3xl Card) */}
          <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.04)] overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50/60 dark:bg-zinc-800/30 text-neutral-500 dark:text-neutral-400 border-b border-neutral-100 dark:border-zinc-800 font-semibold">
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4 min-w-[130px]">DATE</th>
                  <th className="py-3 px-4 min-w-[240px]">DESCRIPTION</th>
                  <th className="py-3 px-4 min-w-[120px]">VEHICLE</th>
                  <th className="py-3 px-4 min-w-[150px]">PRODUCTS</th>
                  <th className="py-3 px-4 text-right min-w-[110px]">DEBIT</th>
                  <th className="py-3 px-4 text-right min-w-[110px]">CREDIT</th>
                  <th className="py-3 px-4 text-right min-w-[140px]">BALANCE</th>
                  <th className="py-3 px-4 text-center min-w-[90px]">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/60">
                {filteredDayBook.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-[#fcfbf9] dark:hover:bg-[#212126] transition-colors"
                  >
                    {/* Index */}
                    <td className="py-2.5 px-3 text-center text-neutral-500 font-mono">
                      {idx + 1}
                    </td>

                    {/* Date */}
                    <td className="py-2.5 px-3 font-mono text-neutral-600 dark:text-neutral-400">
                      {entry.date}
                    </td>

                    {/* Description */}
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-neutral-900 dark:text-neutral-100">
                        {entry.description}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {entry.particulars}
                      </div>
                    </td>

                    {/* Vehicle */}
                    <td className="py-2.5 px-3">
                      {entry.vehicleNo ? (
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 bg-neutral-100 dark:bg-[#252529] border border-neutral-300 dark:border-neutral-700 rounded text-neutral-800 dark:text-neutral-200">
                          {entry.vehicleNo}
                        </span>
                      ) : (
                        <span className="text-neutral-400">-</span>
                      )}
                    </td>

                    {/* Products */}
                    <td className="py-2.5 px-3 font-medium text-neutral-700 dark:text-neutral-300">
                      {entry.product ? (
                        <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 rounded text-[11px] border border-amber-200 dark:border-amber-900/50">
                          {entry.product}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>

                    {/* Debit */}
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {entry.debit > 0
                        ? entry.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 })
                        : ''}
                    </td>

                    {/* Credit */}
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-700 dark:text-rose-400">
                      {entry.credit > 0
                        ? entry.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 })
                        : ''}
                    </td>

                    {/* Running Balance */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-neutral-900 dark:text-neutral-100">
                      {entry.runningBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Dr
                    </td>

                    {/* Action */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => handleOpenVoucher(entry)}
                        title="View Voucher Details"
                        className="w-7 h-7 rounded-full bg-[#FF5A36]/15 text-[#FF5A36] dark:text-[#FFA38C] hover:bg-[#FF5A36]/25 inline-flex items-center justify-center transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CONFIGS (Account Setup & Aging Policies) */}
      {/* ========================================================================= */}
      {activeTab === 'CONFIGS' && (
        <div className="p-4 max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Left Sidebar */}
          <div className="bg-white dark:bg-[#1a1a1d] border border-[#f3f4f6] dark:border-[#2a2a2d] rounded shadow-xs p-3 space-y-1">
            <div className="text-xs font-bold text-[#FF5A36] dark:text-[#FFA38C] uppercase tracking-wider px-2 py-1">
              Account Configs
            </div>
            <button className="w-full text-left px-3 py-2 rounded text-xs font-semibold bg-[#FF5A36] text-white">
              Aging Brackets & Terms
            </button>
            <button className="w-full text-left px-3 py-2 rounded text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-[#f8f9fa] dark:hover:bg-[#252529]">
              Account Heads & Classification
            </button>
            <button className="w-full text-left px-3 py-2 rounded text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-[#f8f9fa] dark:hover:bg-[#252529]">
              Credit Limit Policies
            </button>
            <button className="w-full text-left px-3 py-2 rounded text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-[#f8f9fa] dark:hover:bg-[#252529]">
              Export & Printing Formats
            </button>
          </div>

          {/* Right Config Content */}
          <div className="md:col-span-3 bg-white dark:bg-[#1a1a1d] border border-[#f3f4f6] dark:border-[#2a2a2d] rounded shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#f3f4f6] dark:border-[#2a2a2d] pb-3">
              <div>
                <h3 className="font-bold text-sm text-neutral-900 dark:text-neutral-100">
                  Aging Brackets & Credit Management
                </h3>
                <p className="text-xs text-neutral-500">
                  Configure overdue alerts, automated payment reminder templates, and credit limits.
                </p>
              </div>
              <button
                onClick={() => toast.success('Configurations saved successfully')}
                className="px-3 py-1.5 bg-[#FF5A36] hover:bg-[#E03E1A] text-white text-xs font-bold rounded shadow-xs"
              >
                SAVE CONFIGS
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-3">
                <div className="font-bold text-neutral-800 dark:text-neutral-200 mb-2">
                  Bracket 1: Normal (0 - 30 Days)
                </div>
                <div className="space-y-2 text-neutral-600 dark:text-neutral-400">
                  <div>Status: <span className="text-emerald-600 font-bold">Standard Credit Period</span></div>
                  <div>Max Outstanding: <span className="font-mono">₹10,00,000 / Party</span></div>
                  <div>Weighbridge Invoicing: <span className="text-emerald-600 font-bold">Allowed</span></div>
                </div>
              </div>

              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-3">
                <div className="font-bold text-neutral-800 dark:text-neutral-200 mb-2">
                  Bracket 2: Overdue (31 - 60 Days)
                </div>
                <div className="space-y-2 text-neutral-600 dark:text-neutral-400">
                  <div>Status: <span className="text-amber-600 font-bold">Caution Alert</span></div>
                  <div>Auto WhatsApp Reminder: <span className="font-bold text-emerald-600">Enabled</span></div>
                  <div>Weighbridge Invoicing: <span className="text-amber-600 font-bold">Requires Admin Approval</span></div>
                </div>
              </div>

              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-3">
                <div className="font-bold text-neutral-800 dark:text-neutral-200 mb-2">
                  Bracket 3: Critical Overdue (&gt; 60 Days)
                </div>
                <div className="space-y-2 text-neutral-600 dark:text-neutral-400">
                  <div>Status: <span className="text-rose-600 font-bold">Blocked from Despatch</span></div>
                  <div>Automated Legal Notice Draft: <span className="font-bold">Active</span></div>
                  <div>Gate Barrier Pass: <span className="text-rose-600 font-bold">Blocked</span></div>
                </div>
              </div>

              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-3">
                <div className="font-bold text-neutral-800 dark:text-neutral-200 mb-2">
                  Day Book Inclusions
                </div>
                <div className="space-y-2 text-neutral-600 dark:text-neutral-400">
                  <div>Bank Transactions: <span className="font-semibold text-rose-600">Excluded (Separated to Bank Book)</span></div>
                  <div>Office Petty Cash: <span className="font-semibold text-rose-600">Excluded</span></div>
                  <div>Sales & Tipper Freight: <span className="font-semibold text-emerald-600">Included</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: PARTY LEDGER STATEMENT DRILLDOWN */}
      {/* ========================================================================= */}
      {isStatementModalOpen && selectedParty && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#1a1a1d] border border-[#f3f4f6] dark:border-[#2a2a2d] rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-[#f8f9fa] dark:bg-[#202024] border-b border-[#f3f4f6] dark:border-[#2a2a2d] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#FF5A36]" />
                <div>
                  <h2 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                    <span>STATEMENT OF ACCOUNT: {selectedParty.name}</span>
                    <span className="text-[10px] bg-[#c82333] text-white px-2 py-0.5 rounded font-semibold">
                      {selectedParty.category}
                    </span>
                  </h2>
                  <p className="text-[11px] text-neutral-500">
                    Care of: {selectedParty.careOf} | Phone: {selectedParty.phone} | GSTIN: {selectedParty.gstin || 'Unregistered'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsStatementModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-neutral-200 dark:hover:bg-[#2d2d32] flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Summary KPI Strip */}
            <div className="p-4 bg-[#fbf9f6] dark:bg-[#1c1c20] border-b border-[#f3f4f6] dark:border-[#2a2a2d] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-2.5 bg-white dark:bg-[#222227]">
                <div className="text-[10px] text-neutral-500 uppercase">Opening Balance</div>
                <div className="font-bold font-mono text-sm text-neutral-800 dark:text-neutral-200 mt-0.5">
                  ₹{(selectedParty.drAmount * 0.7).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Dr
                </div>
              </div>
              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-2.5 bg-white dark:bg-[#222227]">
                <div className="text-[10px] text-neutral-500 uppercase">Period Debits (Sales)</div>
                <div className="font-bold font-mono text-sm text-emerald-700 dark:text-emerald-400 mt-0.5">
                  ₹{(selectedParty.drAmount * 0.3 + 50000).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-2.5 bg-white dark:bg-[#222227]">
                <div className="text-[10px] text-neutral-500 uppercase">Period Credits (Paid)</div>
                <div className="font-bold font-mono text-sm text-rose-700 dark:text-rose-400 mt-0.5">
                  ₹50,000.00
                </div>
              </div>
              <div className="border border-[#f3f4f6] dark:border-[#2a2a2d] rounded p-2.5 bg-white dark:bg-[#222227]">
                <div className="text-[10px] text-neutral-500 uppercase">Closing Balance Due</div>
                <div className="font-bold font-mono text-sm text-[#FF5A36] dark:text-[#FFA38C] mt-0.5">
                  ₹{Math.abs(selectedParty.closingBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                  {selectedParty.closingBalance >= 0 ? 'Dr' : 'Cr'}
                </div>
              </div>
            </div>

            {/* Modal Table Content */}
            <div className="p-4 overflow-y-auto max-h-[50vh] text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#ede8e1]/70 dark:bg-[#232328] text-neutral-700 dark:text-neutral-300 border-b border-[#ded7cd] dark:border-[#2d2d32] font-semibold">
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Doc No</th>
                    <th className="py-2 px-2.5">Type</th>
                    <th className="py-2 px-2.5">Particulars</th>
                    <th className="py-2 px-2.5 text-right">Debit (₹)</th>
                    <th className="py-2 px-2.5 text-right">Credit (₹)</th>
                    <th className="py-2 px-2.5 text-right">Balance (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eee8e0] dark:divide-[#252529]">
                  {statementRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-neutral-50 dark:hover:bg-[#222227]">
                      <td className="py-2 px-2.5 font-mono text-neutral-600 dark:text-neutral-400">{rec.date}</td>
                      <td className="py-2 px-2.5 font-mono font-bold text-neutral-800 dark:text-neutral-200">{rec.docNo}</td>
                      <td className="py-2 px-2.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                          {rec.type}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-neutral-700 dark:text-neutral-300">{rec.particulars}</td>
                      <td className="py-2 px-2.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {rec.debit > 0 ? rec.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-semibold text-rose-700 dark:text-rose-400">
                        {rec.credit > 0 ? rec.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold text-neutral-900 dark:text-neutral-100">
                        {Math.abs(rec.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                        {rec.balance >= 0 ? 'Dr' : 'Cr'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 bg-[#f8f9fa] dark:bg-[#202024] border-t border-[#f3f4f6] dark:border-[#2a2a2d] flex items-center justify-between">
              <div className="text-xs text-neutral-500">
                Generated from QuarryDex Ledger Engine
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toast.success('Statement PDF generated for ' + selectedParty.name)}
                  className="px-3 py-1.5 bg-[#FF5A36] hover:bg-[#68417e] text-white text-xs font-bold rounded shadow-xs flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>EXPORT PDF</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-[#FF5A36] hover:bg-[#E03E1A] text-white text-xs font-bold rounded shadow-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>PRINT STATEMENT</span>
                </button>
                <button
                  onClick={() => setIsStatementModalOpen(false)}
                  className="px-3 py-1.5 bg-neutral-300 dark:bg-[#2d2d32] hover:bg-neutral-400 dark:hover:bg-[#38383f] text-neutral-800 dark:text-neutral-200 text-xs font-bold rounded"
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DAY BOOK VOUCHER DETAIL */}
      {/* ========================================================================= */}
      {isVoucherModalOpen && selectedVoucher && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#1a1a1d] border border-[#f3f4f6] dark:border-[#2a2a2d] rounded-lg shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-4 py-3 bg-[#f8f9fa] dark:bg-[#202024] border-b border-[#f3f4f6] dark:border-[#2a2a2d] flex items-center justify-between">
              <div className="font-bold text-xs uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#FF5A36]" />
                <span>VOUCHER DETAILS: {selectedVoucher.description}</span>
              </div>
              <button
                onClick={() => setIsVoucherModalOpen(false)}
                className="w-7 h-7 rounded-full hover:bg-neutral-200 dark:hover:bg-[#2d2d32] flex items-center justify-center text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                <div>
                  <div className="text-neutral-500 text-[10px]">Date & Time</div>
                  <div className="font-mono font-bold text-neutral-800 dark:text-neutral-200">{selectedVoucher.date}</div>
                </div>
                <div>
                  <div className="text-neutral-500 text-[10px]">Voucher Type</div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400">{selectedVoucher.voucherType}</div>
                </div>
              </div>

              <div>
                <div className="text-neutral-500 text-[10px]">Particulars / Items</div>
                <div className="text-neutral-800 dark:text-neutral-200 font-medium">{selectedVoucher.particulars}</div>
              </div>

              {selectedVoucher.vehicleNo && (
                <div>
                  <div className="text-neutral-500 text-[10px]">Associated Tipper Vehicle</div>
                  <div className="font-mono font-bold text-neutral-900 dark:text-neutral-100">{selectedVoucher.vehicleNo}</div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <div>
                  <div className="text-neutral-500 text-[10px]">Debit Amount</div>
                  <div className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-400">
                    ₹{selectedVoucher.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div className="text-neutral-500 text-[10px]">Credit Amount</div>
                  <div className="font-mono font-bold text-sm text-rose-700 dark:text-rose-400">
                    ₹{selectedVoucher.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 bg-[#f8f9fa] dark:bg-[#202024] border-t border-[#f3f4f6] dark:border-[#2a2a2d] flex justify-end gap-2">
              <button
                onClick={() => toast.success('Printing voucher copy...')}
                className="px-3 py-1 bg-[#FF5A36] hover:bg-[#E03E1A] text-white text-xs font-bold rounded"
              >
                Print Slip
              </button>
              <button
                onClick={() => setIsVoucherModalOpen(false)}
                className="px-3 py-1 bg-neutral-300 dark:bg-[#2d2d32] text-neutral-800 dark:text-neutral-200 text-xs font-bold rounded"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
