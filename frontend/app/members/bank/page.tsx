'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Landmark,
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
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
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
export type BalanceType = 'Dr' | 'Cr';

export interface BankMaster {
  id: string;
  name: string; // e.g. 'Axis Bank', 'Canara Bank', 'Federal Bank', etc.
}

export interface BankAccountRecord {
  id: string;
  bankId: string;
  bankName: string;
  accountNumber: string;
  displayName: string;
  accountHolder: string;
  ifsc: string;
  branch: string;
  isDefault: boolean;
  obAmount: number;
  obType: BalanceType;
  createdAt: string;
}

// Initial 12 Bank Masters matching Screenshot 3
const INITIAL_BANK_MASTERS: BankMaster[] = [
  { id: 'bm-1', name: 'Axis Bank' },
  { id: 'bm-2', name: 'Canara Bank' },
  { id: 'bm-3', name: 'Federal Bank' },
  { id: 'bm-4', name: 'HDFC Bank' },
  { id: 'bm-5', name: 'ICICI Bank' },
  { id: 'bm-6', name: 'IndusInd Bank' },
  { id: 'bm-7', name: 'Karur Vysya Bank' },
  { id: 'bm-8', name: 'Kerala Gramin Bank' },
  { id: 'bm-9', name: 'Kotak Mahindra Bank' },
  { id: 'bm-10', name: 'State Bank of India' },
  { id: 'bm-11', name: 'South Indian Bank' },
  { id: 'bm-12', name: 'Punjab National Bank' },
];

// Initial realistic accounts matching Screenshot 1
const INITIAL_ACCOUNTS: BankAccountRecord[] = [
  {
    id: 'ba-01',
    bankId: 'bm-3',
    bankName: 'Federal Bank',
    accountNumber: '000',
    displayName: 'FEDERAL BANK SIDHIK',
    accountHolder: 'M/Ms. SIDHIK',
    ifsc: 'FDRL000',
    branch: 'PULIKKAL',
    isDefault: false,
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2026-05-22',
  },
  {
    id: 'ba-02',
    bankId: 'bm-4',
    bankName: 'HDFC Bank',
    accountNumber: '28118470000018',
    displayName: 'HDFC CIVIL',
    accountHolder: 'M/Ms. Beta Granites',
    ifsc: 'HDFC0000281',
    branch: 'CIVIL',
    isDefault: false,
    obAmount: 26154189.03,
    obType: 'Cr',
    createdAt: '2022-09-30',
  },
  {
    id: 'ba-03',
    bankId: 'bm-8',
    bankName: 'Kerala Gramin Bank',
    accountNumber: '4013310100117',
    displayName: 'KGB',
    accountHolder: 'M/Ms. Beta Granites',
    ifsc: 'KLGB0040133',
    branch: 'PKI',
    isDefault: true,
    obAmount: 1054168.9,
    obType: 'Dr',
    createdAt: '2022-09-30',
  },
  {
    id: 'ba-04',
    bankId: 'bm-4',
    bankName: 'HDFC Bank',
    accountNumber: '502000085017932',
    displayName: 'HDFC KDY',
    accountHolder: 'M/Ms. BETA GRANITE',
    ifsc: 'HDFC0004306',
    branch: 'KONDOTTY',
    isDefault: false,
    obAmount: 1508514.14,
    obType: 'Dr',
    createdAt: '2024-11-20',
  },
];

export default function BankAccountsPage() {
  const { toast } = useToast();

  // Top Tabs: 'List' | 'Add' | 'Configs' (Matching Screenshot 1, 2, 3)
  const [activeTab, setActiveTab] = useState<'List' | 'Add' | 'Configs'>('List');

  // Master Data State
  const [accounts, setAccounts] = useState<BankAccountRecord[]>(INITIAL_ACCOUNTS);
  const [bankMasters, setBankMasters] = useState<BankMaster[]>(INITIAL_BANK_MASTERS);

  // Search & Filter State (Screenshot 1)
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBank, setFilterBank] = useState<string>('ALL');

  // Pagination for List
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Pagination for Configs (Screenshot 3 has 1-10 OF 12 RECORDS, 10/page)
  const [configPageSize, setConfigPageSize] = useState<number>(10);
  const [configCurrentPage, setConfigCurrentPage] = useState<number>(1);
  const [configSearchQuery, setConfigSearchQuery] = useState('');

  // SHOW DETAILS MODAL STATE
  const [showDetailsAccount, setShowDetailsAccount] = useState<BankAccountRecord | null>(null);

  // ADD / EDIT ACCOUNT FORM STATE (Screenshot 2)
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [formBankId, setFormBankId] = useState('');
  const [formAccNumber, setFormAccNumber] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formIsDefault, setFormIsDefault] = useState(false);
  const [formObAmount, setFormObAmount] = useState('0');
  const [formObType, setFormObType] = useState<BalanceType>('Dr');
  const [formAccHolder, setFormAccHolder] = useState('M/Ms. Beta Granites');
  const [formIfsc, setFormIfsc] = useState('');
  const [formBranch, setFormBranch] = useState('');

  // EDIT ACCOUNT MODAL (When clicking Edit on List row)
  const [showEditAccountModal, setShowEditAccountModal] = useState(false);

  // ADD / EDIT BANK MASTER MODAL (Configs - Screenshot 4)
  const [showBankMasterModal, setShowBankMasterModal] = useState(false);
  const [editingBankMaster, setEditingBankMaster] = useState<BankMaster | null>(null);
  const [bankMasterNameInput, setBankMasterNameInput] = useState('');
  const [bankMasterAutoClose, setBankMasterAutoClose] = useState(true);

  // Set default bank selection
  useEffect(() => {
    if (!formBankId && bankMasters.length > 0) {
      setFormBankId(bankMasters[0].id);
    }
  }, [bankMasters, formBankId]);

  // Keyboard shortcut Alt+S for submit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (activeTab === 'Add' || showEditAccountModal) {
          handleSaveAccount();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeTab,
    showEditAccountModal,
    formBankId,
    formAccNumber,
    formDisplayName,
    formIsDefault,
    formObAmount,
    formObType,
    formAccHolder,
    formIfsc,
    formBranch,
    editingAccountId,
  ]);

  // Filtered Accounts
  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchBank = acc.bankName.toLowerCase().includes(q);
        const matchAcc = acc.accountNumber.toLowerCase().includes(q);
        const matchDisplay = acc.displayName.toLowerCase().includes(q);
        const matchHolder = acc.accountHolder.toLowerCase().includes(q);
        const matchIfsc = acc.ifsc.toLowerCase().includes(q);
        const matchBranch = acc.branch.toLowerCase().includes(q);
        if (
          !matchBank &&
          !matchAcc &&
          !matchDisplay &&
          !matchHolder &&
          !matchIfsc &&
          !matchBranch
        ) {
          return false;
        }
      }

      if (filterBank !== 'ALL' && acc.bankId !== filterBank) {
        return false;
      }

      return true;
    });
  }, [accounts, searchQuery, filterBank]);

  // Pagination for Accounts
  const totalRecords = filteredAccounts.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedAccounts = useMemo(() => {
    return filteredAccounts.slice(startIndex, startIndex + pageSize);
  }, [filteredAccounts, startIndex, pageSize]);

  // Filtered Bank Masters (Configs)
  const filteredBankMasters = useMemo(() => {
    if (!configSearchQuery.trim()) return bankMasters;
    const q = configSearchQuery.toLowerCase().trim();
    return bankMasters.filter((b) => b.name.toLowerCase().includes(q));
  }, [bankMasters, configSearchQuery]);

  // Pagination for Bank Masters (Configs)
  const totalConfigRecords = filteredBankMasters.length;
  const totalConfigPages = Math.max(1, Math.ceil(totalConfigRecords / configPageSize));
  const configStartIndex = (configCurrentPage - 1) * configPageSize;
  const paginatedBankMasters = useMemo(() => {
    return filteredBankMasters.slice(
      configStartIndex,
      configStartIndex + configPageSize
    );
  }, [filteredBankMasters, configStartIndex, configPageSize]);

  // Reset Filters in List
  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterBank('ALL');
    setCurrentPage(1);
    toast('Filters reset to default', 'info');
  };

  // Reset Add Form (Screenshot 2)
  const handleResetForm = () => {
    setFormBankId(bankMasters[0]?.id || '');
    setFormAccNumber('');
    setFormDisplayName('');
    setFormIsDefault(false);
    setFormObAmount('0');
    setFormObType('Dr');
    setFormAccHolder('M/Ms. Beta Granites');
    setFormIfsc('');
    setFormBranch('');
    setEditingAccountId(null);
    toast('Form fields reset', 'info');
  };

  // Save Account (Add Tab or Edit Modal)
  const handleSaveAccount = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!formAccNumber.trim()) {
      toast('Account number is required', 'error');
      return;
    }
    if (!formDisplayName.trim()) {
      toast('Display name is required', 'error');
      return;
    }

    const selectedBank = bankMasters.find((b) => b.id === formBankId);
    const bankName = selectedBank ? selectedBank.name : 'Bank';

    const newRecord: BankAccountRecord = {
      id: editingAccountId || `ba-${Date.now()}`,
      bankId: formBankId || bankMasters[0]?.id || 'bm-1',
      bankName,
      accountNumber: formAccNumber.trim(),
      displayName: formDisplayName.trim().toUpperCase(),
      accountHolder: formAccHolder.trim(),
      ifsc: formIfsc.trim().toUpperCase(),
      branch: formBranch.trim().toUpperCase(),
      isDefault: formIsDefault,
      obAmount: parseFloat(formObAmount) || 0,
      obType: formObType,
      createdAt: new Date().toISOString().split('T')[0],
    };

    if (formIsDefault) {
      // Unset previous default
      setAccounts((prev) =>
        prev.map((a) => (a.id === newRecord.id ? newRecord : { ...a, isDefault: false }))
      );
    } else {
      if (editingAccountId) {
        setAccounts((prev) => prev.map((a) => (a.id === editingAccountId ? newRecord : a)));
      } else {
        setAccounts((prev) => [newRecord, ...prev]);
      }
    }

    toast(
      `Bank account "${newRecord.displayName}" ${
        editingAccountId ? 'updated' : 'added'
      } successfully`,
      'success'
    );

    if (showEditAccountModal) {
      setShowEditAccountModal(false);
      setEditingAccountId(null);
    } else {
      // Switch to List tab to see newly created account
      setActiveTab('List');
      handleResetForm();
    }
  };

  // Open Edit Modal for an Account
  const handleOpenEditAccount = (acc: BankAccountRecord) => {
    setEditingAccountId(acc.id);
    setFormBankId(acc.bankId);
    setFormAccNumber(acc.accountNumber);
    setFormDisplayName(acc.displayName);
    setFormIsDefault(acc.isDefault);
    setFormObAmount(String(acc.obAmount));
    setFormObType(acc.obType);
    setFormAccHolder(acc.accountHolder);
    setFormIfsc(acc.ifsc);
    setFormBranch(acc.branch);
    setShowEditAccountModal(true);
  };

  // Delete Account
  const handleDeleteAccount = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete bank account "${name}"?`)) {
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      toast(`Bank account "${name}" deleted`, 'info');
    }
  };

  // Save Bank Master (Configs - Screenshot 4)
  const handleSaveBankMaster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankMasterNameInput.trim()) {
      toast('Bank name cannot be empty', 'error');
      return;
    }

    if (editingBankMaster) {
      setBankMasters((prev) =>
        prev.map((b) =>
          b.id === editingBankMaster.id ? { ...b, name: bankMasterNameInput.trim() } : b
        )
      );
      // Update any accounts with this bank
      setAccounts((prev) =>
        prev.map((a) =>
          a.bankId === editingBankMaster.id
            ? { ...a, bankName: bankMasterNameInput.trim() }
            : a
        )
      );
      toast(`Bank updated to "${bankMasterNameInput.trim()}"`, 'success');
    } else {
      const newBank: BankMaster = {
        id: `bm-${Date.now()}`,
        name: bankMasterNameInput.trim(),
      };
      setBankMasters((prev) => [...prev, newBank]);
      toast(`Bank "${bankMasterNameInput.trim()}" created`, 'success');
    }

    if (bankMasterAutoClose) {
      setShowBankMasterModal(false);
      setBankMasterNameInput('');
      setEditingBankMaster(null);
    } else {
      setBankMasterNameInput('');
    }
  };

  // Delete Bank Master
  const handleDeleteBankMaster = (id: string, name: string) => {
    if (bankMasters.length <= 1) {
      toast('At least one bank master is required', 'error');
      return;
    }
    if (confirm(`Delete bank "${name}"?`)) {
      setBankMasters((prev) => prev.filter((b) => b.id !== id));
      toast(`Bank "${name}" deleted`, 'info');
    }
  };

  // Export CSV (Screenshot 1)
  const handleExportCSV = () => {
    const headers = [
      '#',
      'Bank',
      'Acc/No',
      'Display Name',
      'Date',
      'Acc/Holder',
      'IFSC',
      'Branch',
      'OB',
    ];
    const rows = filteredAccounts.map((a, idx) => [
      idx + 1,
      `"${a.bankName}"`,
      `"${a.accountNumber}"`,
      `"${a.displayName}"`,
      `"${a.createdAt}"`,
      `"${a.accountHolder}"`,
      `"${a.ifsc}"`,
      `"${a.branch}"`,
      `"${a.obAmount > 0 ? `${a.obAmount} ${a.obType}` : '0'}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Bank_Accounts_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('CSV file exported successfully', 'success');
  };

  return (
    <div className="space-y-4 pb-12">
      {/* ========================================================= */}
      {/* 1. TOP BAR: TABS (List | Add | Configs) (Screenshots 1-3) */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
        {/* Left: Tab Switcher */}
        <div className="flex items-center gap-1">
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
            onClick={() => {
              handleResetForm();
              setActiveTab('Add');
            }}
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
            onClick={() => setActiveTab('Configs')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'Configs'
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Configs
          </button>
        </div>

        {/* Right: + Add Bank Account Button & Bank Accounts indicator */}
        <div className="flex items-center gap-2">
          {activeTab === 'List' && (
            <button
              type="button"
              onClick={() => {
                handleResetForm();
                setActiveTab('Add');
              }}
              className="h-9 px-5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ADD BANK ACCOUNT</span>
            </button>
          )}
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-black/[0.04] dark:border-white/[0.06] text-xs font-bold text-zinc-700 dark:text-zinc-300">
            <Landmark className="h-3.5 w-3.5 text-[#FF5A36]" />
            <span className="uppercase text-[10px] tracking-wider">BANK ACCOUNTS</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: LIST (ACCOUNTS TABLE & SEARCH - Screenshot 1)   */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-3">
          {/* SEARCH BANK ACCOUNTS COLLAPSIBLE CARD (Screenshot 1) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-xl shadow-sm">
            <div
              onClick={() => setIsFilterExpanded(!isFilterExpanded)}
              className="p-3 px-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors select-none"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <Search className="h-3.5 w-3.5 text-zinc-400" />
                <span>SEARCH BANK ACCOUNTS</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetFilters();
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

            {/* Expanded Search Inputs */}
            {isFilterExpanded && (
              <div className="p-4 pt-1 border-t border-black/[0.04] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Search Any Keyword
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="e.g. HDFC, 281184..., Sidhik..."
                    className="h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Filter by Bank
                  </label>
                  <select
                    value={filterBank}
                    onChange={(e) => {
                      setFilterBank(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                  >
                    <option value="ALL">All Banks</option>
                    {bankMasters.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </Card>

          {/* TABLE METADATA TOOLBAR (Screenshot 1) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 text-xs">
            {/* Left: Records Counter & Page Size */}
            <div className="flex items-center gap-3">
              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                {totalRecords === 0
                  ? 'NO RECORDS'
                  : `${startIndex + 1}-${Math.min(
                      startIndex + pageSize,
                      totalRecords
                    )} OF ${totalRecords} RECORDS`}
              </span>
              <div className="flex items-center gap-1.5 text-zinc-500 font-medium">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-7 px-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[11px] font-bold"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
            </div>

            {/* Right: Quick Search & Export */}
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
                  className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
              </div>

              {/* Export Buttons */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  title="Export CSV"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:white font-bold text-xs flex items-center gap-1"
                >
                  <Download className="h-3 w-3" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print Accounts"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:white font-bold text-xs flex items-center gap-1"
                >
                  <Printer className="h-3 w-3" />
                  <span>Print</span>
                </button>
              </div>

              {/* Pagination Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(1)}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="First Page"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="Previous Page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setCurrentPage(pg)}
                    className={`h-7 min-w-[28px] px-1.5 rounded-lg text-xs font-bold transition-all ${
                      currentPage === pg
                        ? 'bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] text-white shadow-sm shadow-[#FF5A36]/20 border-0'
                        : 'border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {pg}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="Next Page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="h-7 w-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 disabled:opacity-40 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                  title="Last Page"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* MAIN BANK ACCOUNTS DATA TABLE (Screenshot 1 Exact Columns) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3 w-10 text-center">#</th>
                    <th className="py-3 px-3.5">BANK</th>
                    <th className="py-3 px-3.5">ACC/NO:</th>
                    <th className="py-3 px-3.5">DISPLAY NAME</th>
                    <th className="py-3 px-3.5">DATE</th>
                    <th className="py-3 px-3.5">ACC/HOLDER</th>
                    <th className="py-3 px-3.5 font-mono">IFSC</th>
                    <th className="py-3 px-3.5">BRANCH</th>
                    <th className="py-3 px-3.5 text-right">OB</th>
                    <th className="py-3 px-3.5 text-center w-24">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12">
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-bold text-sm tracking-wide shadow-sm">
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            <span>NO RESULTS FOUND</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedAccounts.map((acc, index) => (
                      <tr
                        key={acc.id}
                        onClick={() => setShowDetailsAccount(acc)}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-3 px-3 text-center font-mono text-zinc-400 text-[11px]">
                          {startIndex + index + 1}
                        </td>

                        {/* Bank */}
                        <td className="py-3 px-3.5 font-semibold text-zinc-950 dark:text-white whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{acc.bankName}</span>
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500" />
                          </div>
                        </td>

                        {/* Acc No */}
                        <td className="py-3 px-3.5 font-mono font-bold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{acc.accountNumber}</span>
                            {acc.isDefault && (
                              <span
                                title="Default Bank Account"
                                className="text-emerald-500"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 inline" />
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Display Name */}
                        <td className="py-3 px-3.5 font-bold text-zinc-800 dark:text-zinc-200">
                          {acc.displayName}
                        </td>

                        {/* Date */}
                        <td className="py-3 px-3.5 font-mono text-zinc-500 text-[11px] whitespace-nowrap">
                          {new Date(acc.createdAt).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </td>

                        {/* Acc Holder */}
                        <td className="py-3 px-3.5 text-zinc-700 dark:text-zinc-300">
                          {acc.accountHolder}
                        </td>

                        {/* IFSC */}
                        <td className="py-3 px-3.5 font-mono font-medium text-zinc-600 dark:text-zinc-400 text-[11px]">
                          {acc.ifsc}
                        </td>

                        {/* Branch */}
                        <td className="py-3 px-3.5 font-medium text-zinc-700 dark:text-zinc-300">
                          {acc.branch}
                        </td>

                        {/* OB (Opening Balance) */}
                        <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                          {acc.obAmount > 0 ? (
                            <span className="text-zinc-950 dark:text-white">
                              {acc.obAmount.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                              })}{' '}
                              <span className="text-[10px] text-zinc-400">{acc.obType}</span>
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        {/* Actions (Screenshot 1: Cyan Edit, Red Delete) */}
                        <td
                          className="py-3 px-3.5 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setShowDetailsAccount(acc)}
                              className="p-1 rounded-full text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Show Details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditAccount(acc)}
                              className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 transition-colors"
                              title="Edit Account"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAccount(acc.id, acc.displayName)}
                              className="p-1 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                              title="Delete Account"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
      {/* 3. TAB 2: ADD BANK ACCOUNT (Screenshot 2 Exact Match)     */}
      {/* ========================================================= */}
      {activeTab === 'Add' && (
        <Card className="p-6 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-6">
          {/* Header */}
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-800 dark:text-zinc-200 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
            <Landmark className="h-4 w-4 text-zinc-500" />
            <span className="uppercase tracking-wider">ADD BANK ACCOUNT</span>
          </div>

          <form onSubmit={handleSaveAccount} className="space-y-5">
            {/* ROW 1: BANK *, ACC/NO *, DISPLAY NAME *, IS DEFAULT, OB (Screenshot 2) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              {/* BANK * */}
              <div className="sm:col-span-3">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  BANK <span className="text-rose-600 font-bold">*</span>
                </label>
                <select
                  value={formBankId}
                  onChange={(e) => setFormBankId(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                >
                  <option value="">Select</option>
                  {bankMasters.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* ACC/NO * */}
              <div className="sm:col-span-3">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  ACC/NO <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  value={formAccNumber}
                  onChange={(e) => setFormAccNumber(e.target.value)}
                  placeholder="e.g. 502000085017932"
                  required
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              {/* DISPLAY NAME * */}
              <div className="sm:col-span-3">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  DISPLAY NAME <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  value={formDisplayName}
                  onChange={(e) => setFormDisplayName(e.target.value.toUpperCase())}
                  placeholder="e.g. HDFC KDY"
                  required
                  className="h-9 text-xs font-bold"
                />
              </div>

              {/* IS DEFAULT */}
              <div className="sm:col-span-1 flex flex-col justify-center">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1 whitespace-nowrap">
                  IS DEFAULT
                </label>
                <label className="flex items-center gap-1.5 h-9 cursor-pointer text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={formIsDefault}
                    onChange={(e) => setFormIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
                  />
                  <span>Yes</span>
                </label>
              </div>

              {/* OB (Opening Balance) */}
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  OB
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={formObAmount}
                    onChange={(e) => setFormObAmount(e.target.value)}
                    placeholder="0.00"
                    step="any"
                    className="h-9 text-xs font-mono w-24"
                  />
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                      <input
                        type="radio"
                        name="accObType"
                        value="Dr"
                        checked={formObType === 'Dr'}
                        onChange={() => setFormObType('Dr')}
                        className="h-3.5 w-3.5 text-emerald-600"
                      />
                      <span>Dr</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                      <input
                        type="radio"
                        name="accObType"
                        value="Cr"
                        checked={formObType === 'Cr'}
                        onChange={() => setFormObType('Cr')}
                        className="h-3.5 w-3.5 text-emerald-600"
                      />
                      <span>Cr</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* ROW 2: ACC/HOLDER *, IFSC *, BRANCH * (Screenshot 2) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* ACC/HOLDER * */}
              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  ACC/HOLDER <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  value={formAccHolder}
                  onChange={(e) => setFormAccHolder(e.target.value)}
                  placeholder="e.g. M/Ms. Beta Granites"
                  required
                  className="h-9 text-xs"
                />
              </div>

              {/* IFSC * */}
              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  IFSC <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  value={formIfsc}
                  onChange={(e) => setFormIfsc(e.target.value.toUpperCase())}
                  placeholder="e.g. HDFC0004306"
                  required
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              {/* BRANCH * */}
              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  BRANCH <span className="text-rose-600 font-bold">*</span>
                </label>
                <Input
                  value={formBranch}
                  onChange={(e) => setFormBranch(e.target.value.toUpperCase())}
                  placeholder="e.g. KONDOTTY"
                  required
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* FORM FOOTER: RESET (Red), SAVE Alt+s (Orange/Primary) (Screenshot 2) */}
            <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
              <button
                type="button"
                onClick={handleResetForm}
                className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>RESET</span>
              </button>

              <button
                type="submit"
                className="h-9 px-6 rounded-lg bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-[#FF5A36]/20 border-0 transition-all active:scale-[0.98]"
              >
                <Check className="h-4 w-4" />
                <span>SAVE</span>
                <kbd className="text-[10px] uppercase font-mono px-1 py-0.2 rounded bg-black/20 text-white ml-0.5">
                  Alt+s
                </kbd>
              </button>
            </div>
          </form>
        </Card>
      )}

      {/* ========================================================= */}
      {/* 4. TAB 3: CONFIGS (BANKS MASTER - Screenshot 3)           */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-4">
          {/* Header & Add Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-zinc-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                BANKS
              </span>
              <button
                type="button"
                onClick={() => toast('Refreshed bank list', 'info')}
                className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                title="Refresh"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingBankMaster(null);
                setBankMasterNameInput('');
                setShowBankMasterModal(true);
              }}
              className="h-7 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
            >
              <Plus className="h-3 w-3" />
              <span>ADD</span>
            </button>
          </div>

          {/* Counts & Pagination controls (Screenshot 3: 1-10 OF 12 RECORDS, [1] [2]) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-bold text-zinc-700 dark:text-zinc-300 text-[11px]">
                {configStartIndex + 1}-
                {Math.min(configStartIndex + configPageSize, totalConfigRecords)} OF{' '}
                {totalConfigRecords} RECORDS
              </span>
              <select
                value={configPageSize}
                onChange={(e) => {
                  setConfigPageSize(Number(e.target.value));
                  setConfigCurrentPage(1);
                }}
                className="h-7 px-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[11px] font-bold"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>

            {/* Quicksearch input */}
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={configSearchQuery}
                  onChange={(e) => {
                    setConfigSearchQuery(e.target.value);
                    setConfigCurrentPage(1);
                  }}
                  placeholder="Quicksearch..."
                  className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-40 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
              </div>

              {/* Page Number Pills */}
              <div className="flex items-center gap-1">
                {Array.from({ length: totalConfigPages }, (_, i) => i + 1).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setConfigCurrentPage(pg)}
                    className={`h-7 w-7 rounded-lg text-xs font-bold transition-all ${
                      configCurrentPage === pg
                        ? 'bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] text-white shadow-sm shadow-[#FF5A36]/20 border-0'
                        : 'border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {pg}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table (Screenshot 3) */}
          <div className="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4 w-12 text-center">#</th>
                  <th className="py-2.5 px-4">NAME</th>
                  <th className="py-2.5 px-4 text-center w-28">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {paginatedBankMasters.map((b, index) => (
                  <tr
                    key={b.id}
                    className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors group"
                  >
                    <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                      {configStartIndex + index + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                      {b.name}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBankMaster(b);
                            setBankMasterNameInput(b.name);
                            setShowBankMasterModal(true);
                          }}
                          className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition-colors"
                          title="Edit Bank"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBankMaster(b.id, b.name)}
                          className="p-1 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete Bank"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL: SHOW BANK ACCOUNT DETAILS                       */}
      {/* ========================================================= */}
      {showDetailsAccount && (
        <Modal
          isOpen={!!showDetailsAccount}
          onClose={() => setShowDetailsAccount(null)}
          title={`Bank Account: ${showDetailsAccount.displayName}`}
        >
          <div className="space-y-4 pt-1">
            {/* Top Bank Badge */}
            <div className="flex flex-col items-center justify-center">
              <span className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] text-white font-bold text-xs shadow-sm tracking-wide">
                {showDetailsAccount.bankName}
              </span>
              <div className="text-[10px] text-zinc-400 font-mono mt-1 flex items-center gap-1">
                <span>Account:</span>
                <strong className="text-zinc-700 dark:text-zinc-300">
                  {showDetailsAccount.accountNumber}
                </strong>
                {showDetailsAccount.isDefault && (
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 font-bold ml-1">
                    DEFAULT
                  </span>
                )}
              </div>
            </div>

            {/* Side-by-Side Detail Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Left Column Box */}
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Holder</span>
                  <span className="font-bold text-zinc-900 dark:text-white text-[11px]">
                    {showDetailsAccount.accountHolder}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Display Name</span>
                  <span className="font-bold text-zinc-900 dark:text-white text-[11px]">
                    {showDetailsAccount.displayName}
                  </span>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">OB</span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900/50 font-mono font-bold text-[11px]">
                    {showDetailsAccount.obAmount > 0
                      ? `${showDetailsAccount.obAmount.toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                        })} ${showDetailsAccount.obType}`
                      : '0.00'}
                  </span>
                </div>
              </div>

              {/* Right Column Box */}
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">IFSC</span>
                  <span className="font-mono font-bold text-zinc-900 dark:text-white text-[11px]">
                    {showDetailsAccount.ifsc}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Branch</span>
                  <span className="font-bold text-zinc-900 dark:text-white text-[11px]">
                    {showDetailsAccount.branch}
                  </span>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Is Default</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      showDetailsAccount.isDefault
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-zinc-100 text-zinc-600'
                    }`}
                  >
                    {showDetailsAccount.isDefault ? 'Yes' : 'No'}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Since:{' '}
                <strong className="text-zinc-950 dark:text-white font-mono">
                  {new Date(showDetailsAccount.createdAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </strong>
              </span>

              <button
                type="button"
                onClick={() => setShowDetailsAccount(null)}
                className="h-8 px-5 rounded-md text-xs font-semibold bg-slate-700 hover:bg-slate-800 text-white transition-colors shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 6. MODAL: EDIT BANK ACCOUNT (Triggered from List Table)   */}
      {/* ========================================================= */}
      {showEditAccountModal && (
        <Modal
          isOpen={showEditAccountModal}
          onClose={() => setShowEditAccountModal(false)}
          title={`Edit Account: ${formDisplayName}`}
        >
          <form onSubmit={handleSaveAccount} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Bank *
                </label>
                <select
                  value={formBankId}
                  onChange={(e) => setFormBankId(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                >
                  {bankMasters.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Acc/No *
                </label>
                <Input
                  value={formAccNumber}
                  onChange={(e) => setFormAccNumber(e.target.value)}
                  required
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Display Name *
                </label>
                <Input
                  value={formDisplayName}
                  onChange={(e) => setFormDisplayName(e.target.value.toUpperCase())}
                  required
                  className="h-9 text-xs font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Acc/Holder *
                </label>
                <Input
                  value={formAccHolder}
                  onChange={(e) => setFormAccHolder(e.target.value)}
                  required
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  IFSC *
                </label>
                <Input
                  value={formIfsc}
                  onChange={(e) => setFormIfsc(e.target.value.toUpperCase())}
                  required
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Branch *
                </label>
                <Input
                  value={formBranch}
                  onChange={(e) => setFormBranch(e.target.value.toUpperCase())}
                  required
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Opening Balance
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={formObAmount}
                    onChange={(e) => setFormObAmount(e.target.value)}
                    step="any"
                    className="h-9 text-xs font-mono w-28"
                  />
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                      <input
                        type="radio"
                        name="modalAccObType"
                        value="Dr"
                        checked={formObType === 'Dr'}
                        onChange={() => setFormObType('Dr')}
                        className="h-3.5 w-3.5 text-emerald-600"
                      />
                      <span>Dr</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                      <input
                        type="radio"
                        name="modalAccObType"
                        value="Cr"
                        checked={formObType === 'Cr'}
                        onChange={() => setFormObType('Cr')}
                        className="h-3.5 w-3.5 text-emerald-600"
                      />
                      <span>Cr</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center pt-5">
                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={formIsDefault}
                    onChange={(e) => setFormIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
                  />
                  <span>Is Default Account</span>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowEditAccountModal(false)}
                className="h-8 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-8 px-4 text-xs font-bold bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 7. MODAL: ADD / EDIT BANK MASTER (Screenshot 4 Match)      */}
      {/* ========================================================= */}
      <Modal
        isOpen={showBankMasterModal}
        onClose={() => setShowBankMasterModal(false)}
        title={editingBankMaster ? 'EDIT BANK' : 'ADD BANK'}
      >
        <form onSubmit={handleSaveBankMaster} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              NAME: <span className="text-rose-600 font-bold">*</span>
            </label>
            <Input
              value={bankMasterNameInput}
              onChange={(e) => setBankMasterNameInput(e.target.value)}
              placeholder="e.g. HDFC Bank, Federal Bank"
              required
              autoFocus
              className="h-9 text-xs"
            />
          </div>

          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={bankMasterAutoClose}
                onChange={(e) => setBankMasterAutoClose(e.target.checked)}
                className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
              />
              <span>Auto Close</span>
            </label>

            <button
              type="submit"
              className="h-9 px-5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white font-bold text-xs shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] inline-flex items-center justify-center leading-none"
            >
              SAVE
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
