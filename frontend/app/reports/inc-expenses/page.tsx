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
  ChevronDown,
  ChevronUp,
  Calendar,
  Check,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Coins,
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
  Info,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { playModalOpenSound, playModalCloseSound } from '@/lib/sound-effects';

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

// Types
type JournalType = 'Inc/Dr' | 'Exp/Cr';

interface JournalEntryLine {
  id: string;
  member: string;
  ledger: string;
  amount: string;
  type: JournalType;
  remarks: string;
}

interface JournalRecord {
  id: string;
  serialNo: number;
  date: string;
  member: string;
  ledger: string;
  type: JournalType;
  amount: number;
  remarks: string;
}

const SAMPLE_MEMBERS = [
  'Select',
  'STAR INFRA CONSTRUCTIONS',
  'ROYAL BLUE METALS',
  'ANAS TRANSPORT TRUCK FLEET',
  'WESTERN CRUSHER QUARRY SUPPLIES',
  'SUDHEESH DRIVER BATTA',
  'PIT OPERATOR WAGE CREW',
  'KSEB SUBSTATION TARIFF',
  'BPCL FUEL OUTLET',
  'MINING CESS & ROYALTY DEPOT',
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
  'General Inc/Exp',
  'Electricity Charges',
  'Explosives & Blasting',
];

const LEDGERS_LIST = [
  { id: '1', name: 'All Water Service', isFlagged: false },
  { id: '2', name: 'Bank Charge', isFlagged: true },
  { id: '3', name: 'Bank Deposit', isFlagged: true },
  { id: '4', name: 'Bank Interest', isFlagged: true },
  { id: '5', name: 'Bank Opening', isFlagged: true },
  { id: '6', name: 'Bank Receipt', isFlagged: false },
  { id: '7', name: 'Bank Withdrawal', isFlagged: true },
  { id: '8', name: 'Car Exp', isFlagged: false },
  { id: '9', name: 'Cash Receipt', isFlagged: false },
  { id: '10', name: 'Diesel Account', isFlagged: true },
  { id: '11', name: 'Driver Bata', isFlagged: true },
  { id: '12', name: 'Electricity Bill', isFlagged: false },
  { id: '13', name: 'Explosives & Blasting', isFlagged: true },
  { id: '14', name: 'Jaw Crusher Spares', isFlagged: false },
];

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
];

export default function IncExpensesPage() {
  const toast = useToast();

  // Subtabs: List vs Configs
  const [activeTab, setActiveTab] = useState<'list' | 'configs'>('list');

  // Search Drawer
  const [searchDrawerOpen, setSearchDrawerOpen] = useState(false);
  const [dateFrom, setDateFrom] = useState('2026-09-12');
  const [dateTo, setDateTo] = useState('2026-09-12');
  const [filterMember, setFilterMember] = useState('Select');
  const [filterLedger, setFilterLedger] = useState('Select Ledger');
  const [quickSearch, setQuickSearch] = useState('');

  // Table Data State
  const [dataLoaded, setDataLoaded] = useState(false);
  const [isRevealing, setIsRevealing] = useState(false);
  const [showDemoRows, setShowDemoRows] = useState(false);

  // Status Filter Pill
  const [statusFilterOpen, setStatusFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CANCELLED'>('ALL');

  // Add Journal Modal State
  const [showAddJournalModal, setShowAddJournalModal] = useState(false);

  // Automatic Audio Feedback on Modal Open / Dismiss
  const prevModalOpenRef = React.useRef(false);
  useEffect(() => {
    if (showAddJournalModal && !prevModalOpenRef.current) {
      playModalOpenSound();
    } else if (!showAddJournalModal && prevModalOpenRef.current) {
      playModalCloseSound();
    }
    prevModalOpenRef.current = showAddJournalModal;
  }, [showAddJournalModal]);

  const [journalDate, setJournalDate] = useState('2026-09-12');
  const [showBalanceCol, setShowBalanceCol] = useState(true);
  const [autoClose, setAutoClose] = useState(true);
  const [journalLines, setJournalLines] = useState<JournalEntryLine[]>([
    {
      id: 'line-1',
      member: 'Select',
      ledger: 'Select Ledger',
      amount: '',
      type: 'Inc/Dr',
      remarks: '',
    },
  ]);

  // Sample Journals Records
  const [journals, setJournals] = useState<JournalRecord[]>([
    {
      id: 'j-01',
      serialNo: 1,
      date: '12-09-2026',
      member: 'STAR INFRA CONSTRUCTIONS',
      ledger: 'General Inc/Exp',
      type: 'Inc/Dr',
      amount: 12500.0,
      remarks: 'Material adjustment voucher',
    },
    {
      id: 'j-02',
      serialNo: 2,
      date: '12-09-2026',
      member: 'ANAS TRANSPORT TRUCK FLEET',
      ledger: 'Driver Bata',
      type: 'Exp/Cr',
      amount: 4200.0,
      remarks: 'Trip batta clearance for 3 trucks',
    },
  ]);

  // Configs Loaded State
  const [configsLoadedLedgers, setConfigsLoadedLedgers] = useState(false);
  const [configsLoadedHeads, setConfigsLoadedHeads] = useState(false);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt + J : Add Journal
      if (e.altKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setShowAddJournalModal(true);
      }
      // Alt + T : Show Today's Journals
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleRevealJournals();
      }
      // Esc : Close modal
      if (e.key === 'Escape') {
        setShowAddJournalModal(false);
        setStatusFilterOpen(false);
      }
      // / : Quick search
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        document.getElementById('journal-quick-search')?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRevealing]);

  const handleRevealJournals = () => {
    if (isRevealing) return;
    playRevealSound();
    setIsRevealing(true);
    setTimeout(() => {
      setDataLoaded(true);
      setShowDemoRows(true);
      setIsRevealing(false);
      toast.success("Today's Journals loaded successfully");
    }, 420);
  };

  const formatINR = (val: number) => {
    return val.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const handleAddLine = () => {
    setJournalLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        member: 'Select',
        ledger: 'Select Ledger',
        amount: '',
        type: 'Inc/Dr',
        remarks: '',
      },
    ]);
  };

  const updateLine = (id: string, field: keyof JournalEntryLine, val: any) => {
    setJournalLines((prev) =>
      prev.map((ln) => (ln.id === id ? { ...ln, [field]: val } : ln))
    );
  };

  const handleSaveJournal = (e: React.FormEvent) => {
    e.preventDefault();
    const validLines = journalLines.filter((l) => parseFloat(l.amount) > 0);
    if (validLines.length === 0) {
      toast.error('Please enter amount for at least one journal line');
      return;
    }

    const newEntries: JournalRecord[] = validLines.map((l, idx) => ({
      id: `j-${Date.now()}-${idx}`,
      serialNo: journals.length + idx + 1,
      date: journalDate,
      member: l.member !== 'Select' ? l.member : 'General Ledger',
      ledger: l.ledger !== 'Select Ledger' ? l.ledger : 'Journal Adjustment',
      type: l.type,
      amount: parseFloat(l.amount) || 0,
      remarks: l.remarks || 'Journal voucher entry',
    }));

    setJournals((prev) => [...newEntries, ...prev]);
    setDataLoaded(true);
    setShowDemoRows(true);
    toast.success(`${validLines.length} Journal entry saved`);

    if (autoClose) {
      setShowAddJournalModal(false);
    }
    setJournalLines([
      {
        id: `line-${Date.now()}`,
        member: 'Select',
        ledger: 'Select Ledger',
        amount: '',
        type: 'Inc/Dr',
        remarks: '',
      },
    ]);
  };

  const displayedRows = useMemo(() => {
    if (!dataLoaded || !showDemoRows) return [];
    return journals.filter((j) => {
      if (!quickSearch.trim()) return true;
      const q = quickSearch.toLowerCase();
      return (
        j.member.toLowerCase().includes(q) ||
        j.ledger.toLowerCase().includes(q) ||
        j.remarks.toLowerCase().includes(q)
      );
    });
  }, [dataLoaded, showDemoRows, journals, quickSearch]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    displayedRows.forEach((r) => {
      if (r.type === 'Inc/Dr') inc += r.amount;
      else exp += r.amount;
    });
    return { inc, exp, net: inc - exp };
  }, [displayedRows]);

  return (
    <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11] text-zinc-900 dark:text-zinc-100 antialiased select-none font-sans pb-20">
      {/* 1. TOP SUBTABS (Finexy Style: Inc_expenses & Configs) */}
      <div className="bg-white/85 dark:bg-[#151518]/85 border-b border-black/[0.05] dark:border-white/[0.06] px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-4 text-xs font-bold">
          {/* Subtabs in Finexy pill container with Spring Gliding Pill & Sound */}
          <SegmentedTabs
            activeTab={activeTab}
            onChange={(tabId) => setActiveTab(tabId as any)}
            layoutId="incExpensesTabPill"
            tabs={[
              { id: 'list', label: 'List' },
              { id: 'configs', label: 'Configs' },
            ]}
          />

          {/* Action Button: + ADD JOURNAL (Finexy Coral Orange Pill) */}
          <button
            type="button"
            onClick={() => setShowAddJournalModal(true)}
            className="h-9 px-5 text-xs font-bold rounded-full inline-flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
            title="Add Journal Entry (Alt + J)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ADD JOURNAL</span>
          </button>
        </div>

        {/* Right Badge: INCOME & EXPENSE */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FF7A59] text-xs font-extrabold shadow-2xs border border-[#FF5A36]/20">
            <Coins className="w-3.5 h-3.5" />
            <span>INCOME & EXPENSE</span>
          </div>
        </div>
      </div>

      {/* VIEW 1: LIST TAB */}
      {activeTab === 'list' && (
        <>
          {/* SEARCH JOURNALS STRIP */}
          <div className="bg-[#faf9f7] dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 px-4 md:px-6 py-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSearchDrawerOpen(!searchDrawerOpen)}
                className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wide hover:text-[#FF5A36] transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-zinc-400" />
                <span>SEARCH JOURNALS</span>
                <RotateCcw
                  className="w-3 h-3 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    toast.success('Filters reset');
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

            {searchDrawerOpen && (
              <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs animate-in slide-in-from-top-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">From Date</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">To Date</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Member</label>
                  <select
                    value={filterMember}
                    onChange={(e) => setFilterMember(e.target.value)}
                    className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                  >
                    {SAMPLE_MEMBERS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Ledger</label>
                  <select
                    value={filterLedger}
                    onChange={(e) => setFilterLedger(e.target.value)}
                    className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                  >
                    {SAMPLE_LEDGERS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* TOOLBAR */}
          <div className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-4 md:px-6 py-2 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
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
                  <div className="absolute left-0 mt-1 w-40 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 shadow-xl py-1 z-50 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('ALL');
                        setStatusFilterOpen(false);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-[#FFF0EB] flex items-center justify-between"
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
                      className="w-full px-3 py-1.5 text-left hover:bg-[#FFF0EB] flex items-center justify-between text-emerald-600"
                    >
                      <span>Active Only</span>
                      {statusFilter === 'ACTIVE' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (dataLoaded) {
                    setDataLoaded(false);
                    toast.show("Journals hidden. Click 'Show Today' to reveal", 'info');
                  } else {
                    handleRevealJournals();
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
                onClick={() => toast.show('Exporting PDF...', 'info')}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-[#18181B] hover:bg-[#FF5A36] text-white shadow-xs"
              >
                <FileText className="w-3 h-3" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() => toast.show('Exporting Excel...', 'info')}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-[#e65100] hover:bg-[#cf4300] text-white shadow-xs"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-[#28a745] hover:bg-[#218838] text-white shadow-xs"
              >
                <Printer className="w-3 h-3" />
                <span>Print</span>
              </button>
            </div>

            <div className="flex items-center gap-2 self-end md:self-auto">
              {dataLoaded && (
                <button
                  type="button"
                  onClick={() => setShowDemoRows(!showDemoRows)}
                  className="text-[11px] font-semibold text-[#FF5A36] dark:text-[#FFA38C] hover:underline"
                >
                  {showDemoRows ? 'Show Empty State' : 'Load Demo Journals'}
                </button>
              )}

              <div className="relative flex items-center">
                <input
                  id="journal-quick-search"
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

          {/* MAIN BODY */}
          <div className="max-w-7xl mx-auto px-3 md:px-6 py-6">
            <AnimatePresence mode="wait">
              {!dataLoaded ? (
                <motion.div
                  key="show-today-journals-card"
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
                      className="absolute -inset-5 rounded-full bg-gradient-to-r from-[#d9534f]/50 via-[#c9302c]/60 to-[#ac2925]/50 blur-xl pointer-events-none"
                    />

                    {/* Advance Level Liquid Glass Button */}
                    <motion.button
                      type="button"
                      onClick={handleRevealJournals}
                      disabled={isRevealing}
                      whileHover={{ scale: 1.05, y: -2 }}
                      whileTap={{ scale: 0.94 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                      className="relative px-8 py-3.5 rounded-full bg-gradient-to-r from-[#d9534f] via-[#c9302c] to-[#ac2925] text-white font-black text-xs md:text-sm uppercase tracking-wider shadow-[0_14px_34px_-6px_rgba(201,48,44,0.5),inset_0_1px_1px_rgba(255,255,255,0.7),inset_0_-1px_1px_rgba(0,0,0,0.2)] border border-white/30 flex items-center gap-2.5 transition-all overflow-hidden cursor-pointer"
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
                            Loading Journals...
                          </span>
                        </>
                      ) : (
                        <>
                          <Coins className="w-5 h-5 text-white/95 group-hover:rotate-12 transition-transform duration-300" />
                          <span>Show Today&apos;s Journals</span>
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
                  key="journals-loaded-view"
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
                  className="space-y-4"
                >
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 24, scale: 0.98, filter: 'blur(8px)' },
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
                        <th className="py-2.5 px-4 min-w-[180px]">MEMBER</th>
                        <th className="py-2.5 px-4 min-w-[180px]">LEDGER</th>
                        <th className="py-2.5 px-3 text-right">INCOME/DR</th>
                        <th className="py-2.5 px-3 text-right">EXPENSE/CR</th>
                        <th className="py-2.5 px-4">REMARKS</th>
                        <th className="py-2.5 px-3 text-center w-20">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {!showDemoRows || displayedRows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 text-center bg-white dark:bg-zinc-900">
                            <div className="inline-flex items-center justify-center gap-2 text-rose-600 font-extrabold text-sm uppercase tracking-wide">
                              <AlertTriangle className="w-4 h-4 text-rose-600" />
                              <span>NO RESULTS FOUND</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        displayedRows.map((j) => (
                          <tr
                            key={j.id}
                            className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                          >
                            <td className="py-2.5 px-3 text-center font-mono text-zinc-500">
                              {j.serialNo}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-zinc-600 dark:text-zinc-400">
                              {j.date}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-zinc-800 dark:text-zinc-200">
                              {j.member}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-zinc-700 dark:text-zinc-300">
                              {j.ledger}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                              {j.type === 'Inc/Dr' ? formatINR(j.amount) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                              {j.type === 'Exp/Cr' ? formatINR(j.amount) : '-'}
                            </td>
                            <td className="py-2.5 px-4 text-zinc-500 text-[11px]">
                              {j.remarks}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setJournals((prev) => prev.filter((p) => p.id !== j.id));
                                  toast.success('Journal entry deleted');
                                }}
                                className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 inline-flex items-center justify-center transition-colors"
                                title="Delete Entry"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </motion.div>

                {/* Subtotals Footer */}
                {showDemoRows && displayedRows.length > 0 && (
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 16 },
                      visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 280, damping: 24 } },
                    }}
                    className="bg-white dark:bg-zinc-900 rounded-lg p-3 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs font-bold"
                  >
                    <span className="text-zinc-500">Total Entries: {displayedRows.length}</span>
                    <div className="flex items-center gap-6">
                      <span className="text-emerald-600 font-mono">
                        Total Income/Dr: ₹{formatINR(totals.inc)}
                      </span>
                      <span className="text-rose-600 font-mono">
                        Total Expense/Cr: ₹{formatINR(totals.exp)}
                      </span>
                      <span className="text-[#FF5A36] dark:text-[#FFA38C] font-mono">
                        Net: ₹{formatINR(totals.net)}
                      </span>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </>
      )}

      {/* VIEW 2: CONFIGS TAB (Exact Screenshot 3 Match) */}
      {activeTab === 'configs' && (
        <div className="max-w-7xl mx-auto px-3 md:px-6 py-4 flex flex-col md:flex-row gap-4 items-start">
          <div className="w-full md:w-44 flex-shrink-0 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-800 shadow-xs p-1.5 space-y-1 text-xs font-bold">
            <button
              type="button"
              className="w-full px-3 py-2 rounded-md text-left bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FFA38C] shadow-xs"
            >
              Ledgers
            </button>
          </div>

          <div className="flex-1 w-full min-w-0 grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* LEFT: LEDGERS */}
            <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col">
              <div className="bg-[#faf9f7] dark:bg-zinc-900/80 px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 uppercase">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <span>LEDGERS</span>
                  <RotateCcw className="w-3 h-3 text-zinc-400 cursor-pointer" />
                </div>
                <button
                  type="button"
                  onClick={() => toast.show('Add Ledger modal', 'info')}
                  className="px-2.5 py-0.5 rounded bg-[#c82333] hover:bg-[#bd2130] text-white font-bold text-xs flex items-center gap-1 shadow-xs"
                >
                  <span>+ ADD</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>

              <div className="px-3 py-1.5 border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                <span className="px-1.5 py-0.5 border rounded text-[10px]">10 / page ▾</span>
              </div>

              <div className="p-10 flex items-center justify-center min-h-[220px]">
                {!configsLoadedLedgers ? (
                  <button
                    type="button"
                    onClick={() => setConfigsLoadedLedgers(true)}
                    className="px-4 py-1.5 rounded bg-[#c82333] hover:bg-[#bd2130] text-white font-bold text-xs shadow-sm transition-colors"
                  >
                    Show Ledgers
                  </button>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#f7f5f0] text-zinc-600 font-bold uppercase text-[10px] border-b">
                        <th className="py-2 px-2.5 w-10 text-center">#</th>
                        <th className="py-2 px-3">NAME</th>
                        <th className="py-2 px-3 text-center w-16">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 font-medium">
                      {LEDGERS_LIST.slice(0, 8).map((l) => (
                        <tr key={l.id}>
                          <td className="py-2 px-2.5 text-center text-zinc-400">{l.id}</td>
                          <td className="py-2 px-3">{l.name}</td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => toast.success('Ledger removed')}
                              className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 inline-flex items-center justify-center transition-colors"
                              title="Delete Ledger"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* RIGHT: LEDGER HEADS */}
            <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-300 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col">
              <div className="bg-[#faf9f7] dark:bg-zinc-900/80 px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 uppercase">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <span>LEDGER HEADS</span>
                  <RotateCcw className="w-3 h-3 text-zinc-400 cursor-pointer" />
                </div>
                <button
                  type="button"
                  onClick={() => toast.show('Add Ledger Head modal', 'info')}
                  className="px-2.5 py-0.5 rounded bg-[#1e7e34] hover:bg-[#19692c] text-white font-bold text-xs flex items-center gap-1 shadow-xs"
                >
                  <span>+ ADD</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>

              <div className="px-3 py-1.5 border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                <span className="px-1.5 py-0.5 border rounded text-[10px]">10 / page ▾</span>
              </div>

              <div className="p-10 flex items-center justify-center min-h-[220px]">
                {!configsLoadedHeads ? (
                  <button
                    type="button"
                    onClick={() => setConfigsLoadedHeads(true)}
                    className="px-4 py-1.5 rounded bg-[#1e7e34] hover:bg-[#19692c] text-white font-bold text-xs shadow-sm transition-colors"
                  >
                    Show Ledger Heads
                  </button>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#f7f5f0] text-zinc-600 font-bold uppercase text-[10px] border-b">
                        <th className="py-2 px-2.5 w-10 text-center">#</th>
                        <th className="py-2 px-3">NAME</th>
                        <th className="py-2 px-3 text-center w-16">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 font-medium">
                      {LEDGER_HEADS_LIST.slice(0, 8).map((h) => (
                        <tr key={h.id}>
                          <td className="py-2 px-2.5 text-center text-zinc-400">{h.id}</td>
                          <td className="py-2 px-3">{h.name}</td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => toast.success('Ledger head removed')}
                              className="h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 inline-flex items-center justify-center transition-colors"
                              title="Delete Head"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD JOURNAL MODAL (Screenshot 2 Match) */}
      <AnimatePresence>
        {showAddJournalModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-0 bg-black/65 backdrop-blur-md"
              onClick={() => setShowAddJournalModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16, filter: 'blur(8px)' }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 0.94, y: 12, filter: 'blur(6px)' }}
              transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
              className="relative w-full max-w-3xl rounded-2xl bg-[#faf8f4] dark:bg-[#121215] border border-zinc-200/80 dark:border-zinc-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden z-10 select-none font-sans flex flex-col max-h-[92vh]"
            >
              {/* Top Specular Sheen Highlight */}
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/60 dark:via-white/25 to-transparent pointer-events-none z-20" />

              {/* Header */}
              <div className="bg-white dark:bg-zinc-900 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-800 dark:text-zinc-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#FF5A36] animate-pulse" />
                  ADD JOURNAL
                </h3>
                <motion.button
                  type="button"
                  whileHover={{ rotate: 90, scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowAddJournalModal(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>

            <form onSubmit={handleSaveJournal} className="p-4 space-y-4">
              {/* Date & Balance */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">
                    Date: <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="date"
                    value={journalDate}
                    onChange={(e) => setJournalDate(e.target.value)}
                    required
                    className="h-7 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-xs"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">Balance</span>
                  <label className="flex items-center gap-1 cursor-pointer font-bold text-emerald-600">
                    <input
                      type="checkbox"
                      checked={showBalanceCol}
                      onChange={(e) => setShowBalanceCol(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Show</span>
                  </label>
                </div>
              </div>

              {/* Dynamic Line (Screenshot 2 Match) */}
              <div className="space-y-2">
                {journalLines.map((line, idx) => (
                  <div
                    key={line.id}
                    className="p-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.08] shadow-xs flex flex-wrap items-center gap-2 text-xs"
                  >
                    <div className="h-6 w-6 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                      {idx + 1}
                    </div>

                    <div className="min-w-[140px] flex-1">
                      <select
                        value={line.member}
                        onChange={(e) => updateLine(line.id, 'member', e.target.value)}
                        className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-medium"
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
                        onChange={(e) => updateLine(line.id, 'ledger', e.target.value)}
                        className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-medium"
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
                      >
                        +
                      </button>
                    </div>

                    <div className="w-28 flex-shrink-0">
                      <input
                        type="number"
                        placeholder="Amount *"
                        required
                        value={line.amount}
                        onChange={(e) => updateLine(line.id, 'amount', e.target.value)}
                        className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-mono font-bold"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        updateLine(line.id, 'type', line.type === 'Inc/Dr' ? 'Exp/Cr' : 'Inc/Dr')
                      }
                      className={`h-8 px-2.5 rounded font-black text-xs transition-colors ${
                        line.type === 'Inc/Dr'
                          ? 'bg-[#28a745] text-white hover:bg-[#218838]'
                          : 'bg-[#c82333] text-white hover:bg-[#bd2130]'
                      }`}
                    >
                      {line.type}
                    </button>

                    <div className="min-w-[120px] flex-1">
                      <input
                        type="text"
                        placeholder="Remarks"
                        value={line.remarks}
                        onChange={(e) => updateLine(line.id, 'remarks', e.target.value)}
                        className="w-full h-8 px-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                      />
                    </div>

                    {journalLines.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setJournalLines((prev) => prev.filter((p) => p.id !== line.id))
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
                onClick={handleAddLine}
                className="text-xs font-bold text-[#FF5A36] dark:text-[#FFA38C] hover:underline inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Journal Line</span>
              </button>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer font-bold text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={autoClose}
                    onChange={(e) => setAutoClose(e.target.checked)}
                    className="rounded text-rose-600 focus:ring-rose-500"
                  />
                  <span>Auto Close</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddJournalModal(false)}
                    className="px-4 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 rounded bg-[#007acc] hover:bg-[#0069b0] text-white font-bold shadow-sm"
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
  </div>
  );
}
