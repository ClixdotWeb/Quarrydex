'use client';

import React, { useState, useMemo } from 'react';
import {
  Activity,
  Search,
  RotateCcw,
  Printer,
  FileSpreadsheet,
  FileText,
  X,
  ChevronDown,
  ChevronUp,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
  Eye,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Filter,
  Check,
  Layers,
  Sparkles,
  Laptop,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

// ==========================================
// TYPES & DATA STRUCTURES (Internal only)
// ==========================================
type ModuleType = 'ALL' | 'CASH' | 'WEIGHBRIDGE' | 'SALE' | 'PURCHASE' | 'JOURNALS' | 'VEHICLES' | 'SETTINGS';
type ActionType = 'ALL' | 'ADD' | 'UPDATE' | 'DELETE' | 'PRINT';
type ActivityStatus = 'Unread' | 'Read';

interface ActivityRecord {
  id: string;
  serialNo: number;
  user: string;
  actionType: 'ADD' | 'UPDATE' | 'DELETE' | 'PRINT';
  timestamp: string;
  description: string;
  module: ModuleType;
  status: ActivityStatus;
  details: {
    title: string;
    date: string;
    memberType: string;
    member: string;
    ledger: string;
    byCash: number;
    byBank: number;
    bankName: string;
    remarks: string;
    referenceNo?: string;
    ipAddress?: string;
    deviceAgent?: string;
    verificationStatus?: string;
  };
}

const SAMPLE_ACTIVITIES: ActivityRecord[] = [
  {
    id: 'act-01',
    serialNo: 1,
    user: 'Admin',
    actionType: 'ADD',
    timestamp: '12-09-2026 12:27 PM',
    description: 'A new cash transaction added for Office: Office',
    module: 'CASH',
    status: 'Unread',
    details: {
      title: 'A NEW CASH TRANSACTION ADDED FOR OFFICE: OFFICE',
      date: '12-09-2026 12:27 PM',
      memberType: 'Office',
      member: 'Office',
      ledger: 'Office Petty Cash',
      byCash: 15000.0,
      byBank: 0.0,
      bankName: '-',
      remarks: 'Quarry site diesel emergency advance drawn',
      referenceNo: 'CSH-00892',
      ipAddress: '192.168.1.104 (Office Terminal 1)',
      deviceAgent: 'Koter 2.9 Web Client (Chrome / Windows)',
      verificationStatus: 'Verified by Cashier Desk',
    },
  },
  {
    id: 'act-02',
    serialNo: 2,
    user: 'Suresh Babu',
    actionType: 'ADD',
    timestamp: '12-09-2026 12:15 PM',
    description: 'Weighbridge Ticket WB-342 gross weighed for KL 65 G 7728',
    module: 'WEIGHBRIDGE',
    status: 'Unread',
    details: {
      title: 'WEIGHBRIDGE DESPATCH COMPLETED FOR KL 65 G 7728',
      date: '12-09-2026 12:15 PM',
      memberType: 'Customer',
      member: 'AIS',
      ledger: 'Sales Account',
      byCash: 10150.0,
      byBank: 0.0,
      bankName: '-',
      remarks: 'Dust 350 CFT @ ₹29/CFT delivered to Calicut site',
      referenceNo: 'WB-00342',
      ipAddress: '192.168.1.101 (Pit Scale Terminal)',
      deviceAgent: 'Avery Weigh-Tronix Serial Bridge v3.1',
      verificationStatus: 'Gross Weight Locked: 28,450 kg',
    },
  },
  {
    id: 'act-03',
    serialNo: 3,
    user: 'Raneesh',
    actionType: 'ADD',
    timestamp: '12-09-2026 11:45 AM',
    description: 'Tax Invoice SALE-1024 issued to Metro Infrastructure',
    module: 'SALE',
    status: 'Unread',
    details: {
      title: 'TAX INVOICE GENERATED FOR METRO INFRASTRUCTURE',
      date: '12-09-2026 11:45 AM',
      memberType: 'Customer',
      member: 'Metro Infrastructure Projects',
      ledger: 'Crusher Sales Account',
      byCash: 0.0,
      byBank: 14280.0,
      bankName: 'HDFC Bank - Calicut',
      remarks: '20mm Metal 420 CFT - Payment on 15d Credit',
      referenceNo: 'TI-3122',
      ipAddress: '192.168.1.103 (Billing Desk 2)',
      deviceAgent: 'Koter 2.9 Billing Station',
      verificationStatus: 'E-Way Bill Generated: 881290334812',
    },
  },
  {
    id: 'act-04',
    serialNo: 4,
    user: 'Deepa Menon',
    actionType: 'ADD',
    timestamp: '12-09-2026 11:10 AM',
    description: 'Cash Receipt REC-805 recorded from AIS',
    module: 'CASH',
    status: 'Read',
    details: {
      title: 'CASH PAYMENT RECEIPT RECORDED FROM AIS',
      date: '12-09-2026 11:10 AM',
      memberType: 'Customer',
      member: 'AIS',
      ledger: 'Customer Ledger',
      byCash: 50000.0,
      byBank: 0.0,
      bankName: '-',
      remarks: 'Part payment received against outstanding bills',
      referenceNo: 'REC-805',
      ipAddress: '192.168.1.102 (Accounts Office)',
      deviceAgent: 'Chrome 128 / Windows 11',
      verificationStatus: 'Receipt Printed & SMS Delivered',
    },
  },
  {
    id: 'act-05',
    serialNo: 5,
    user: 'Suresh Babu',
    actionType: 'ADD',
    timestamp: '12-09-2026 10:30 AM',
    description: 'Raw Stone Boulder Delivery recorded: PB1044',
    module: 'PURCHASE',
    status: 'Read',
    details: {
      title: 'RAW MATERIAL INWARD WEIGHMENT RECORDED',
      date: '12-09-2026 10:30 AM',
      memberType: 'Supplier',
      member: 'Western Ghats Mining Co',
      ledger: 'Boulder Purchase Account',
      byCash: 0.0,
      byBank: 12312.0,
      bankName: 'Federal Bank CC',
      remarks: 'Raw Granite Boulders 32.40 MT from Quarry Face 2',
      referenceNo: 'PB-1044',
      ipAddress: '192.168.1.101 (Pit Scale Terminal)',
      deviceAgent: 'Weighbridge Auto-Inward Bridge',
      verificationStatus: 'Stock Count Transferred to Primary Crusher Hopper',
    },
  },
  {
    id: 'act-06',
    serialNo: 6,
    user: 'Admin',
    actionType: 'UPDATE',
    timestamp: '12-09-2026 09:40 AM',
    description: 'Selling benchmark price revised for M-Sand',
    module: 'SETTINGS',
    status: 'Read',
    details: {
      title: 'PRODUCT BENCHMARK TARIFF MODIFIED',
      date: '12-09-2026 09:40 AM',
      memberType: 'Product',
      member: 'M-Sand (Manufactured Sand)',
      ledger: 'Price Catalog',
      byCash: 0.0,
      byBank: 0.0,
      bankName: '-',
      remarks: 'Retail price updated from ₹34/CFT to ₹36/CFT (+₹2.00)',
      referenceNo: 'CFG-0012',
      ipAddress: '192.168.1.100 (Management Laptop)',
      deviceAgent: 'Admin Portal v2.9',
      verificationStatus: 'Approved by Managing Partner',
    },
  },
  {
    id: 'act-07',
    serialNo: 7,
    user: 'Mujeeb',
    actionType: 'ADD',
    timestamp: '11-09-2026 05:15 PM',
    description: 'Diesel Account Payment: PAY-912 for Tipper KL 65 G 7728',
    module: 'CASH',
    status: 'Read',
    details: {
      title: 'DIESEL FUEL DISPENSING ENTRY',
      date: '11-09-2026 05:15 PM',
      memberType: 'Vehicle',
      member: 'KL 65 G 7728',
      ledger: 'Diesel Fuel Expense',
      byCash: 8075.0,
      byBank: 0.0,
      bankName: '-',
      remarks: '85 Litres diesel dispensed at site bunk (Meter: 14205)',
      referenceNo: 'PAY-912',
      ipAddress: '192.168.1.105 (Fuel Dispenser Terminal)',
      deviceAgent: 'Fuel Pump IoT Controller',
      verificationStatus: 'Driver Signature Captured',
    },
  },
  {
    id: 'act-08',
    serialNo: 8,
    user: 'Raneesh',
    actionType: 'ADD',
    timestamp: '11-09-2026 04:30 PM',
    description: 'Journal JE-941: Tipper Rent adjustment for KL 11 BM 6537',
    module: 'JOURNALS',
    status: 'Read',
    details: {
      title: 'VEHICLE RENT ACCRUAL JOURNAL ENTRY',
      date: '11-09-2026 04:30 PM',
      memberType: 'Vehicle',
      member: 'KL 11 BM 6537',
      ledger: 'Tipper Hire Charges',
      byCash: 0.0,
      byBank: 0.0,
      bankName: '-',
      remarks: '12 Trips boulder haulage @ ₹1,500/Trip credited to contractor',
      referenceNo: 'JE-00941',
      ipAddress: '192.168.1.102 (Accounts Office)',
      deviceAgent: 'Koter 2.9 Accounting Desk',
      verificationStatus: 'Double Entry Balanced',
    },
  },
  {
    id: 'act-09',
    serialNo: 9,
    user: 'Suresh Babu',
    actionType: 'UPDATE',
    timestamp: '11-09-2026 02:00 PM',
    description: 'Pit Weighbridge Scale #1 zero balance re-calibrated',
    module: 'WEIGHBRIDGE',
    status: 'Read',
    details: {
      title: 'SCALE SENSOR DRIFT CORRECTION PERFORMED',
      date: '11-09-2026 02:00 PM',
      memberType: 'Scale',
      member: 'Pit Scale #1 (60 MT)',
      ledger: 'Maintenance Ledger',
      byCash: 0.0,
      byBank: 0.0,
      bankName: '-',
      remarks: 'Zero-point adjusted by -20 kg after heavy rains; test weight matched',
      referenceNo: 'WB-CAL-89',
      ipAddress: '192.168.1.101 (Pit Scale Terminal)',
      deviceAgent: 'Avery Calibration Utility',
      verificationStatus: 'Verified with 10 MT Calibrated Test Weight',
    },
  },
  {
    id: 'act-10',
    serialNo: 10,
    user: 'Admin',
    actionType: 'PRINT',
    timestamp: '11-09-2026 11:30 AM',
    description: 'Monthly Outstandings & Day Book report printed',
    module: 'SETTINGS',
    status: 'Read',
    details: {
      title: 'AUDIT TRIAL CONSOLIDATED REPORT EXPORTED',
      date: '11-09-2026 11:30 AM',
      memberType: 'System',
      member: 'Auditor Desk',
      ledger: 'Administrative',
      byCash: 0.0,
      byBank: 0.0,
      bankName: '-',
      remarks: 'Report sent to HP LaserJet Pro printer in main cabin',
      referenceNo: 'PRN-0044',
      ipAddress: '192.168.1.100 (Management Laptop)',
      deviceAgent: 'Windows Spooler Service',
      verificationStatus: 'Printed 14 Pages successfully',
    },
  },
];

export default function ActivitiesPage() {
  const toast = useToast();

  // State
  const [isSearchOpen, setIsSearchOpen] = useState(true);
  const [filterUser, setFilterUser] = useState<string>('ALL');
  const [filterModule, setFilterModule] = useState<string>('ALL');
  const [filterAction, setFilterAction] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [quickSearch, setQuickSearch] = useState('');
  const [perPage, setPerPage] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal View State
  const [selectedActivityIndex, setSelectedActivityIndex] = useState<number | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  // Filtered Activities
  const filteredActivities = useMemo(() => {
    return SAMPLE_ACTIVITIES.filter((act) => {
      if (filterUser !== 'ALL' && act.user !== filterUser) return false;
      if (filterModule !== 'ALL' && act.module !== filterModule) return false;
      if (filterAction !== 'ALL' && act.actionType !== filterAction) return false;
      if (filterStatus !== 'ALL' && act.status !== filterStatus) return false;

      if (quickSearch.trim()) {
        const q = quickSearch.toLowerCase();
        const matchesUser = act.user.toLowerCase().includes(q);
        const matchesDesc = act.description.toLowerCase().includes(q);
        const matchesDetails = act.details.remarks.toLowerCase().includes(q) || act.details.member.toLowerCase().includes(q);
        return matchesUser || matchesDesc || matchesDetails;
      }

      return true;
    });
  }, [filterUser, filterModule, filterAction, filterStatus, quickSearch]);

  const activeActivity = selectedActivityIndex !== null ? filteredActivities[selectedActivityIndex] : null;

  const handleOpenView = (index: number) => {
    setSelectedActivityIndex(index);
    setIsViewModalOpen(true);
  };

  const handlePrevActivity = () => {
    if (selectedActivityIndex !== null && selectedActivityIndex > 0) {
      setSelectedActivityIndex(selectedActivityIndex - 1);
    }
  };

  const handleNextActivity = () => {
    if (selectedActivityIndex !== null && selectedActivityIndex < filteredActivities.length - 1) {
      setSelectedActivityIndex(selectedActivityIndex + 1);
    }
  };

  const handleResetFilters = () => {
    setFilterUser('ALL');
    setFilterModule('ALL');
    setFilterAction('ALL');
    setFilterStatus('ALL');
    setQuickSearch('');
    toast.show('Filters reset', 'info');
  };

  return (
    <div className="min-h-screen bg-[#f4f5f8] dark:bg-[#0e0e11] text-neutral-900 dark:text-neutral-100 pb-16 font-sans">
      {/* ========================================================================= */}
      <div className="bg-white/90 dark:bg-[#18181b]/90 border-b border-black/[0.04] dark:border-white/[0.06] px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-4 text-xs font-bold">
          <div className="flex items-center gap-1.5 p-1 bg-neutral-100 dark:bg-zinc-800/60 rounded-full">
            <button className="px-4 py-1.5 text-xs font-semibold rounded-full bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-xs">
              Activities Log
            </button>
          </div>

          <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1 hidden sm:block" />

          <button
            onClick={() => toast.success('Activities stream refreshed')}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white text-xs font-bold rounded-full shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>REFRESH FEED</span>
          </button>
        </div>

        {/* Right Badge Identifier */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-1.5 bg-neutral-950 dark:bg-white dark:text-neutral-950 text-white rounded-full text-xs font-bold tracking-wider uppercase shadow-xs">
            <span className="w-2 h-2 rounded-full bg-[#FF4D26]" />
            <span>ACTIVITIES</span>
          </div>
        </div>
      </div>

      <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
        {/* ========================================================================= */}
        {/* SEARCH ACTIVITIES ACCORDION (Finexy Pure White Card)                      */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] overflow-hidden transition-all">
          <div
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className="px-5 py-3.5 bg-neutral-50/50 dark:bg-zinc-800/40 border-b border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between cursor-pointer select-none"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-900 dark:text-white">
              <Search className="w-3.5 h-3.5 text-[#FF4D26]" />
              <span className="tracking-wide uppercase">SEARCH ACTIVITIES</span>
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
              {/* User Selector */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  User / Operator
                </label>
                <select
                  value={filterUser}
                  onChange={(e) => setFilterUser(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                >
                  <option value="ALL">All Users</option>
                  <option value="Admin">Admin</option>
                  <option value="Raneesh">Raneesh</option>
                  <option value="Suresh Babu">Suresh Babu</option>
                  <option value="Deepa Menon">Deepa Menon</option>
                  <option value="Mujeeb">Mujeeb</option>
                </select>
              </div>

              {/* Module Selector */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  Module
                </label>
                <select
                  value={filterModule}
                  onChange={(e) => setFilterModule(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                >
                  <option value="ALL">All Modules</option>
                  <option value="CASH">Cash & Bank</option>
                  <option value="WEIGHBRIDGE">Weighbridge Scale</option>
                  <option value="SALE">Sales & Invoicing</option>
                  <option value="PURCHASE">Purchase & Inward</option>
                  <option value="JOURNALS">Journals</option>
                  <option value="SETTINGS">Settings & Security</option>
                </select>
              </div>

              {/* Action Type */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  Action Type
                </label>
                <select
                  value={filterAction}
                  onChange={(e) => setFilterAction(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                >
                  <option value="ALL">All Actions</option>
                  <option value="ADD">ADD (Created)</option>
                  <option value="UPDATE">UPDATE (Modified)</option>
                  <option value="DELETE">DELETE (Removed)</option>
                  <option value="PRINT">PRINT (Exported)</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mb-1">
                  Audit Status
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                >
                  <option value="ALL">All Status</option>
                  <option value="Unread">Unread / Pending</option>
                  <option value="Read">Read / Reviewed</option>
                </select>
              </div>

              {/* Apply / Reset */}
              <div className="flex items-end gap-2">
                <button
                  onClick={() => toast.success('Filtered ' + filteredActivities.length + ' activities')}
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

        {/* ========================================================================= */}
        {/* SUB-BAR (Finexy Clean White Card)                                         */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
          {/* Left Count & Per Page */}
          <div className="flex items-center gap-3">
            <span className="font-bold text-neutral-900 dark:text-white">
              1-{Math.min(perPage, filteredActivities.length)} OF {filteredActivities.length} RECORDS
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
              </select>
            </div>
          </div>

          {/* Quick Search */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <input
                type="text"
                placeholder="Quick search... (/)"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                className="bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700 rounded-full pl-3 pr-8 py-1 text-xs text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-900 w-48 sm:w-64"
              />
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            {/* Pagination buttons */}
            <div className="flex items-center gap-1">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(1)}
                className="px-2.5 py-1 rounded-full bg-neutral-950 text-white font-bold text-xs"
              >
                1
              </button>
              <button
                onClick={() => toast.show('Page 2 loaded', 'info')}
                className="px-2.5 py-1 rounded-full border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-neutral-100 text-xs"
              >
                2
              </button>
              <button
                onClick={() => toast.show('Page 3 loaded', 'info')}
                className="px-2.5 py-1 rounded-full border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-neutral-100 text-xs"
              >
                3
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* ACTIVITIES DATA TABLE (Finexy Pure White Rounded-3xl Card)                */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-[#18181b] border border-black/[0.04] dark:border-white/[0.06] rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.04)] overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50/60 dark:bg-zinc-800/30 text-neutral-500 dark:text-neutral-400 border-b border-neutral-100 dark:border-zinc-800 font-semibold">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4 min-w-[200px]">USER</th>
                <th className="py-3 px-4 min-w-[340px]">DESCRIPTION</th>
                <th className="py-3 px-4 min-w-[120px]">STATUS</th>
                <th className="py-3 px-4 text-center min-w-[100px]">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/60">
              {filteredActivities.slice(0, perPage).map((act, idx) => (
                <tr
                  key={act.id}
                  className="hover:bg-neutral-50/80 dark:hover:bg-zinc-800/40 transition-colors group"
                >
                  {/* Index */}
                  <td className="py-3 px-4 text-center text-neutral-400 font-mono">
                    {idx + 1}
                  </td>

                  {/* User & Action Time */}
                  <td className="py-3 px-4">
                    <div className="font-bold text-neutral-900 dark:text-white">
                      {act.user}
                    </div>
                    <div className="text-[11px] text-neutral-400 font-mono mt-0.5">
                      <span className="font-bold text-neutral-700 dark:text-neutral-300">
                        {act.actionType}
                      </span>{' '}
                      {act.timestamp}
                    </div>
                  </td>

                  {/* Description */}
                  <td className="py-3 px-4 font-medium text-neutral-800 dark:text-neutral-200">
                    {act.description}
                  </td>

                  {/* Status Badge with Colored Dot */}
                  <td className="py-3 px-4">
                    {act.status === 'Unread' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        <span>Unread</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>Read</span>
                      </span>
                    )}
                  </td>

                  {/* Action Button: Finexy Styled VIEW Button */}
                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={() => handleOpenView(idx)}
                      className="px-4 py-1.5 bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold rounded-xl shadow-2xs transition-all"
                    >
                      VIEW
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ACTIVITY DETAIL MODAL (Matching Legacy Screenshot Layout) */}
      {/* ========================================================================= */}
      {isViewModalOpen && activeActivity && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#1a1a1d] border border-[#e4ded5] dark:border-[#2a2a2d] rounded-lg shadow-2xl max-w-2xl w-full overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3 bg-[#f5efe6] dark:bg-[#202024] border-b border-[#e4ded5] dark:border-[#2a2a2d] flex items-center justify-between">
              <div className="font-bold text-xs uppercase tracking-wider text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#7c5295]" />
                <span className="truncate max-w-md">{activeActivity.details.title}</span>
              </div>
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="w-7 h-7 rounded-full hover:bg-neutral-200 dark:hover:bg-[#2d2d32] flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Table Body (Legacy Koter 2-Column Property Table) */}
            <div className="p-5 text-xs">
              <table className="w-full border-collapse border border-[#e4ded5] dark:border-[#2a2a2d]">
                <tbody className="divide-y divide-[#e4ded5] dark:divide-[#2a2a2d]">
                  <tr className="bg-[#fcfbf9] dark:bg-[#202024]">
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 w-1/3 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      DATE
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                      {activeActivity.details.date}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      MEMBER TYPE
                    </td>
                    <td className="py-2 px-3 font-semibold text-neutral-800 dark:text-neutral-200">
                      {activeActivity.details.memberType}
                    </td>
                  </tr>

                  <tr className="bg-[#fcfbf9] dark:bg-[#202024]">
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      MEMBER
                    </td>
                    <td className="py-2 px-3 font-bold text-neutral-900 dark:text-neutral-100">
                      {activeActivity.details.member}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      LEDGER
                    </td>
                    <td className="py-2 px-3 font-medium text-neutral-800 dark:text-neutral-200">
                      {activeActivity.details.ledger}
                    </td>
                  </tr>

                  <tr className="bg-[#fcfbf9] dark:bg-[#202024]">
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      BY CASH
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      ₹{activeActivity.details.byCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      BY BANK
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-neutral-800 dark:text-neutral-200">
                      ₹{activeActivity.details.byBank.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>

                  <tr className="bg-[#fcfbf9] dark:bg-[#202024]">
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      BANK NAME
                    </td>
                    <td className="py-2 px-3 text-neutral-700 dark:text-neutral-300">
                      {activeActivity.details.bankName}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      REMARKS
                    </td>
                    <td className="py-2 px-3 text-neutral-800 dark:text-neutral-200 font-medium">
                      {activeActivity.details.remarks}
                    </td>
                  </tr>

                  <tr className="bg-[#fcfbf9] dark:bg-[#202024]">
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      STATUS / VERIFICATION
                    </td>
                    <td className="py-2 px-3 text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{activeActivity.details.verificationStatus || 'Verified and Committed'}</span>
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2 px-3 font-bold text-neutral-600 dark:text-neutral-400 border-r border-[#e4ded5] dark:border-[#2a2a2d]">
                      TERMINAL / CLIENT
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-neutral-500">
                      {activeActivity.details.ipAddress} | {activeActivity.details.deviceAgent}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Modal Footer (Previous & Next Navigation) */}
            <div className="px-5 py-3 bg-[#f5efe6] dark:bg-[#202024] border-t border-[#e4ded5] dark:border-[#2a2a2d] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  disabled={selectedActivityIndex === 0}
                  onClick={handlePrevActivity}
                  className="px-3 py-1.5 rounded bg-white dark:bg-[#252529] border border-[#d3cbbe] dark:border-[#38383e] hover:bg-neutral-100 dark:hover:bg-[#2f2f35] text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  disabled={selectedActivityIndex === filteredActivities.length - 1}
                  onClick={handleNextActivity}
                  className="px-3 py-1.5 rounded bg-white dark:bg-[#252529] border border-[#d3cbbe] dark:border-[#38383e] hover:bg-neutral-100 dark:hover:bg-[#2f2f35] text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    activeActivity.status = 'Read';
                    toast.success('Marked activity as Read');
                    setIsViewModalOpen(false);
                  }}
                  className="px-3 py-1.5 bg-[#28a745] hover:bg-[#218838] text-white text-xs font-bold rounded shadow-xs"
                >
                  Mark as Read
                </button>
                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="px-3 py-1.5 bg-neutral-300 dark:bg-[#2d2d32] hover:bg-neutral-400 dark:hover:bg-[#38383f] text-neutral-800 dark:text-neutral-200 text-xs font-bold rounded"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
