'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import {
  Search,
  RotateCcw,
  Plus,
  Printer,
  FileSpreadsheet,
  FileText,
  X,
  Eye,
  ChevronDown,
  ChevronUp,
  Calendar,
  Check,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Building2,
  CreditCard,
  Coins,
  Banknote,
  Lock,
  Unlock,
  Info,
  Sliders,
  DollarSign,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownLeft,
  Trash2,
  Edit2,
  Copy,
  Layers,
  Sparkles,
  Bookmark,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';

// ==========================================
// AUDIO SYNTHESIS: Revealing Glass Chime
// ==========================================
function playRevealSound() {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    // Harmonic upward arpeggio: C5 (523Hz), E5 (659Hz), G5 (784Hz), C6 (1046.5Hz)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const startTime = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, startTime + 0.28);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.07, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.35);
    });
  } catch {
    // Fail silently
  }
}

// Crisp crystal pop on modal open
function playModalOpenSound() {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.055);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  } catch {
    // Fail silently
  }
}

// Gentle dismiss pop on modal close
function playModalCloseSound() {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.05);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  } catch {
    // Fail silently
  }
}

// ==========================================
// TYPES & DATA STRUCTURES
// ==========================================
type CashFlowType = 'INCOME' | 'EXPENSE';
type PaymentMode = 'CASH' | 'BANK' | 'CHEQUE';

interface CashTransaction {
  id: string;
  serialNo: number;
  date: string;
  dueOn?: string;
  description: string;
  member: string;
  ledger: string;
  mode: PaymentMode;
  bankName?: string;
  chequeNo?: string;
  incomeCr: number;
  expenseDr: number;
  discount: number;
  balance: number;
  remarks?: string;
  officeAuto: boolean;
}

interface CashEntryLine {
  id: string;
  member: string;
  ledger: string;
  mode: 'Cash' | 'Bank';
  bankName: string;
  type: 'Inc' | 'Exp';
  discountType: 'Cr' | 'Dr';
  amount: string;
  discount: string;
  remarks: string;
  checked: boolean;
}

const SAMPLE_MEMBERS = [
  'Select',
  'Bank: FEDERAL BANK SIDHIK',
  'Bank: HDFC CIVIL',
  'Bank: HDFC KDY',
  'Bank: KERALA GRAMIN BANK (KGB)',
  'STAR INFRA CONSTRUCTIONS',
  'ROYAL BLUE METALS',
  'ANAS TRANSPORT TRUCK FLEET',
  'WESTERN CRUSHER QUARRY SUPPLIES',
  'SUDHEESH DRIVER BATTA',
  'PIT OPERATOR WAGE CREW',
];

const SAMPLE_LEDGERS = [
  'Select Ledger',
  'Cash Receipt',
  'Cash Payment',
  'Sales Account',
  'Purchase Metal Account',
  'Bank Deposit',
  'Bank Withdrawal',
  'Diesel & Fuel Expense',
  'Driver Bata',
  'Machinery Maintenance',
  'Royalty & Permit Cess',
  'General Expense',
];

const SAMPLE_BANKS = [
  'Select Bank',
  'KGB',
  'FEDERAL BANK',
  'HDFC BANK',
  'SBI COMMERCIAL',
  'CANARA BANK',
];

// 71 Ledgers from Legacy Koter (Screenshot 2 Match)
const LEDGERS_LIST = [
  { id: '1', name: 'All Water Service', head: '', isFlagged: false },
  { id: '2', name: 'Bank Charge', head: '', isFlagged: true },
  { id: '3', name: 'Bank Deposit', head: '', isFlagged: true },
  { id: '4', name: 'Bank Interest', head: '', isFlagged: true },
  { id: '5', name: 'Bank Opening', head: '', isFlagged: true },
  { id: '6', name: 'Bank Receipt', head: '', isFlagged: false },
  { id: '7', name: 'Bank Withdrawal', head: '', isFlagged: true },
  { id: '8', name: 'Car Exp', head: '', isFlagged: false },
  { id: '9', name: 'Cash Receipt', head: '', isFlagged: false },
  { id: '10', name: 'Charity', head: '', isFlagged: false },
  { id: '11', name: 'Daily Wage', head: '', isFlagged: false },
  { id: '12', name: 'Diesel Account', head: '', isFlagged: true },
  { id: '13', name: 'Discount Allowed', head: '', isFlagged: false },
  { id: '14', name: 'Driver Bata', head: '', isFlagged: true },
  { id: '15', name: 'Electricity Bill', head: '', isFlagged: false },
  { id: '16', name: 'Explosives & Blasting', head: '', isFlagged: true },
  { id: '17', name: 'Grease & Lubricants', head: '', isFlagged: false },
  { id: '18', name: 'Hitachi Excavator Maintenance', head: '', isFlagged: true },
  { id: '19', name: 'Insurance Premium', head: '', isFlagged: false },
  { id: '20', name: 'Jaw Crusher Spares', head: '', isFlagged: false },
  { id: '21', name: 'Land Lease Rent', head: '', isFlagged: false },
];

// 17 Ledger Heads from Legacy Koter (Screenshot 2 Match)
const LEDGER_HEADS_LIST = [
  { id: '1', name: 'Bata' },
  { id: '2', name: 'Commissions' },
  { id: '3', name: 'Fixed Assets' },
  { id: '4', name: 'General Inc/Exp' },
  { id: '5', name: 'Investments' },
  { id: '6', name: 'Machine Rent' },
  { id: '7', name: 'Maintenance' },
  { id: '8', name: 'Profit Share' },
  { id: '9', name: 'Purchase' },
  { id: '10', name: 'Sales' },
  { id: '11', name: 'Transportation' },
  { id: '12', name: 'Taxes & Cess' },
  { id: '13', name: 'Salaries & Wages' },
  { id: '14', name: 'Fuel & Oil' },
  { id: '15', name: 'Bank Interest & Charges' },
  { id: '16', name: 'Capital Account' },
  { id: '17', name: 'Depreciation' },
];

export default function CashReportPage() {
  const toast = useToast();

  // Top Subtab Navigation
  const [activeTab, setActiveTab] = useState<'list' | 'configs'>('list');
  const [configSubtab, setConfigSubtab] = useState<'ledgers' | 'cheques'>('ledgers');

  // Search Cash Drawer State (Screenshot 1 Match)
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [filterDateFrom, setFilterDateFrom] = useState('2026-09-12');
  const [filterDateTo, setFilterDateTo] = useState('2026-09-12');
  const [filterRecord, setFilterRecord] = useState('Select');
  const [filterCounterName, setFilterCounterName] = useState(false);
  const [filterTransaction, setFilterTransaction] = useState<'BANK' | 'CASH' | 'ALL'>('ALL');
  const [filterLedger, setFilterLedger] = useState('Select');
  const [filterStatus, setFilterStatus] = useState<'ACTIVE' | 'SUSPEND'>('ACTIVE');
  const [filterBank, setFilterBank] = useState('Select Bank');
  const [filterUser, setFilterUser] = useState('Select User');
  const [filterView, setFilterView] = useState<'Detailed' | 'Ledger Wise'>('Detailed');
  const [filterMemberType, setFilterMemberType] = useState('Select MemberType');
  const [filterOpeningBalance, setFilterOpeningBalance] = useState(true);

  // Status Filter Pill & Quick Search
  const [statusFilterOpen, setStatusFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CANCELLED'>('ALL');
  const [quickSearch, setQuickSearch] = useState('');

  // Table Data State
  const [dataLoaded, setDataLoaded] = useState(true);
  const [isRevealing, setIsRevealing] = useState(false);
  const [showDemoRows, setShowDemoRows] = useState(true);
  const [showNoticeDetails, setShowNoticeDetails] = useState(false);

  // Modals State
  const [showAddCashModal, setShowAddCashModal] = useState(false);
  const [showAddChequeModal, setShowAddChequeModal] = useState(false);
  const [editingTx, setEditingTx] = useState<CashTransaction | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [viewingTx, setViewingTx] = useState<CashTransaction | null>(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showAddLedgerModal, setShowAddLedgerModal] = useState(false);
  const [newLedgerName, setNewLedgerName] = useState('');
  const [newLedgerCategory, setNewLedgerCategory] = useState('Operating Expense');
  const [ledgersList, setLedgersList] = useState(LEDGERS_LIST);
  const [ledgerHeadsList, setLedgerHeadsList] = useState(LEDGER_HEADS_LIST);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [chequeSearch, setChequeSearch] = useState('');
  const [editingLedger, setEditingLedger] = useState<{ id: string; name: string } | null>(null);
  const [showAddLedgerHeadModal, setShowAddLedgerHeadModal] = useState(false);
  const [newLedgerHeadName, setNewLedgerHeadName] = useState('');

  // Automatic Audio Feedback on any Modal Open / Dismiss
  const isAnyModalOpen = Boolean(
    showAddCashModal ||
    showAddChequeModal ||
    showEditModal ||
    showViewModal ||
    showAddLedgerModal ||
    showAddLedgerHeadModal ||
    editingLedger
  );

  const prevModalOpenRef = React.useRef(false);
  useEffect(() => {
    if (isAnyModalOpen && !prevModalOpenRef.current) {
      playModalOpenSound();
    } else if (!isAnyModalOpen && prevModalOpenRef.current) {
      playModalCloseSound();
    }
    prevModalOpenRef.current = isAnyModalOpen;
  }, [isAnyModalOpen]);

  // Add Cash Modal State (Screenshots 2 & 3 Match)
  const [cashDate, setCashDate] = useState('2026-09-12');
  const [cashOfficeAuto, setCashOfficeAuto] = useState(true);
  const [showHideDropdownOpen, setShowHideDropdownOpen] = useState(false);
  const [showDiscountCol, setShowDiscountCol] = useState(true);
  const [showRemarksCol, setShowRemarksCol] = useState(true);
  const [showBalanceCol, setShowBalanceCol] = useState(true);
  const [cashAutoClose, setCashAutoClose] = useState(true);
  const [cashLockValues, setCashLockValues] = useState(false);

  // Dynamic multi-line rows in Add Cash modal
  const [cashLines, setCashLines] = useState<CashEntryLine[]>([
    {
      id: 'line-1',
      member: 'Select',
      ledger: 'Select Ledger',
      mode: 'Cash',
      bankName: 'Select Bank',
      type: 'Inc',
      discountType: 'Cr',
      amount: '',
      discount: '',
      remarks: '',
      checked: false,
    },
  ]);

  // Add Cheque Modal State (Screenshot 5 Match)
  const [chequeDate, setChequeDate] = useState('2026-09-12');
  const [chequeDueOn, setChequeDueOn] = useState('2026-09-12');
  const [chequeMember, setChequeMember] = useState('Select');
  const [chequeLedger, setChequeLedger] = useState('Select Ledger');
  const [chequeAmount, setChequeAmount] = useState('');
  const [chequeType, setChequeType] = useState<'Inc' | 'Exp'>('Inc');
  const [chequeBank, setChequeBank] = useState('KGB');
  const [chequeRemarks, setChequeRemarks] = useState('');
  const [chequeAutoClose, setChequeAutoClose] = useState(true);

  // Base Balances (Screenshot 4 Match)
  const [openingBalances, setOpeningBalances] = useState({
    openingCash: 326415.0,
    cashIncome: 0.0,
    cashExpense: 0.0,
    closingCash: 326415.0,

    openingBank: 4930382.85,
    bankIncome: 0.0,
    bankExpense: 0.0,
    closingBank: 4930382.85,

    totalOpening: 5256797.85,
    totalIncome: 0.0,
    totalExpense: 0.0,
    totalClosing: 5256797.85,
  });

  // Rich Loaded Transactions Dataset
  const [transactions, setTransactions] = useState<CashTransaction[]>([
    {
      id: 'tx-001',
      serialNo: 1,
      date: '12-09-2026',
      description: 'Counter Cash Sale - M-Sand 300 CFT',
      member: 'STAR INFRA CONSTRUCTIONS',
      ledger: 'Cash Receipt',
      mode: 'CASH',
      incomeCr: 14250.0,
      expenseDr: 0.0,
      discount: 0.0,
      balance: 5271047.85,
      remarks: 'Walk-in cash receipt #SALE-991',
      officeAuto: true,
    },
    {
      id: 'tx-002',
      serialNo: 2,
      date: '12-09-2026',
      description: 'Diesel Top-up for Tipper KL-07-CD-4481',
      member: 'ANAS TRANSPORT TRUCK FLEET',
      ledger: 'Diesel & Fuel Expense',
      mode: 'CASH',
      incomeCr: 0.0,
      expenseDr: 8500.0,
      discount: 0.0,
      balance: 5262547.85,
      remarks: '85L HSD pumped at pit bowser',
      officeAuto: true,
    },
    {
      id: 'tx-003',
      serialNo: 3,
      date: '12-09-2026',
      description: 'Direct NEFT Payment — 20mm Aggregate Supply',
      member: 'ROYAL BLUE METALS',
      ledger: 'Customer Receipts',
      mode: 'BANK',
      bankName: 'HDFC KDY',
      incomeCr: 45000.0,
      expenseDr: 0.0,
      discount: 0.0,
      balance: 5307547.85,
      remarks: 'UTR: HDFC0099418291',
      officeAuto: true,
    },
    {
      id: 'tx-004',
      serialNo: 4,
      date: '11-09-2026',
      description: 'Hydraulic Oil & Crusher Jaw Maintenance',
      member: 'METSO SERVICE CREW',
      ledger: 'Machinery Repairs & Spares',
      mode: 'CASH',
      incomeCr: 0.0,
      expenseDr: 12400.0,
      discount: 0.0,
      balance: 5295147.85,
      remarks: 'Primary jaw grease and valve replacement',
      officeAuto: true,
    },
    {
      id: 'tx-005',
      serialNo: 5,
      date: '11-09-2026',
      description: 'Weighbridge Cash Collection (Gross / Tare Tickets)',
      member: 'COUNTER DISPATCH CABIN',
      ledger: 'Cash Receipt',
      mode: 'CASH',
      incomeCr: 28900.0,
      expenseDr: 0.0,
      discount: 0.0,
      balance: 5324047.85,
      remarks: 'Shift 1 & 2 ticket settlements',
      officeAuto: true,
    },
    {
      id: 'tx-006',
      serialNo: 6,
      date: '10-09-2026',
      description: 'Pit Driver Advance & Food Allowance',
      member: 'EXCAVATOR OPERATORS BATCH',
      ledger: 'Staff Advance / Wages',
      mode: 'CASH',
      incomeCr: 0.0,
      expenseDr: 5000.0,
      discount: 0.0,
      balance: 5319047.85,
      remarks: 'Weekly petty cash stipend',
      officeAuto: true,
    },
    {
      id: 'tx-007',
      serialNo: 7,
      date: '10-09-2026',
      description: 'RTGS Inward Receipt — P-Sand Consignment',
      member: 'KERALA ROAD WORKS DEPT',
      ledger: 'Customer Receipts',
      mode: 'BANK',
      bankName: 'FEDERAL BANK SIDHIK',
      incomeCr: 85000.0,
      expenseDr: 0.0,
      discount: 0.0,
      balance: 5404047.85,
      remarks: 'Government project invoice clearance',
      officeAuto: true,
    },
    {
      id: 'tx-008',
      serialNo: 8,
      date: '09-09-2026',
      description: 'Electricity Substation Demand Charges',
      member: 'KSEB ELECTRICAL SECTION',
      ledger: 'Electricity & Utility Expense',
      mode: 'BANK',
      bankName: 'KERALA GRAMIN BANK (KGB)',
      incomeCr: 0.0,
      expenseDr: 38200.0,
      discount: 0.0,
      balance: 5365847.85,
      remarks: 'HT Consumer #4410 Bill Aug-2026',
      officeAuto: true,
    },
  ]);

  // Cheques List in Configs with Realistic Clearance Records
  const [chequesList, setChequesList] = useState<any[]>([
    {
      id: 'chq-001',
      serialNo: 1,
      date: '12-09-2026',
      member: 'STAR INFRA CONSTRUCTIONS',
      amount: 45000,
      dueOn: '15-09-2026',
      clearedOn: '-',
      chequeNo: '449102',
      user: 'raneesh',
      bank: 'FEDERAL BANK SIDHIK',
      remarks: 'Awaiting clearance (Pending)',
      status: 'PENDING',
    },
    {
      id: 'chq-002',
      serialNo: 2,
      date: '11-09-2026',
      member: 'ROYAL BLUE METALS',
      amount: 120000,
      dueOn: '12-09-2026',
      clearedOn: '12-09-2026',
      chequeNo: '881903',
      user: 'admin',
      bank: 'HDFC KDY',
      remarks: 'Cleared by HDFC Koduvalli',
      status: 'PASSED',
    },
    {
      id: 'chq-003',
      serialNo: 3,
      date: '10-09-2026',
      member: 'JIBIN AGGREGATES TRADING',
      amount: 35000,
      dueOn: '14-09-2026',
      clearedOn: '-',
      chequeNo: '319201',
      user: 'raneesh',
      bank: 'KERALA GRAMIN BANK (KGB)',
      remarks: 'Draft presented at branch',
      status: 'PENDING',
    },
  ]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setShowAddCashModal(true);
      }
      if (e.altKey && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        setShowAddChequeModal(true);
      }
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleRevealCash();
      }
      if (e.key === 'Escape') {
        setShowAddCashModal(false);
        setShowAddChequeModal(false);
        setShowHideDropdownOpen(false);
        setStatusFilterOpen(false);
      }
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        document.getElementById('cash-quick-search')?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRevealing]);

  const handleRevealCash = () => {
    if (isRevealing) return;
    playRevealSound();
    setIsRevealing(true);
    setTimeout(() => {
      setDataLoaded(true);
      setShowDemoRows(true);
      setIsRevealing(false);
      toast.success("Day Book loaded successfully");
    }, 400);
  };

  const formatINR = (val: number) => {
    return val.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const handleAddCashLine = () => {
    setCashLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        member: 'Select',
        ledger: 'Select Ledger',
        mode: 'Cash',
        bankName: 'Select Bank',
        type: 'Inc',
        discountType: 'Cr',
        amount: '',
        discount: '',
        remarks: '',
        checked: false,
      },
    ]);
  };

  const updateCashLine = (id: string, field: keyof CashEntryLine, value: any) => {
    setCashLines((prev) =>
      prev.map((ln) => (ln.id === id ? { ...ln, [field]: value } : ln))
    );
  };

  const handleSaveCash = (e: React.FormEvent) => {
    e.preventDefault();
    const validLines = cashLines.filter((l) => parseFloat(l.amount) > 0);
    if (validLines.length === 0) {
      toast.error('Please enter amount for at least one entry');
      return;
    }

    const newTransactions: CashTransaction[] = validLines.map((l, idx) => {
      const amt = parseFloat(l.amount) || 0;
      const isInc = l.type === 'Inc';
      return {
        id: `tx-${Date.now()}-${idx}`,
        serialNo: transactions.length + idx + 1,
        date: cashDate,
        description: `${l.ledger} — ${l.member !== 'Select' ? l.member : 'General Cash'}`,
        member: l.member,
        ledger: l.ledger,
        mode: l.mode === 'Cash' ? 'CASH' : 'BANK',
        bankName: l.bankName !== 'Select Bank' ? l.bankName : undefined,
        incomeCr: isInc ? amt : 0,
        expenseDr: !isInc ? amt : 0,
        discount: parseFloat(l.discount) || 0,
        balance: isInc
          ? openingBalances.totalClosing + amt
          : openingBalances.totalClosing - amt,
        remarks: l.remarks || 'Cash voucher entry',
        officeAuto: cashOfficeAuto,
      };
    });

    setTransactions((prev) => [...newTransactions, ...prev]);
    setDataLoaded(true);
    setShowDemoRows(true);

    const totalCashAdd = validLines
      .filter((l) => l.mode === 'Cash')
      .reduce((sum, l) => sum + (l.type === 'Inc' ? parseFloat(l.amount) : -parseFloat(l.amount)), 0);
    const totalBankAdd = validLines
      .filter((l) => l.mode === 'Bank')
      .reduce((sum, l) => sum + (l.type === 'Inc' ? parseFloat(l.amount) : -parseFloat(l.amount)), 0);

    setOpeningBalances((prev) => ({
      ...prev,
      cashIncome: prev.cashIncome + (totalCashAdd > 0 ? totalCashAdd : 0),
      cashExpense: prev.cashExpense + (totalCashAdd < 0 ? Math.abs(totalCashAdd) : 0),
      closingCash: prev.closingCash + totalCashAdd,

      bankIncome: prev.bankIncome + (totalBankAdd > 0 ? totalBankAdd : 0),
      bankExpense: prev.bankExpense + (totalBankAdd < 0 ? Math.abs(totalBankAdd) : 0),
      closingBank: prev.closingBank + totalBankAdd,

      totalIncome: prev.totalIncome + (totalCashAdd > 0 ? totalCashAdd : 0) + (totalBankAdd > 0 ? totalBankAdd : 0),
      totalExpense: prev.totalExpense + (totalCashAdd < 0 ? Math.abs(totalCashAdd) : 0) + (totalBankAdd < 0 ? Math.abs(totalBankAdd) : 0),
      totalClosing: prev.totalClosing + totalCashAdd + totalBankAdd,
    }));

    toast.success(`${validLines.length} Cash Voucher record(s) saved`);

    if (cashAutoClose) {
      setShowAddCashModal(false);
    }
    if (!cashLockValues) {
      setCashLines([
        {
          id: `line-${Date.now()}`,
          member: 'Select',
          ledger: 'Select Ledger',
          mode: 'Cash',
          bankName: 'Select Bank',
          type: 'Inc',
          discountType: 'Cr',
          amount: '',
          discount: '',
          remarks: '',
          checked: false,
        },
      ]);
    }
  };

  const handleSaveCheque = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(chequeAmount) || 0;
    if (amt <= 0) {
      toast.error('Please enter a valid cheque amount');
      return;
    }

    const isInc = chequeType === 'Inc';
    const newTx: CashTransaction = {
      id: `tx-chq-${Date.now()}`,
      serialNo: transactions.length + 1,
      date: chequeDate,
      dueOn: chequeDueOn,
      description: `Cheque Entry — ${chequeBank} (${chequeMember})`,
      member: chequeMember,
      ledger: chequeLedger,
      mode: 'CHEQUE',
      bankName: chequeBank,
      incomeCr: isInc ? amt : 0,
      expenseDr: !isInc ? amt : 0,
      discount: 0,
      balance: isInc
        ? openingBalances.totalClosing + amt
        : openingBalances.totalClosing - amt,
      remarks: chequeRemarks || `Cheque for ${chequeBank}`,
      officeAuto: true,
    };

    setTransactions((prev) => [newTx, ...prev]);
    setDataLoaded(true);
    setShowDemoRows(true);

    setOpeningBalances((prev) => ({
      ...prev,
      bankIncome: prev.bankIncome + (isInc ? amt : 0),
      bankExpense: prev.bankExpense + (!isInc ? amt : 0),
      closingBank: isInc ? prev.closingBank + amt : prev.closingBank - amt,
      totalIncome: prev.totalIncome + (isInc ? amt : 0),
      totalExpense: prev.totalExpense + (!isInc ? amt : 0),
      totalClosing: isInc ? prev.totalClosing + amt : prev.totalClosing - amt,
    }));

    toast.success(`Cheque entry of ₹${formatINR(amt)} saved`);

    if (chequeAutoClose) {
      setShowAddChequeModal(false);
    }
    setChequeAmount('');
    setChequeRemarks('');
  };

  // Dynamic Live Balances
  const summaryMetrics = useMemo(() => {
    const openingCash = 326415.0;
    const openingBank = 4930382.85;

    let cashIncome = 0;
    let cashExpense = 0;
    let bankIncome = 0;
    let bankExpense = 0;

    for (const t of transactions) {
      if ((t as any).isCancelled) continue;
      if (t.mode === 'CASH') {
        cashIncome += t.incomeCr || 0;
        cashExpense += t.expenseDr || 0;
      } else {
        bankIncome += t.incomeCr || 0;
        bankExpense += t.expenseDr || 0;
      }
    }

    const closingCash = openingCash + cashIncome - cashExpense;
    const closingBank = openingBank + bankIncome - bankExpense;
    const totalOpening = openingCash + openingBank;
    const totalIncome = cashIncome + bankIncome;
    const totalExpense = cashExpense + bankExpense;
    const totalClosing = closingCash + closingBank;

    return {
      openingCash,
      cashIncome,
      cashExpense,
      closingCash,
      openingBank,
      bankIncome,
      bankExpense,
      closingBank,
      totalOpening,
      totalIncome,
      totalExpense,
      totalClosing,
    };
  }, [transactions]);

  const displayedRows = useMemo(() => {
    if (!dataLoaded) return [];
    return transactions.filter((t) => {
      // 1. Status Filter
      if (statusFilter === 'ACTIVE' && (t as any).isCancelled) return false;
      if (statusFilter === 'CANCELLED' && !(t as any).isCancelled) return false;

      // 2. Transaction Mode Filter (from Search Drawer)
      if (filterTransaction === 'CASH' && t.mode !== 'CASH') return false;
      if (filterTransaction === 'BANK' && t.mode !== 'BANK' && t.mode !== 'CHEQUE') return false;

      // 3. Member Filter (from Search Drawer)
      if (filterRecord !== 'Select' && t.member !== filterRecord) return false;

      // 4. Ledger Filter (from Search Drawer)
      if (filterLedger !== 'Select' && t.ledger !== filterLedger) return false;

      // 5. Bank Filter (from Search Drawer)
      if (filterBank !== 'Select Bank' && t.bankName && !t.bankName.includes(filterBank)) return false;

      // 6. Quick search text
      if (quickSearch.trim()) {
        const q = quickSearch.toLowerCase();
        const matches =
          t.description.toLowerCase().includes(q) ||
          t.member.toLowerCase().includes(q) ||
          t.ledger.toLowerCase().includes(q) ||
          t.mode.toLowerCase().includes(q) ||
          (t.remarks && t.remarks.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [dataLoaded, transactions, statusFilter, filterTransaction, filterRecord, filterLedger, filterBank, quickSearch]);

  const displayedCheques = useMemo(() => {
    if (!chequeSearch.trim()) return chequesList;
    const q = chequeSearch.toLowerCase();
    return chequesList.filter(
      (c) =>
        c.member?.toLowerCase().includes(q) ||
        (c.bank && c.bank.toLowerCase().includes(q)) ||
        (c.chequeNo && c.chequeNo.toLowerCase().includes(q)) ||
        (c.remarks && c.remarks.toLowerCase().includes(q))
    );
  }, [chequesList, chequeSearch]);

  // Action Handlers
  const handleOpenEdit = (tx: CashTransaction) => {
    setEditingTx({ ...tx });
    setShowEditModal(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    setTransactions((prev) =>
      prev.map((t) => (t.id === editingTx.id ? editingTx : t))
    );
    setShowEditModal(false);
    toast.success(`Voucher #${editingTx.serialNo} updated successfully`);
  };

  const handleOpenView = (tx: CashTransaction) => {
    setViewingTx(tx);
    setShowViewModal(true);
  };

  const handleDeleteTx = (id: string) => {
    const tx = transactions.find((t) => t.id === id);
    setTransactions((prev) => prev.filter((p) => p.id !== id));
    toast.success(`Voucher ${tx ? '#' + tx.serialNo : ''} deleted`);
  };

  const handlePassCheque = (chqId: string) => {
    const chq = chequesList.find((c) => c.id === chqId);
    if (!chq) return;
    const clearedDate = new Date().toLocaleDateString('en-GB');

    setChequesList((prev) =>
      prev.map((c) =>
        c.id === chqId ? { ...c, status: 'PASSED', clearedOn: clearedDate } : c
      )
    );

    const newTx: CashTransaction = {
      id: `tx-cleared-${Date.now()}`,
      serialNo: transactions.length + 1,
      date: clearedDate,
      description: `Cheque Cleared #${chq.chequeNo} (${chq.member})`,
      member: chq.member,
      ledger: 'Customer Receipts',
      mode: 'BANK',
      bankName: chq.bank,
      incomeCr: chq.amount,
      expenseDr: 0,
      discount: 0,
      balance: summaryMetrics.totalClosing + chq.amount,
      remarks: `Cheque #${chq.chequeNo} credited to ${chq.bank}`,
      officeAuto: true,
    };

    setTransactions((prev) => [newTx, ...prev]);
    toast.success(`Cheque #${chq.chequeNo} (₹${formatINR(chq.amount)}) cleared & credited to Bank Book`);
  };

  const handleDeleteCheque = (chqId: string) => {
    setChequesList((prev) => prev.filter((c) => c.id !== chqId));
    toast.success('Cheque removed from register');
  };

  const handleSaveLedger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLedgerName.trim()) {
      toast.error('Please enter a ledger name');
      return;
    }
    const newL = {
      id: String(ledgersList.length + 1),
      name: newLedgerName.trim(),
      head: newLedgerCategory,
      isFlagged: false,
    };
    setLedgersList((prev) => [newL, ...prev]);
    if (!SAMPLE_LEDGERS.includes(newL.name)) {
      SAMPLE_LEDGERS.push(newL.name);
    }
    setNewLedgerName('');
    setShowAddLedgerModal(false);
    toast.success(`Ledger "${newL.name}" created successfully`);
  };

  const handleDeleteLedger = (id: string) => {
    const target = ledgersList.find((l) => l.id === id);
    setLedgersList((prev) => prev.filter((l) => l.id !== id));
    toast.success(`Ledger "${target?.name || ''}" removed`);
  };

  const handleUpdateLedger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLedger || !editingLedger.name.trim()) return;
    setLedgersList((prev) =>
      prev.map((l) => (l.id === editingLedger.id ? { ...l, name: editingLedger.name.trim() } : l))
    );
    toast.success(`Ledger updated to "${editingLedger.name.trim()}"`);
    setEditingLedger(null);
  };

  const handleSaveLedgerHead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLedgerHeadName.trim()) {
      toast.error('Please enter a ledger head name');
      return;
    }
    const newH = {
      id: String(ledgerHeadsList.length + 1),
      name: newLedgerHeadName.trim(),
    };
    setLedgerHeadsList((prev) => [newH, ...prev]);
    setNewLedgerHeadName('');
    setShowAddLedgerHeadModal(false);
    toast.success(`Ledger Head "${newH.name}" created`);
  };

  const handleDeleteLedgerHead = (id: string) => {
    const target = ledgerHeadsList.find((h) => h.id === id);
    setLedgerHeadsList((prev) => prev.filter((h) => h.id !== id));
    toast.success(`Ledger Head "${target?.name || ''}" removed`);
  };

  const handleExportExcel = () => {
    const headers = ['#', 'Date', 'Description', 'Member', 'Ledger', 'Mode', 'Income (Cr)', 'Expense (Dr)', 'Balance', 'Remarks'];
    const rows = displayedRows.map((r) => [
      r.serialNo,
      r.date,
      `"${(r.description || '').replace(/"/g, '""')}"`,
      `"${(r.member || '').replace(/"/g, '""')}"`,
      `"${(r.ledger || '').replace(/"/g, '""')}"`,
      r.mode,
      r.incomeCr,
      r.expenseDr,
      r.balance,
      `"${(r.remarks || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Cash_Book_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Cash Book exported to Excel (.csv)');
  };

  const handleExportChequesExcel = () => {
    const headers = ['#', 'Date', 'Member', 'Amount', 'Due On', 'Cleared On', 'Cheque No', 'Bank', 'Status', 'Remarks'];
    const rows = displayedCheques.map((c, idx) => [
      c.serialNo || idx + 1,
      c.date,
      `"${(c.member || '').replace(/"/g, '""')}"`,
      c.amount,
      c.dueOn,
      c.clearedOn,
      c.chequeNo,
      `"${(c.bank || '').replace(/"/g, '""')}"`,
      c.status,
      `"${(c.remarks || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Cheques_Register_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Cheques Register exported (.csv)');
  };

  return (
    <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11] text-zinc-900 dark:text-zinc-100 antialiased select-none font-sans pb-20">
      {/* 1. TOP HEADER & SUBTABS (Finexy Style) */}
      <div className="bg-white/85 dark:bg-[#151518]/85 border-b border-black/[0.05] dark:border-white/[0.06] px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-xl shadow-2xs">
        <div className="flex items-center gap-4 text-xs font-bold">
          {/* Subtabs in Finexy pill container with Spring Gliding Pill & Sound */}
          <SegmentedTabs
            activeTab={activeTab}
            onChange={(tabId) => setActiveTab(tabId as any)}
            layoutId="cashTabPill"
            tabs={[
              { id: 'list', label: 'List' },
              { id: 'configs', label: 'Configs' },
            ]}
          />

          {/* Action Button: + ADD CASH (Finexy Coral Orange Pill) */}
          <button
            type="button"
            onClick={() => setShowAddCashModal(true)}
            className="h-9 px-5 text-xs font-bold rounded-full inline-flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
            title="Add Cash Entry (Alt + C)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ADD CASH</span>
          </button>

          {/* Action Button: + ADD CHEQUE (Finexy Outline Pill) */}
          <button
            type="button"
            onClick={() => setShowAddChequeModal(true)}
            className="h-9 px-5 text-xs font-bold rounded-full inline-flex items-center justify-center gap-1.5 bg-white dark:bg-zinc-900 border border-black/[0.08] dark:border-white/[0.08] hover:bg-zinc-100 text-zinc-800 dark:text-zinc-200 shadow-2xs transition-colors leading-none whitespace-nowrap"
            title="Add Cheque Entry (Alt + Q)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ADD CHEQUE</span>
          </button>
        </div>

        {/* Right Badge: CASH */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FF7A59] text-xs font-extrabold shadow-2xs border border-[#FF5A36]/20">
            <Coins className="w-3.5 h-3.5" />
            <span>CASH</span>
          </div>
        </div>
      </div>

      {/* VIEW 1: LIST TAB */}
      {activeTab === 'list' && (
        <>
          {/* 2. SEARCH CASH EXPANDABLE STRIP (Exact Screenshot 1 Match) */}
          <div className="bg-[#faf9f7] dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 px-4 md:px-6 py-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSearchDrawerOpen(!searchDrawerOpen)}
                className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wide hover:text-[#FF5A36] transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-zinc-400" />
                <span>SEARCH CASH</span>
                <RotateCcw
                  className="w-3 h-3 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    toast.success('Search filters reset');
                  }}
                />
              </button>

              <button
                type="button"
                onClick={() => setSearchDrawerOpen(!searchDrawerOpen)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1"
              >
                {searchDrawerOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Exact Search Cash Drawer (Screenshot 1 Match) */}
            {searchDrawerOpen && (
              <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 text-xs space-y-4 animate-in slide-in-from-top-2">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                  {/* Column 1: DATE, RECORD, COUNTER NAME */}
                  <div className="space-y-3">
                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        DATE: <span className="text-rose-500">*</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={filterDateFrom}
                          onChange={(e) => setFilterDateFrom(e.target.value)}
                          className="h-7 w-full px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs"
                        />
                        <input
                          type="date"
                          value={filterDateTo}
                          onChange={(e) => setFilterDateTo(e.target.value)}
                          className="h-7 w-full px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        RECORD
                      </label>
                      <select
                        value={filterRecord}
                        onChange={(e) => setFilterRecord(e.target.value)}
                        className="w-full h-7 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium"
                      >
                        <option value="Select">Select</option>
                        {SAMPLE_MEMBERS.slice(1).map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-zinc-600 dark:text-zinc-400">
                        <input
                          type="checkbox"
                          checked={filterCounterName}
                          onChange={(e) => setFilterCounterName(e.target.checked)}
                          className="rounded border-zinc-300 text-[#FF5A36] focus:ring-[#FF5A36]"
                        />
                        <span>COUNTER NAME</span>
                      </label>
                    </div>
                  </div>

                  {/* Column 2: TRANSACTION, LEDGER, STATUS */}
                  <div className="space-y-3">
                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        TRANSACTION: <span className="text-rose-500">*</span>
                      </label>
                      <div className="flex items-center gap-3 font-semibold text-xs pt-0.5">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="filterTransaction"
                            checked={filterTransaction === 'BANK'}
                            onChange={() => setFilterTransaction('BANK')}
                            className="text-[#FF5A36] focus:ring-[#FF5A36]"
                          />
                          <span>BANK</span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="filterTransaction"
                            checked={filterTransaction === 'CASH'}
                            onChange={() => setFilterTransaction('CASH')}
                            className="text-[#FF5A36] focus:ring-[#FF5A36]"
                          />
                          <span>CASH</span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="filterTransaction"
                            checked={filterTransaction === 'ALL'}
                            onChange={() => setFilterTransaction('ALL')}
                            className="text-[#FF5A36] focus:ring-[#FF5A36]"
                          />
                          <span className="font-bold text-[#FF5A36] dark:text-[#FFA38C]">ALL</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        LEDGER
                      </label>
                      <select
                        value={filterLedger}
                        onChange={(e) => setFilterLedger(e.target.value)}
                        className="w-full h-7 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium"
                      >
                        <option value="Select">Select</option>
                        {SAMPLE_LEDGERS.slice(1).map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        STATUS: <span className="text-rose-500">*</span>
                      </label>
                      <div className="flex items-center gap-3 font-semibold text-xs pt-0.5">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="filterStatus"
                            checked={filterStatus === 'ACTIVE'}
                            onChange={() => setFilterStatus('ACTIVE')}
                            className="text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="font-bold text-emerald-600">ACTIVE</span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="filterStatus"
                            checked={filterStatus === 'SUSPEND'}
                            onChange={() => setFilterStatus('SUSPEND')}
                            className="text-rose-600 focus:ring-rose-500"
                          />
                          <span>SUSPEND</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Column 3: BANK */}
                  <div className="space-y-3">
                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        BANK
                      </label>
                      <select
                        value={filterBank}
                        onChange={(e) => setFilterBank(e.target.value)}
                        className="w-full h-7 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium"
                      >
                        <option value="Select Bank">Select Bank</option>
                        {SAMPLE_BANKS.slice(1).map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Column 4: USER, VIEW */}
                  <div className="space-y-3">
                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        USER
                      </label>
                      <select
                        value={filterUser}
                        onChange={(e) => setFilterUser(e.target.value)}
                        className="w-full h-7 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium"
                      >
                        <option value="Select User">Select User</option>
                        <option value="raneesh">raneesh</option>
                        <option value="admin">admin</option>
                        <option value="owner">owner</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        VIEW: <span className="text-rose-500">*</span>
                      </label>
                      <div className="flex items-center gap-3 font-semibold text-xs pt-0.5">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="filterView"
                            checked={filterView === 'Detailed'}
                            onChange={() => setFilterView('Detailed')}
                            className="text-[#FF5A36] focus:ring-[#FF5A36]"
                          />
                          <span className="font-bold text-[#FF5A36] dark:text-[#FFA38C]">
                            Detailed
                          </span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="filterView"
                            checked={filterView === 'Ledger Wise'}
                            onChange={() => setFilterView('Ledger Wise')}
                            className="text-[#FF5A36] focus:ring-[#FF5A36]"
                          />
                          <span>Ledger Wise</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Column 5: MEMBER TYPE, OPENING BALANCE */}
                  <div className="space-y-3">
                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        MEMBER TYPE
                      </label>
                      <select
                        value={filterMemberType}
                        onChange={(e) => setFilterMemberType(e.target.value)}
                        className="w-full h-7 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium"
                      >
                        <option value="Select MemberType">Select MemberType</option>
                        <option value="Customer">Customer</option>
                        <option value="Supplier">Supplier</option>
                        <option value="Employee">Employee</option>
                        <option value="Agent">Agent</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                        OPENING BALANCE
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-emerald-600 pt-0.5">
                        <input
                          type="checkbox"
                          checked={filterOpeningBalance}
                          onChange={(e) => setFilterOpeningBalance(e.target.checked)}
                          className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>Show</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Bottom Centered Search and Reset Buttons (Screenshot 1 Match) */}
                <div className="flex items-center justify-center gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      setDataLoaded(true);
                      toast.success('Search query applied');
                    }}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#FF5A36] hover:bg-[#E03E1A] text-white font-bold text-xs shadow-xs transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>SEARCH</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterDateFrom('2026-09-12');
                      setFilterDateTo('2026-09-12');
                      setFilterRecord('Select');
                      setFilterLedger('Select');
                      setFilterBank('Select Bank');
                      setFilterUser('Select User');
                      setFilterMemberType('Select MemberType');
                      setFilterTransaction('ALL');
                      setFilterStatus('ACTIVE');
                      setFilterView('Detailed');
                      setFilterOpeningBalance(true);
                      toast.show('Filters reset', 'info');
                    }}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-100 text-zinc-700 dark:text-zinc-200 font-bold text-xs shadow-xs transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>RESET</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3. TOOLBAR: STATUS ▾ | PDF | Excel | Print | Quick Search */}
          <div className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-4 md:px-6 py-2 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            {/* Left: STATUS Dropdown Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setStatusFilterOpen(!statusFilterOpen)}
                className="flex items-center gap-2 px-3 py-1 text-xs font-bold rounded bg-[#FF5A36] hover:bg-[#E03E1A] text-white shadow-xs transition-colors"
              >
                <div className="h-3 w-3 rounded-xs border border-white/70 bg-white/20 flex items-center justify-center" />
                <span>STATUS ▾</span>
              </button>

              {statusFilterOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setStatusFilterOpen(false)}
                  />
                  <div className="absolute left-0 mt-1 w-44 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 shadow-xl py-1 z-50 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('ALL');
                        setStatusFilterOpen(false);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-[#FFF0EB] dark:hover:bg-[#FF5A36]/20 flex items-center justify-between"
                    >
                      <span>All Statuses</span>
                      {statusFilter === 'ALL' && <Check className="w-3.5 h-3.5 text-[#FF5A36]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('ACTIVE');
                        setStatusFilterOpen(false);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-[#FFF0EB] dark:hover:bg-[#FF5A36]/20 flex items-center justify-between text-emerald-600"
                    >
                      <span>Active Only</span>
                      {statusFilter === 'ACTIVE' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Center: Action Pills (Reload, PDF, Excel, Print) */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (dataLoaded) {
                    setDataLoaded(false);
                    toast.show("Day Book hidden. Click 'Show Today' to reveal", 'info');
                  } else {
                    handleRevealCash();
                  }
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 shadow-2xs transition-colors cursor-pointer"
                title="Toggle / Reload View (Alt + T)"
              >
                <RotateCcw className={`w-3 h-3 text-zinc-400 ${isRevealing ? 'animate-spin' : ''}`} />
                <span>{dataLoaded ? 'Reload' : 'Show Today'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-[#18181B] hover:bg-[#FF5A36] text-white shadow-xs transition-colors"
                title="Print / Save as PDF"
              >
                <FileText className="w-3 h-3" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-[#e65100] hover:bg-[#cf4300] text-white shadow-xs transition-colors"
                title="Download Excel CSV file"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-[#28a745] hover:bg-[#218838] text-white shadow-xs transition-colors"
                title="Print Day Book"
              >
                <Printer className="w-3 h-3" />
                <span>Print</span>
              </button>
            </div>

            {/* Right: Quick Search Input */}
            <div className="flex items-center gap-2 self-end md:self-auto">

              <div className="relative flex items-center">
                <input
                  id="cash-quick-search"
                  type="text"
                  placeholder="Quick Search ( / )"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  className="h-7 w-44 md:w-56 px-2.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-xs text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-[#FF5A36] shadow-inner"
                />
                <button
                  type="button"
                  className="h-7 px-2 border-y border-r border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 text-zinc-600 dark:text-zinc-200 rounded-r text-xs flex items-center justify-center"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 4. MAIN BODY */}
          <div className="max-w-7xl mx-auto px-3 md:px-6 py-5">
            <AnimatePresence mode="wait">
              {!dataLoaded ? (
                <motion.div
                  key="show-today-cash-card"
                  initial={{ opacity: 0, scale: 0.94, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, filter: 'blur(10px)', y: -24 }}
                  transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                  className="py-24 md:py-32 flex flex-col items-center justify-center space-y-5 select-none"
                >
                  {/* Glowing Ambient Aura */}
                  <div className="relative group">
                    <motion.div
                      animate={{
                        scale: [1, 1.18, 1],
                        opacity: [0.35, 0.75, 0.35],
                      }}
                      transition={{
                        duration: 3,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute -inset-5 rounded-full bg-gradient-to-r from-[#FF6B4A]/50 via-[#FF5A36]/60 to-[#FF4522]/50 blur-xl pointer-events-none"
                    />

                    {/* Advance Level Liquid Glass Button */}
                    <motion.button
                      type="button"
                      onClick={handleRevealCash}
                      disabled={isRevealing}
                      whileHover={{ scale: 1.05, y: -2 }}
                      whileTap={{ scale: 0.94 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                      className="relative px-8 py-3.5 rounded-full bg-gradient-to-r from-[#FF6B4A] via-[#FF5A36] to-[#E03E1A] text-white font-black text-xs md:text-sm uppercase tracking-wider shadow-[0_14px_34px_-6px_rgba(255,90,54,0.5),inset_0_1px_1px_rgba(255,255,255,0.7),inset_0_-1px_1px_rgba(0,0,0,0.2)] border border-white/30 flex items-center gap-2.5 transition-all overflow-hidden cursor-pointer"
                    >
                      {/* Specular Glaze Sheen Reflection Sweep */}
                      <div className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-[-25deg] -translate-x-full group-hover:translate-x-[350%] transition-transform duration-1000 ease-out pointer-events-none" />

                      {isRevealing ? (
                        <>
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                            className="w-4 h-4 border-2 border-white border-t-transparent rounded-full flex-shrink-0"
                          />
                          <span className="font-extrabold tracking-widest animate-pulse">
                            Decrypting Day Book...
                          </span>
                        </>
                      ) : (
                        <>
                          <Banknote className="w-5 h-5 text-white/95 group-hover:rotate-12 transition-transform duration-300" />
                          <span>Show Today&apos;s Cash</span>
                          <Sparkles className="w-4 h-4 text-white/80 group-hover:scale-125 group-hover:rotate-45 transition-transform duration-300" />
                        </>
                      )}
                    </motion.button>
                  </div>

                  {/* Keyboard Shortcut Pill */}
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800/80 shadow-2xs backdrop-blur-md text-zinc-500 dark:text-zinc-400 text-xs font-mono select-none"
                  >
                    <span>Shortcut:</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-bold text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-[10px] shadow-2xs">Alt</kbd>
                    <span>+</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-bold text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-[10px] shadow-2xs">T</kbd>
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  key="day-book-loaded-view"
                  initial="hidden"
                  animate="visible"
                  variants={{
                    hidden: { opacity: 0 },
                    visible: {
                      opacity: 1,
                      transition: {
                        staggerChildren: 0.08,
                        delayChildren: 0.04,
                      },
                    },
                  }}
                  className="space-y-6"
                >
                  {/* CASH TRANSACTIONS TABLE */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 28, scale: 0.98, filter: 'blur(8px)' },
                      visible: {
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        filter: 'blur(0px)',
                        transition: { type: 'spring', stiffness: 300, damping: 25 },
                      },
                    }}
                    className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-300 dark:border-zinc-800 shadow-sm overflow-hidden"
                  >
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#f7f5f0] dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 font-bold uppercase text-[11px] border-b border-zinc-300 dark:border-zinc-800">
                        <th className="py-2.5 px-3 w-12 text-center">#</th>
                        <th className="py-2.5 px-3 w-28">DATE</th>
                        <th className="py-2.5 px-4 min-w-[200px]">DESCRIPTION</th>
                        <th className="py-2.5 px-3 text-right">INCOME/CR</th>
                        <th className="py-2.5 px-3 text-right">EXPENSE/DR</th>
                        <th className="py-2.5 px-4 text-right min-w-[120px]">BALANCE</th>
                        <th className="py-2.5 px-3 text-center w-20">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {/* Opening Balance Row (Exact Screenshot 4 Match) */}
                      <tr className="bg-[#faf9f7] dark:bg-zinc-900 font-bold">
                        <td className="py-2.5 px-3 text-center text-zinc-400 font-mono">•</td>
                        <td className="py-2.5 px-3 font-mono text-zinc-500">01-09-2026</td>
                        <td className="py-2.5 px-4 font-black text-zinc-800 dark:text-zinc-100">
                          Opening Balance
                        </td>
                        <td className="py-2.5 px-3 text-right text-zinc-400 font-mono">-</td>
                        <td className="py-2.5 px-3 text-right text-zinc-400 font-mono">-</td>
                        <td className="py-2.5 px-4 text-right font-black font-mono text-[#28a745] text-sm">
                          {formatINR(openingBalances.totalOpening)}
                        </td>
                        <td className="py-2.5 px-3 text-center text-zinc-400">-</td>
                      </tr>

                      {/* Empty State Banner (Exact Screenshot 4 Match) */}
                      {!showDemoRows || displayedRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-5 text-center bg-white dark:bg-zinc-900">
                            <div className="inline-flex items-center justify-center gap-2 text-rose-600 font-extrabold text-sm uppercase tracking-wide py-1">
                              <AlertTriangle className="w-4 h-4 text-rose-600" />
                              <span>NO RESULTS FOUND</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        displayedRows.map((tx) => (
                          <tr
                            key={tx.id}
                            className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                          >
                            <td className="py-2.5 px-3 text-center font-mono text-zinc-500">
                              {tx.serialNo}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-zinc-600 dark:text-zinc-400">
                              {tx.date}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                                {tx.description}
                              </div>
                              {tx.remarks && (
                                <div className="text-[10px] text-zinc-400 font-normal">
                                  {tx.remarks}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                              {tx.incomeCr > 0 ? formatINR(tx.incomeCr) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                              {tx.expenseDr > 0 ? formatINR(tx.expenseDr) : '-'}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold text-zinc-800 dark:text-zinc-200">
                              {formatINR(tx.balance)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenView(tx)}
                                  className="h-6 w-6 rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 inline-flex items-center justify-center transition-colors"
                                  title="View Voucher"
                                >
                                  <Eye className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(tx)}
                                  className="h-6 w-6 rounded-full bg-cyan-50 text-cyan-600 hover:bg-cyan-100 dark:bg-cyan-950/40 dark:text-cyan-400 inline-flex items-center justify-center transition-colors"
                                  title="Edit Voucher"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTx(tx.id)}
                                  className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 inline-flex items-center justify-center transition-colors"
                                  title="Delete Voucher"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </motion.div>

                {/* 5. 3x4 METRIC SUMMARY CARDS (Live Reactive & Dynamically Computed) */}
                <motion.div
                  variants={{
                    hidden: { opacity: 0, y: 22, filter: 'blur(6px)' },
                    visible: {
                      opacity: 1,
                      y: 0,
                      filter: 'blur(0px)',
                      transition: { type: 'spring', stiffness: 280, damping: 24 },
                    },
                  }}
                  className="space-y-3 pt-2"
                >
                  {/* ROW 1: CASH METRICS */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-blue-200 dark:border-blue-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <DollarSign className="w-5 h-5 font-black" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-zinc-800 dark:text-zinc-100 truncate">
                          ₹{formatINR(summaryMetrics.openingCash)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Opening Cash</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-emerald-200 dark:border-emerald-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-emerald-600 truncate">
                          +₹{formatINR(summaryMetrics.cashIncome)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Cash Income</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-rose-200 dark:border-rose-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <TrendingDown className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-rose-600 truncate">
                          -₹{formatINR(summaryMetrics.cashExpense)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Cash Expense</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-amber-200 dark:border-amber-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <Coins className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400 truncate">
                          ₹{formatINR(summaryMetrics.closingCash)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Closing Cash</div>
                      </div>
                    </div>
                  </div>

                  {/* ROW 2: BANK METRICS */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-blue-200 dark:border-blue-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-blue-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-zinc-800 dark:text-zinc-100 truncate">
                          ₹{formatINR(summaryMetrics.openingBank)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Opening Bank</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-emerald-200 dark:border-emerald-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <ArrowUpRight className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-emerald-600 truncate">
                          +₹{formatINR(summaryMetrics.bankIncome)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Bank Income</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-rose-200 dark:border-rose-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-rose-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <ArrowDownLeft className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-rose-600 truncate">
                          -₹{formatINR(summaryMetrics.bankExpense)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Bank Expense</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-amber-200 dark:border-amber-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400 truncate">
                          ₹{formatINR(summaryMetrics.closingBank)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Closing Bank</div>
                      </div>
                    </div>
                  </div>

                  {/* ROW 3: TOTAL NET METRICS */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-blue-200 dark:border-blue-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-blue-700 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-zinc-800 dark:text-zinc-100 truncate">
                          ₹{formatINR(summaryMetrics.totalOpening)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Total Opening</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-emerald-200 dark:border-emerald-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-emerald-600 truncate">
                          +₹{formatINR(summaryMetrics.totalIncome)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Total Income</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-rose-200 dark:border-rose-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-rose-700 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <TrendingDown className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-rose-600 truncate">
                          -₹{formatINR(summaryMetrics.totalExpense)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Total Expense</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-amber-200 dark:border-amber-900 shadow-xs flex items-center gap-3.5">
                      <div className="h-10 w-10 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                        <Banknote className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400 truncate">
                          ₹{formatINR(summaryMetrics.totalClosing)}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">Total Closing</div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

            {/* 6. BOTTOM NOTICE ALERT BANNER (Liquid Glassmorphism & Interactive Expand) */}
            <div className="mt-8 relative overflow-hidden rounded-2xl sm:rounded-[22px] p-4 sm:p-4.5 bg-amber-500/[0.07] dark:bg-amber-500/[0.09] backdrop-blur-2xl backdrop-saturate-150 border border-amber-500/25 dark:border-amber-500/30 shadow-[0_12px_32px_-6px_rgba(245,158,11,0.1),inset_0_1px_1px_rgba(255,255,255,0.85),inset_0_-1px_1px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-6px_rgba(245,158,11,0.22),inset_0_1px_1px_rgba(255,255,255,0.16)] transition-all duration-300">
              {/* Glossy top specular reflection */}
              <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 dark:from-white/[0.08] to-transparent pointer-events-none rounded-t-[22px]" />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  {/* Glowing Amber Glass Icon Badge */}
                  <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-[0_0_16px_rgba(245,158,11,0.3)] flex-shrink-0 mt-0.5 sm:mt-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        Reconciliation Notice
                      </span>
                    </div>
                    <p className="text-xs sm:text-[12.5px] font-medium text-amber-950 dark:text-amber-100/90 leading-relaxed">
                      The total of Cash-Income/Cash-Expense and Bank-Income/Bank-Expense (showing in footer) in Detailed report may not reconcile if transactions contain unapproved cheques.
                    </p>
                  </div>
                </div>

                {/* Show More / Show Less Toggle Button */}
                <button
                  type="button"
                  onClick={() => setShowNoticeDetails((prev) => !prev)}
                  className="self-end sm:self-center flex-shrink-0 px-3 py-1.5 rounded-full bg-amber-500/10 dark:bg-amber-500/20 hover:bg-amber-500/20 dark:hover:bg-amber-500/30 border border-amber-500/30 text-amber-900 dark:text-amber-100 font-bold text-xs inline-flex items-center gap-1.5 transition-all active:scale-95 shadow-2xs cursor-pointer"
                >
                  <span>{showNoticeDetails ? 'Show Less' : 'Show More'}</span>
                  <motion.span
                    animate={{ rotate: showNoticeDetails ? 180 : 0 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    className="inline-block"
                  >
                    ▾
                  </motion.span>
                </button>
              </div>

              {/* Expandable Reconciliation Detail Breakdown */}
              <AnimatePresence>
                {showNoticeDetails && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 pt-3.5 border-t border-amber-500/20 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      {/* Card 1: Cheque Holding */}
                      <div className="p-3 rounded-xl bg-white/60 dark:bg-zinc-900/60 border border-amber-500/20 backdrop-blur-md">
                        <p className="font-bold text-amber-900 dark:text-amber-200 text-[11px] uppercase tracking-wider mb-1">
                          1. Pending Clearance
                        </p>
                        <p className="text-zinc-600 dark:text-zinc-300 text-[11px] leading-relaxed">
                          Cheques that are deposited or issued but not yet passed by the bank remain outside the reconciled bank book.
                        </p>
                      </div>

                      {/* Card 2: Calculation Logic */}
                      <div className="p-3 rounded-xl bg-white/60 dark:bg-zinc-900/60 border border-amber-500/20 backdrop-blur-md">
                        <p className="font-bold text-amber-900 dark:text-amber-200 text-[11px] uppercase tracking-wider mb-1">
                          2. Detailed vs Footer
                        </p>
                        <p className="text-zinc-600 dark:text-zinc-300 text-[11px] leading-relaxed">
                          Footer totals reflect verified cleared transactions. For full audit trails, switch view to <strong>Ledger Wise</strong>.
                        </p>
                      </div>

                      {/* Card 3: Direct Action Shortcut */}
                      <div className="p-3 rounded-xl bg-white/60 dark:bg-zinc-900/60 border border-amber-500/20 backdrop-blur-md flex flex-col justify-between">
                        <div>
                          <p className="font-bold text-amber-900 dark:text-amber-200 text-[11px] uppercase tracking-wider mb-1">
                            3. Manage Cheques
                          </p>
                          <p className="text-zinc-600 dark:text-zinc-300 text-[11px] leading-relaxed">
                            Approve or update clearance dates in the Cheques Configuration tab.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('configs');
                            setConfigSubtab('cheques');
                            toast.show('Switched to Cheques Configuration', 'info');
                          }}
                          className="mt-2 w-full py-1 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition-colors shadow-2xs"
                        >
                          Open Cheques Configuration →
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </>
      )}

      {/* VIEW 2: CONFIGS TAB (Exact Screenshots 2 & 3 Match) */}
      {activeTab === 'configs' && (
        <div className="max-w-7xl mx-auto px-3 md:px-6 py-4 flex flex-col md:flex-row gap-4 items-start">
          {/* Left Sidebar Subtabs (Screenshot 2 & 3 Match) */}
          <div className="w-full md:w-44 flex-shrink-0 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-800 shadow-xs p-1.5 space-y-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setConfigSubtab('ledgers')}
              className={`w-full px-3 py-2 rounded-md text-left transition-all ${
                configSubtab === 'ledgers'
                  ? 'bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FFA38C] shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              Ledgers
            </button>
            <button
              type="button"
              onClick={() => setConfigSubtab('cheques')}
              className={`w-full px-3 py-2 rounded-md text-left transition-all ${
                configSubtab === 'cheques'
                  ? 'bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FFA38C] shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              Cheques
            </button>
          </div>

          {/* Right Content */}
          <div className="flex-1 w-full min-w-0">
            {/* SUBTAB 1: LEDGERS (Screenshot 2 Match: 2-Column Split) */}
            {configSubtab === 'ledgers' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* LEFT: LEDGERS (71 Records) */}
                <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col">
                  {/* Panel Header */}
                  <div className="bg-[#faf9f7] dark:bg-zinc-900/80 px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 uppercase">
                      <Search className="w-3.5 h-3.5 text-zinc-400" />
                      <span>LEDGERS</span>
                      <RotateCcw
                        className="w-3 h-3 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                        onClick={() => {
                          setLedgersList(LEDGERS_LIST);
                          toast.success('Reset ledgers list to default');
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddLedgerModal(true)}
                      className="px-2.5 py-0.5 rounded bg-[#c82333] hover:bg-[#bd2130] text-white font-bold text-xs flex items-center gap-1 shadow-xs"
                    >
                      <span>+ ADD</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Sub-bar */}
                  <div className="px-3 py-1.5 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                    <div className="flex items-center gap-1.5">
                      <span className="text-rose-600 font-bold">
                        🔗 1-{Math.min(10, ledgersList.length)} OF {ledgersList.length} RECORDS
                      </span>
                      <span className="px-1.5 py-0.5 border rounded text-[10px]">10 / page ▾</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono text-[10px]">
                      <span className="px-1.5 py-0.5 bg-[#FF5A36] text-white rounded font-bold">1</span>
                      <span className="px-1.5 py-0.5 border rounded hover:bg-zinc-100 cursor-pointer">2</span>
                      <span className="px-1.5 py-0.5 border rounded hover:bg-zinc-100 cursor-pointer">3</span>
                      <span className="px-1.5 py-0.5 border rounded hover:bg-zinc-100 cursor-pointer">Next</span>
                      <span className="px-1.5 py-0.5 border rounded hover:bg-zinc-100 cursor-pointer">Last</span>
                    </div>
                  </div>

                  {/* Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#f7f5f0] dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 font-bold uppercase text-[10px] border-b border-zinc-200 dark:border-zinc-800">
                          <th className="py-2 px-2.5 w-10 text-center">#</th>
                          <th className="py-2 px-2 w-20">HEAD</th>
                          <th className="py-2 px-3">NAME</th>
                          <th className="py-2 px-3 text-center w-20">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 font-medium">
                        {ledgersList.slice(0, 10).map((l) => (
                          <tr key={l.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                            <td className="py-2 px-2.5 text-center font-mono text-zinc-400">
                              {l.id}
                            </td>
                            <td className="py-2 px-2 text-zinc-400 font-mono text-[11px]">{l.head || '-'}</td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-1.5">
                                {l.isFlagged && (
                                  <Bookmark className="w-3 h-3 text-emerald-600 fill-emerald-600 flex-shrink-0" />
                                )}
                                <span className="text-zinc-800 dark:text-zinc-200">{l.name}</span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingLedger({ id: l.id, name: l.name })}
                                  className="h-5 w-5 rounded-full bg-cyan-600 text-white flex items-center justify-center shadow-xs hover:bg-cyan-700"
                                  title="Edit Ledger"
                                >
                                  <Edit2 className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLedger(l.id)}
                                  className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 inline-flex items-center justify-center transition-colors"
                                  title="Delete Ledger"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* RIGHT: LEDGER HEADS (17 Records) */}
                <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col">
                  {/* Panel Header */}
                  <div className="bg-[#faf9f7] dark:bg-zinc-900/80 px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 uppercase">
                      <Search className="w-3.5 h-3.5 text-zinc-400" />
                      <span>LEDGER HEADS</span>
                      <RotateCcw
                        className="w-3 h-3 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                        onClick={() => {
                          setLedgerHeadsList(LEDGER_HEADS_LIST);
                          toast.success('Reset ledger heads list');
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddLedgerHeadModal(true)}
                      className="px-2.5 py-0.5 rounded bg-[#1e7e34] hover:bg-[#19692c] text-white font-bold text-xs flex items-center gap-1 shadow-xs"
                    >
                      <span>+ ADD</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Sub-bar */}
                  <div className="px-3 py-1.5 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                    <div className="flex items-center gap-1.5">
                      <span className="text-rose-600 font-bold">
                        🔗 1-{Math.min(10, ledgerHeadsList.length)} OF {ledgerHeadsList.length} RECORDS
                      </span>
                      <span className="px-1.5 py-0.5 border rounded text-[10px]">10 / page ▾</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono text-[10px]">
                      <span className="px-1.5 py-0.5 bg-[#FF5A36] text-white rounded font-bold">1</span>
                      <span className="px-1.5 py-0.5 border rounded hover:bg-zinc-100 cursor-pointer">2</span>
                    </div>
                  </div>

                  {/* Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#f7f5f0] dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 font-bold uppercase text-[10px] border-b border-zinc-200 dark:border-zinc-800">
                          <th className="py-2 px-2.5 w-10 text-center">#</th>
                          <th className="py-2 px-3">NAME</th>
                          <th className="py-2 px-3 text-center w-20">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 font-medium">
                        {ledgerHeadsList.slice(0, 10).map((h) => (
                          <tr key={h.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                            <td className="py-2 px-2.5 text-center font-mono text-zinc-400">
                              {h.id}
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-1.5">
                                <Bookmark className="w-3 h-3 text-emerald-600 fill-emerald-600 flex-shrink-0" />
                                <span className="text-zinc-800 dark:text-zinc-200">{h.name}</span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteLedgerHead(h.id)}
                                className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 inline-flex items-center justify-center transition-colors"
                                title="Delete Ledger Head"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* SUBTAB 2: CHEQUES (Screenshot 3 Match) */}
            {configSubtab === 'cheques' && (
              <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col">
                {/* Search Bar Header */}
                <div className="bg-[#faf9f7] dark:bg-zinc-900/80 px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 uppercase">
                    <Search className="w-3.5 h-3.5 text-zinc-400" />
                    <span>CHEQUES</span>
                    <RotateCcw
                      className="w-3 h-3 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                      onClick={() => {
                        setChequeSearch('');
                        toast.success('Search reset');
                      }}
                    />
                  </div>
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                </div>

                {/* Sub-bar with PDF, Excel, Print */}
                <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-rose-600 font-bold">🔗 {displayedCheques.length} RECORDS</span>
                    <span className="px-2 py-0.5 border rounded text-[11px]">10 / page ▾</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-2.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs flex items-center gap-1 shadow-xs hover:bg-zinc-100"
                      title="Print / Save PDF"
                    >
                      <FileText className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={handleExportChequesExcel}
                      className="px-2.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs flex items-center gap-1 shadow-xs hover:bg-zinc-100"
                      title="Export Cheques Excel (.csv)"
                    >
                      <FileSpreadsheet className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-2.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs flex items-center gap-1 shadow-xs hover:bg-zinc-100"
                      title="Print Cheques Register"
                    >
                      <Printer className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="relative flex items-center">
                    <input
                      type="text"
                      placeholder="Quick search..."
                      value={chequeSearch}
                      onChange={(e) => setChequeSearch(e.target.value)}
                      className="h-7 w-40 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                    />
                    <button type="button" className="p-1 text-zinc-400">
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#f7f5f0] dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 font-bold uppercase text-[10px] border-b border-zinc-200 dark:border-zinc-800">
                        <th className="py-2 px-3 w-10 text-center">#</th>
                        <th className="py-2 px-3">DATE</th>
                        <th className="py-2 px-3">MEMBER</th>
                        <th className="py-2 px-3">AMOUNT</th>
                        <th className="py-2 px-3">DUE ON</th>
                        <th className="py-2 px-3">CLEARED ON</th>
                        <th className="py-2 px-3">CHEQUE NO</th>
                        <th className="py-2 px-3">USER</th>
                        <th className="py-2 px-3">REMARKS</th>
                        <th className="py-2 px-3 text-center">ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedCheques.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-8 text-center bg-white dark:bg-zinc-900">
                            <div className="inline-flex items-center justify-center gap-2 text-zinc-400 font-bold text-xs uppercase tracking-wide">
                              <AlertTriangle className="w-4 h-4 text-zinc-400" />
                              <span>NO CHEQUE RECORDS FOUND</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        displayedCheques.map((chq, idx) => (
                          <tr key={chq.id || idx} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 border-b border-zinc-100 dark:border-zinc-800">
                            <td className="py-2.5 px-3 text-center font-mono text-zinc-400">{chq.serialNo || idx + 1}</td>
                            <td className="py-2.5 px-3 font-mono text-zinc-700 dark:text-zinc-300">{chq.date}</td>
                            <td className="py-2.5 px-3 font-semibold text-zinc-800 dark:text-zinc-200">{chq.member}</td>
                            <td className="py-2.5 px-3 font-mono font-bold text-emerald-600">₹{formatINR(chq.amount)}</td>
                            <td className="py-2.5 px-3 font-mono text-zinc-500">{chq.dueOn}</td>
                            <td className="py-2.5 px-3 font-mono text-zinc-500">
                              {chq.status === 'PASSED' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                                  ✓ {chq.clearedOn || 'Cleared'}
                                </span>
                              ) : (
                                <span className="text-amber-600 dark:text-amber-400 font-bold text-[10px] uppercase bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full">
                                  Pending Clearance
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold text-zinc-700 dark:text-zinc-300">{chq.chequeNo}</td>
                            <td className="py-2.5 px-3 text-zinc-500">{chq.user}</td>
                            <td className="py-2.5 px-3 text-zinc-500 text-[11px]">{chq.remarks}</td>
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {chq.status !== 'PASSED' ? (
                                  <button
                                    type="button"
                                    onClick={() => handlePassCheque(chq.id)}
                                    className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] shadow-2xs transition-colors"
                                  >
                                    Pass / Clear
                                  </button>
                                ) : (
                                  <span className="text-[10px] font-bold text-emerald-600 uppercase">Passed</span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCheque(chq.id)}
                                  className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 inline-flex items-center justify-center transition-colors"
                                  title="Delete Cheque"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7. ADD CASH MODAL (Exact Screenshots 2 & 3 Match)         */}
      {/* ========================================================= */}
      <AnimatePresence>
        {showAddCashModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-0 bg-black/65 backdrop-blur-md"
              onClick={() => setShowAddCashModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
              transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
              className="relative w-full max-w-5xl rounded-2xl bg-[#faf8f4] dark:bg-[#121215] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 select-none font-sans flex flex-col max-h-[92vh]"
            >
              {/* Top Specular Sheen Highlight */}
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

              {/* Modal Header */}
              <div className="bg-white dark:bg-zinc-900 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-800 dark:text-zinc-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#FF5A36] animate-pulse" />
                  ADD CASH
                </h3>
                <motion.button
                  type="button"
                  whileHover={{ rotate: 90, scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowAddCashModal(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveCash} className="p-4 space-y-4 flex-1 overflow-y-auto">
              {/* Top Controls: Date, Office Checkbox, Show/Hide dropdown */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Date */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">
                    Date: <span className="text-rose-500">*</span>
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type="date"
                      value={cashDate}
                      onChange={(e) => setCashDate(e.target.value)}
                      required
                      className="h-7 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs text-zinc-800 dark:text-zinc-100"
                    />
                  </div>
                </div>

                {/* Select Office Automatically */}
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                    Select Office <Info className="w-3 h-3 text-zinc-400" />
                  </span>
                  <label className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cashOfficeAuto}
                      onChange={(e) => setCashOfficeAuto(e.target.checked)}
                      className="rounded border-zinc-300 text-[#FF5A36] focus:ring-[#FF5A36]"
                    />
                    <span>Automatically</span>
                  </label>
                </div>

                {/* Show/Hide Dropdown (Screenshot 3 Match) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowHideDropdownOpen(!showHideDropdownOpen)}
                    className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#1e7e34] hover:bg-[#19692c] text-white font-bold text-xs shadow-xs"
                  >
                    <span>Show/Hide</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {showHideDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowHideDropdownOpen(false)}
                      />
                      <div className="absolute right-0 mt-1 w-44 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 shadow-2xl py-2 z-50 text-xs space-y-1.5 px-3">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showDiscountCol}
                            onChange={(e) => setShowDiscountCol(e.target.checked)}
                            className="rounded text-rose-600 focus:ring-rose-500"
                          />
                          <span className="font-bold text-rose-600">Discount</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showRemarksCol}
                            onChange={(e) => setShowRemarksCol(e.target.checked)}
                            className="rounded text-blue-600 focus:ring-blue-500"
                          />
                          <span className="font-bold text-blue-600">Remarks</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showBalanceCol}
                            onChange={(e) => setShowBalanceCol(e.target.checked)}
                            className="rounded text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="font-bold text-emerald-600">Balance</span>
                        </label>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Dynamic Entry Lines Container (Red bordered line 1) */}
              <div className="space-y-2">
                {cashLines.map((line, idx) => (
                  <div
                    key={line.id}
                    className="p-2.5 rounded-lg bg-white dark:bg-zinc-800/80 border border-zinc-300 dark:border-zinc-700 shadow-xs flex flex-wrap items-center gap-2 text-xs"
                  >
                    <div className="h-6 w-6 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                      {idx + 1}
                    </div>

                    <div className="min-w-[140px] flex-1">
                      <select
                        value={line.member}
                        onChange={(e) => updateCashLine(line.id, 'member', e.target.value)}
                        className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs text-zinc-800 dark:text-zinc-100 font-medium"
                      >
                        {SAMPLE_MEMBERS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-[140px] flex-1 flex items-center gap-1">
                      <select
                        value={line.ledger}
                        onChange={(e) => updateCashLine(line.id, 'ledger', e.target.value)}
                        className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs text-zinc-800 dark:text-zinc-100 font-medium"
                      >
                        {SAMPLE_LEDGERS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => toast.show('Quick Add Ledger modal', 'info')}
                        className="h-8 w-8 rounded bg-[#FF5A36] hover:bg-[#FF4522] text-white font-bold flex items-center justify-center text-sm flex-shrink-0 shadow-xs"
                        title="Add New Ledger"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center rounded border border-zinc-300 dark:border-zinc-700 p-0.5 bg-zinc-100 dark:bg-zinc-800">
                      <button
                        type="button"
                        onClick={() => updateCashLine(line.id, 'mode', 'Cash')}
                        className={`px-2 py-0.5 rounded text-xs font-bold transition-all ${
                          line.mode === 'Cash'
                            ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                            : 'text-zinc-500'
                        }`}
                      >
                        Cash
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCashLine(line.id, 'mode', 'Bank')}
                        className={`px-2 py-0.5 rounded text-xs font-bold transition-all ${
                          line.mode === 'Bank'
                            ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                            : 'text-zinc-500'
                        }`}
                      >
                        Bank
                      </button>
                    </div>

                    <div className="w-28 flex-shrink-0">
                      <select
                        value={line.bankName}
                        onChange={(e) => updateCashLine(line.id, 'bankName', e.target.value)}
                        disabled={line.mode === 'Cash'}
                        className={`w-full h-8 px-2 rounded border text-xs ${
                          line.mode === 'Cash'
                            ? 'bg-zinc-100 dark:bg-zinc-800/40 text-zinc-400 border-zinc-200'
                            : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border-zinc-300'
                        }`}
                      >
                        {SAMPLE_BANKS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        updateCashLine(line.id, 'type', line.type === 'Inc' ? 'Exp' : 'Inc')
                      }
                      className={`h-8 px-2.5 rounded font-black text-xs transition-colors ${
                        line.type === 'Inc'
                          ? 'bg-[#28a745] text-white hover:bg-[#218838]'
                          : 'bg-[#c82333] text-white hover:bg-[#bd2130]'
                      }`}
                    >
                      {line.type}
                    </button>

                    {showDiscountCol && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateCashLine(
                              line.id,
                              'discountType',
                              line.discountType === 'Cr' ? 'Dr' : 'Cr'
                            )
                          }
                          className="h-8 px-2 rounded bg-[#c82333] text-white font-bold text-xs"
                        >
                          {line.discountType}
                        </button>
                        <input
                          type="number"
                          placeholder="Discount"
                          value={line.discount}
                          onChange={(e) => updateCashLine(line.id, 'discount', e.target.value)}
                          className="h-8 w-20 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-mono"
                        />
                      </div>
                    )}

                    <div className="w-28 flex-shrink-0">
                      <input
                        type="number"
                        placeholder="Amount *"
                        required
                        value={line.amount}
                        onChange={(e) => updateCashLine(line.id, 'amount', e.target.value)}
                        className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-mono font-bold text-zinc-900 dark:text-white"
                      />
                    </div>

                    {showRemarksCol && (
                      <div className="min-w-[120px] flex-1">
                        <input
                          type="text"
                          placeholder="Remarks"
                          value={line.remarks}
                          onChange={(e) => updateCashLine(line.id, 'remarks', e.target.value)}
                          className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                        />
                      </div>
                    )}

                    <input
                      type="checkbox"
                      checked={line.checked}
                      onChange={(e) => updateCashLine(line.id, 'checked', e.target.checked)}
                      className="rounded border-zinc-300 text-[#FF5A36] focus:ring-[#FF5A36]"
                    />

                    {cashLines.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCashLines((prev) => prev.filter((p) => p.id !== line.id))
                        }
                        className="h-6 w-6 rounded-full text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center transition-colors"
                        title="Remove Line"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddCashLine}
                className="text-xs font-bold text-[#FF5A36] dark:text-[#FFA38C] hover:underline inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Entry Line</span>
              </button>

              {/* Modal Footer (Exact Screenshot 2 Match) */}
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer font-bold text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={cashAutoClose}
                      onChange={(e) => setCashAutoClose(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span>Auto Close</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer font-bold text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={cashLockValues}
                      onChange={(e) => setCashLockValues(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span className="flex items-center gap-1">
                      {cashLockValues ? <Lock className="w-3 h-3 text-amber-600" /> : <Unlock className="w-3 h-3 text-zinc-400" />}
                      Lock
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCashModal(false)}
                    className="px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 rounded bg-[#007acc] hover:bg-[#0069b0] text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    SAVE Alt+s
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* ========================================================= */}
    {/* 8. ADD CHEQUES MODAL (Exact Screenshot 5 Match)           */}
    {/* ========================================================= */}
    <AnimatePresence>
      {showAddChequeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
            onClick={() => setShowAddChequeModal(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            className="relative w-full max-w-2xl rounded-2xl bg-[#faf8f4] dark:bg-[#121215] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 select-none font-sans"
          >
            {/* Top Specular Sheen Highlight */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

            {/* Modal Header */}
            <div className="bg-white dark:bg-zinc-900 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-rose-600 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                ADD CHEQUES
              </h3>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowAddChequeModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveCheque} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Date: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={chequeDate}
                    onChange={(e) => setChequeDate(e.target.value)}
                    required
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs text-zinc-800 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Due On: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={chequeDueOn}
                    onChange={(e) => setChequeDueOn(e.target.value)}
                    required
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs text-zinc-800 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Member: <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={chequeMember}
                    onChange={(e) => setChequeMember(e.target.value)}
                    required
                    className="w-full h-8 px-2.5 rounded border border-[#FF5A36]/60 dark:border-[#FF5A36]/60 bg-white dark:bg-zinc-800 text-xs text-zinc-800 dark:text-zinc-100 font-medium focus:ring-1 focus:ring-[#FF5A36]"
                  >
                    {SAMPLE_MEMBERS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Ledger: <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={chequeLedger}
                    onChange={(e) => setChequeLedger(e.target.value)}
                    required
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs text-zinc-800 dark:text-zinc-100 font-medium"
                  >
                    {SAMPLE_LEDGERS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Amount: <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      required
                      placeholder="0.00"
                      value={chequeAmount}
                      onChange={(e) => setChequeAmount(e.target.value)}
                      className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-mono font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setChequeType(chequeType === 'Inc' ? 'Exp' : 'Inc')}
                      className={`h-8 px-2.5 rounded font-black text-xs transition-colors flex-shrink-0 ${
                        chequeType === 'Inc'
                          ? 'bg-[#28a745] text-white hover:bg-[#218838]'
                          : 'bg-[#c82333] text-white hover:bg-[#bd2130]'
                      }`}
                    >
                      {chequeType}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Bank
                  </label>
                  <select
                    value={chequeBank}
                    onChange={(e) => setChequeBank(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
                  >
                    {SAMPLE_BANKS.slice(1).map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="Cheque No / Note"
                    value={chequeRemarks}
                    onChange={(e) => setChequeRemarks(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <label className="flex items-center gap-1.5 cursor-pointer font-bold text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={chequeAutoClose}
                    onChange={(e) => setChequeAutoClose(e.target.checked)}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Auto Close</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddChequeModal(false)}
                    className="px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 rounded bg-[#007acc] hover:bg-[#0069b0] text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    SAVE Alt+s
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* ========================================================= */}
    {/* 9. EDIT TRANSACTION MODAL                                  */}
    {/* ========================================================= */}
    <AnimatePresence>
      {showEditModal && editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
            onClick={() => setShowEditModal(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 font-sans"
          >
            {/* Top Specular Sheen Highlight */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

            {/* Modal Header */}
            <div className="bg-[#faf8f4] dark:bg-zinc-900 px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-cyan-600/15 border border-cyan-600/30 text-cyan-600 flex items-center justify-center">
                  <Edit2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                    Edit Voucher #{editingTx.serialNo}
                  </h3>
                  <p className="text-[11px] text-zinc-500 font-mono">Date: {editingTx.date}</p>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowEditModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Date
                  </label>
                  <input
                    type="text"
                    value={editingTx.date}
                    onChange={(e) => setEditingTx({ ...editingTx, date: e.target.value })}
                    required
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={editingTx.mode}
                    onChange={(e) => setEditingTx({ ...editingTx, mode: e.target.value as PaymentMode })}
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
                  >
                    <option value="CASH">CASH</option>
                    <option value="BANK">BANK</option>
                    <option value="CHEQUE">CHEQUE</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={editingTx.description}
                  onChange={(e) => setEditingTx({ ...editingTx, description: e.target.value })}
                  required
                  className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Member / Counter
                  </label>
                  <input
                    type="text"
                    value={editingTx.member}
                    onChange={(e) => setEditingTx({ ...editingTx, member: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Ledger
                  </label>
                  <select
                    value={editingTx.ledger}
                    onChange={(e) => setEditingTx({ ...editingTx, ledger: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                  >
                    {SAMPLE_LEDGERS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-emerald-600 mb-1">
                    Income (Cr) Amount ₹
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editingTx.incomeCr || ''}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setEditingTx({
                        ...editingTx,
                        incomeCr: val,
                        expenseDr: val > 0 ? 0 : editingTx.expenseDr,
                      });
                    }}
                    placeholder="0.00"
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs font-bold text-emerald-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-rose-600 mb-1">
                    Expense (Dr) Amount ₹
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editingTx.expenseDr || ''}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setEditingTx({
                        ...editingTx,
                        expenseDr: val,
                        incomeCr: val > 0 ? 0 : editingTx.incomeCr,
                      });
                    }}
                    placeholder="0.00"
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs font-bold text-rose-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Remarks / Narration
                </label>
                <input
                  type="text"
                  value={editingTx.remarks || ''}
                  onChange={(e) => setEditingTx({ ...editingTx, remarks: e.target.value })}
                  className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                />
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 rounded bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* ========================================================= */}
    {/* 10. VIEW VOUCHER RECEIPT MODAL                             */}
    {/* ========================================================= */}
    <AnimatePresence>
      {showViewModal && viewingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
            onClick={() => setShowViewModal(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-[#151518] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 font-sans"
          >
            {/* Top Specular Sheen Highlight */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

            {/* Header */}
            <div className="bg-[#FFF0EB] dark:bg-[#FF5A36]/10 px-6 py-4 border-b border-[#FF5A36]/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#FF6B4A] to-[#FF4522] text-white flex items-center justify-center shadow-md">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                    Day Book Cash Voucher
                  </h3>
                  <p className="text-[11px] font-bold text-[#FF5A36]">
                    Voucher #{viewingTx.serialNo} • {viewingTx.date}
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowViewModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Voucher Body */}
            <div className="p-6 space-y-4 text-xs">
              {/* Slip Metadata Banner */}
              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase text-zinc-400">Payment Channel</div>
                  <div className="text-xs font-black text-zinc-800 dark:text-zinc-100 mt-0.5">
                    {viewingTx.mode} {viewingTx.bankName ? `• ${viewingTx.bankName}` : ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-zinc-400">Transaction Type</div>
                  <div className={`text-xs font-black mt-0.5 ${viewingTx.incomeCr > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {viewingTx.incomeCr > 0 ? 'RECEIPT (CREDIT)' : 'PAYMENT (DEBIT)'}
                  </div>
                </div>
              </div>

              {/* Data Table */}
              <div className="space-y-2 border-y border-zinc-200 dark:border-zinc-800 py-3">
                <div className="flex justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/50">
                  <span className="text-zinc-500 font-medium">Description:</span>
                  <span className="font-bold text-zinc-800 dark:text-zinc-100 text-right">{viewingTx.description}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/50">
                  <span className="text-zinc-500 font-medium">Member / Party:</span>
                  <span className="font-bold text-zinc-800 dark:text-zinc-100 text-right">{viewingTx.member}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/50">
                  <span className="text-zinc-500 font-medium">Ledger Account:</span>
                  <span className="font-bold text-[#FF5A36] text-right">{viewingTx.ledger}</span>
                </div>
                {viewingTx.remarks && (
                  <div className="flex justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/50">
                    <span className="text-zinc-500 font-medium">Remarks / Narration:</span>
                    <span className="text-zinc-600 dark:text-zinc-400 text-right">{viewingTx.remarks}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 items-center bg-emerald-50/60 dark:bg-emerald-950/20 px-3 rounded-lg mt-2">
                  <span className="font-black text-xs uppercase text-zinc-700 dark:text-zinc-300">Voucher Amount:</span>
                  <span className="font-mono font-black text-base text-emerald-600">
                    ₹{formatINR(viewingTx.incomeCr || viewingTx.expenseDr)}
                  </span>
                </div>
                <div className="flex justify-between py-1 px-3 text-[11px] text-zinc-500">
                  <span>Closing Book Balance:</span>
                  <span className="font-mono font-bold text-zinc-700 dark:text-zinc-300">₹{formatINR(viewingTx.balance)}</span>
                </div>
              </div>

              {/* Authorisation Stamps */}
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="border border-dashed border-zinc-300 dark:border-zinc-700 rounded-lg p-2.5 text-center">
                  <div className="h-6 flex items-center justify-center font-serif italic text-zinc-400 text-[11px]">raneesh</div>
                  <div className="border-t border-zinc-200 dark:border-zinc-700 pt-1 text-[10px] font-bold text-zinc-400 uppercase">Cashier / Prepared By</div>
                </div>
                <div className="border border-dashed border-zinc-300 dark:border-zinc-700 rounded-lg p-2.5 text-center">
                  <div className="h-6 flex items-center justify-center font-serif italic text-zinc-400 text-[11px]">admin verified</div>
                  <div className="border-t border-zinc-200 dark:border-zinc-700 pt-1 text-[10px] font-bold text-zinc-400 uppercase">Authorized Signatory</div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowViewModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#FF5A36] hover:bg-[#E03E1A] text-white font-bold text-xs transition-colors shadow-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* ========================================================= */}
    {/* 11. ADD LEDGER MODAL                                       */}
    {/* ========================================================= */}
    <AnimatePresence>
      {showAddLedgerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/65 backdrop-blur-md"
            onClick={() => setShowAddLedgerModal(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 font-sans"
          >
            {/* Top Specular Sheen Highlight */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

            <div className="bg-[#faf8f4] dark:bg-zinc-900 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#c82333] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#c82333] animate-pulse" />
                + ADD NEW LEDGER
              </h3>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowAddLedgerModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <form onSubmit={handleSaveLedger} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Ledger Name: <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Quarry Machinery Grease"
                  value={newLedgerName}
                  onChange={(e) => setNewLedgerName(e.target.value)}
                  required
                  autoFocus
                  className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Ledger Head / Category:
                </label>
                <select
                  value={newLedgerCategory}
                  onChange={(e) => setNewLedgerCategory(e.target.value)}
                  className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
                >
                  {ledgerHeadsList.map((h) => (
                    <option key={h.id} value={h.name}>
                      {h.name}
                    </option>
                  ))}
                  <option value="General Inc/Exp">General Inc/Exp</option>
                  <option value="Operating Expense">Operating Expense</option>
                </select>
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddLedgerModal(false)}
                  className="px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 rounded bg-[#c82333] hover:bg-[#bd2130] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  Create Ledger
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

      {/* ========================================================= */}
      {/* 12. ADD LEDGER HEAD MODAL                                  */}
      {/* ========================================================= */}
      <AnimatePresence>
        {showAddLedgerHeadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-0 bg-black/65 backdrop-blur-md"
              onClick={() => setShowAddLedgerHeadModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
              transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
              className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 font-sans"
            >
              {/* Top Specular Sheen Highlight */}
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

              <div className="bg-[#faf8f4] dark:bg-zinc-900 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#1e7e34] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#1e7e34] animate-pulse" />
                  + ADD LEDGER HEAD
                </h3>
                <motion.button
                  type="button"
                  whileHover={{ rotate: 90, scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowAddLedgerHeadModal(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>

              <form onSubmit={handleSaveLedgerHead} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Head Name: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Environmental Cess"
                    value={newLedgerHeadName}
                    onChange={(e) => setNewLedgerHeadName(e.target.value)}
                    required
                    autoFocus
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
                  />
                </div>

                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddLedgerHeadModal(false)}
                    className="px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 rounded bg-[#1e7e34] hover:bg-[#19692c] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    Create Head
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* 13. EDIT LEDGER MODAL                                      */}
      {/* ========================================================= */}
      <AnimatePresence>
        {editingLedger && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-0 bg-black/65 backdrop-blur-md"
              onClick={() => setEditingLedger(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
              transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
              className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#121215] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 font-sans"
            >
              {/* Top Specular Sheen Highlight */}
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

              <div className="bg-[#faf8f4] dark:bg-zinc-900 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-cyan-700 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyan-600 animate-pulse" />
                  EDIT LEDGER #{editingLedger.id}
                </h3>
                <motion.button
                  type="button"
                  whileHover={{ rotate: 90, scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setEditingLedger(null)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>

              <form onSubmit={handleUpdateLedger} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Ledger Name: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editingLedger.name}
                    onChange={(e) => setEditingLedger({ ...editingLedger, name: e.target.value })}
                    required
                    autoFocus
                    className="w-full h-8 px-2.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
                  />
                </div>

                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingLedger(null)}
                    className="px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 rounded bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
