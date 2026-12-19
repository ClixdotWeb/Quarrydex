'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Cog,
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
  AlertTriangle,
  Layers,
  ChevronDown,
  ChevronUp,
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
export type OwnershipType = 'Our' | 'Other';
export type BalanceType = 'Dr' | 'Cr';

export interface MachineryCategory {
  id: string;
  name: string; // e.g. 'Hitachi', 'Jcb'
}

export interface MachineryRentType {
  id: string;
  name: string; // e.g. 'Bucket', 'Breaker', 'Trip'
}

export interface MachineryRecord {
  id: string;
  nameNumber: string; // Name/Number *
  ownership: OwnershipType; // Our | Other
  driverName?: string;
  loaderName?: string;
  categoryId: string;
  categoryName: string;
  ledger: string; // 'Machine Rent'
  rentTypeId: string;
  rentTypeName: string; // 'Bucket' | 'Breaker'
  bataPercentage: number;
  obAmount: number;
  obType: BalanceType;
  createdAt: string;
}

// Initial Machinery Categories matching Screenshot 3
const INITIAL_CATEGORIES: MachineryCategory[] = [
  { id: 'mcat-1', name: 'Hitachi' },
  { id: 'mcat-2', name: 'Jcb' },
  { id: 'mcat-3', name: 'Komatsu' },
];

// Initial Rent Types matching Screenshot 2 & 3
const INITIAL_RENT_TYPES: MachineryRentType[] = [
  { id: 'mrent-1', name: 'Bucket' },
  { id: 'mrent-2', name: 'Breaker' },
  { id: 'mrent-3', name: 'Trip' },
  { id: 'mrent-4', name: 'Hourly' },
];

// Initial Staff Drivers & Loaders
const INITIAL_DRIVERS = [
  'Biju Varghese',
  'Rahim Khan',
  'Sujith K.P.',
  'Manoj Kumar',
  'Alas Driver',
  'Aji Tipper',
];

const INITIAL_LOADERS = [
  'Ajith Loader',
  'Akshay Loading',
  'Apachin Kp',
  'Apachin Helper',
  'Pradeep Loader',
];

// Realistic Machinery records
const INITIAL_MACHINERIES: MachineryRecord[] = [
  {
    id: 'mach-01',
    nameNumber: 'HITACHI 210 LC',
    ownership: 'Our',
    driverName: 'Biju Varghese',
    loaderName: 'Ajith Loader',
    categoryId: 'mcat-1',
    categoryName: 'Hitachi',
    ledger: 'Machine Rent',
    rentTypeId: 'mrent-1',
    rentTypeName: 'Bucket',
    bataPercentage: 10,
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2022-09-30',
  },
  {
    id: 'mach-02',
    nameNumber: 'JCB 3DX SUPER',
    ownership: 'Our',
    driverName: 'Rahim Khan',
    loaderName: 'Akshay Loading',
    categoryId: 'mcat-2',
    categoryName: 'Jcb',
    ledger: 'Machine Rent',
    rentTypeId: 'mrent-2',
    rentTypeName: 'Breaker',
    bataPercentage: 12,
    obAmount: 1500.0,
    obType: 'Dr',
    createdAt: '2022-10-15',
  },
  {
    id: 'mach-03',
    nameNumber: 'KOMATSU PC200-8',
    ownership: 'Other',
    driverName: 'Sujith K.P.',
    loaderName: 'Apachin Kp',
    categoryId: 'mcat-3',
    categoryName: 'Komatsu',
    ledger: 'Machine Rent',
    rentTypeId: 'mrent-1',
    rentTypeName: 'Bucket',
    bataPercentage: 8,
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2022-11-20',
  },
  {
    id: 'mach-04',
    nameNumber: 'HITACHI EX 120',
    ownership: 'Other',
    driverName: 'Manoj Kumar',
    loaderName: 'Apachin Helper',
    categoryId: 'mcat-1',
    categoryName: 'Hitachi',
    ledger: 'Machine Rent',
    rentTypeId: 'mrent-1',
    rentTypeName: 'Bucket',
    bataPercentage: 10,
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2023-01-05',
  },
];

export default function MachineriesPage() {
  const { toast } = useToast();

  // Top Tabs: 'List' | 'Configs'
  const [activeTab, setActiveTab] = useState<'List' | 'Configs'>('List');

  // Sub-Tab for Configs: 'Categories' | 'RentTypes'
  const [configsSubTab, setConfigsSubTab] = useState<'Categories' | 'RentTypes'>('Categories');

  // Master Data State
  const [machineries, setMachineries] = useState<MachineryRecord[]>(INITIAL_MACHINERIES);
  const [categories, setCategories] = useState<MachineryCategory[]>(INITIAL_CATEGORIES);
  const [rentTypes, setRentTypes] = useState<MachineryRentType[]>(INITIAL_RENT_TYPES);
  const [driverOptions] = useState<string[]>(INITIAL_DRIVERS);
  const [loaderOptions] = useState<string[]>(INITIAL_LOADERS);

  // Search & Filter State
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterOwnership, setFilterOwnership] = useState<string>('ALL');
  const [filterRentType, setFilterRentType] = useState<string>('ALL');

  // Pagination State
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // SHOW DETAILS MODAL STATE
  const [showDetailsMachinery, setShowDetailsMachinery] = useState<MachineryRecord | null>(null);

  // ADD / EDIT MACHINERY MODAL STATE (Matching Screenshot 2)
  const [showMachineryModal, setShowMachineryModal] = useState(false);
  const [editingMachineryId, setEditingMachineryId] = useState<string | null>(null);
  const [formNameNumber, setFormNameNumber] = useState('');
  const [formOwnership, setFormOwnership] = useState<OwnershipType>('Our');
  const [formDriver, setFormDriver] = useState('');
  const [formLoader, setFormLoader] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formLedger, setFormLedger] = useState('Machine Rent');
  const [formRentType, setFormRentType] = useState('');
  const [formBata, setFormBata] = useState('10');
  const [formObAmount, setFormObAmount] = useState('0');
  const [formObType, setFormObType] = useState<BalanceType>('Dr');
  const [formAutoClose, setFormAutoClose] = useState(true);

  // ADD / EDIT CATEGORY MODAL STATE (Configs - Screenshot 3)
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MachineryCategory | null>(null);
  const [catNameInput, setCatNameInput] = useState('');

  // ADD / EDIT RENT TYPE MODAL STATE (Configs)
  const [showRentTypeModal, setShowRentTypeModal] = useState(false);
  const [editingRentType, setEditingRentType] = useState<MachineryRentType | null>(null);
  const [rentNameInput, setRentNameInput] = useState('');

  // Keyboard shortcut Alt+S for submit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (showMachineryModal) {
          handleSaveMachinery();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showMachineryModal,
    formNameNumber,
    formOwnership,
    formDriver,
    formLoader,
    formCategory,
    formLedger,
    formRentType,
    formBata,
    formObAmount,
    formObType,
    formAutoClose,
    editingMachineryId,
  ]);

  // Set default category and rent type when categories change
  useEffect(() => {
    if (!formCategory && categories.length > 0) {
      setFormCategory(categories[0].id);
    }
    if (!formRentType && rentTypes.length > 0) {
      setFormRentType(rentTypes[0].id);
    }
  }, [categories, rentTypes, formCategory, formRentType]);

  // Filtered Machineries List
  const filteredMachineries = useMemo(() => {
    return machineries.filter((m) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchNumber = m.nameNumber.toLowerCase().includes(q);
        const matchCategory = m.categoryName.toLowerCase().includes(q);
        const matchDriver = (m.driverName || '').toLowerCase().includes(q);
        const matchLoader = (m.loaderName || '').toLowerCase().includes(q);
        const matchRentType = m.rentTypeName.toLowerCase().includes(q);
        if (!matchNumber && !matchCategory && !matchDriver && !matchLoader && !matchRentType) {
          return false;
        }
      }

      // Filter Category
      if (filterCategory !== 'ALL' && m.categoryId !== filterCategory) {
        return false;
      }

      // Filter Ownership
      if (filterOwnership !== 'ALL' && m.ownership !== filterOwnership) {
        return false;
      }

      // Filter Rent Type
      if (filterRentType !== 'ALL' && m.rentTypeId !== filterRentType) {
        return false;
      }

      return true;
    });
  }, [machineries, searchQuery, filterCategory, filterOwnership, filterRentType]);

  // Pagination calculation
  const totalRecords = filteredMachineries.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedMachineries = useMemo(() => {
    return filteredMachineries.slice(startIndex, startIndex + pageSize);
  }, [filteredMachineries, startIndex, pageSize]);

  // Reset Filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterCategory('ALL');
    setFilterOwnership('ALL');
    setFilterRentType('ALL');
    setCurrentPage(1);
    toast('Filters reset to default', 'info');
  };

  // Open Add Machinery Modal
  const handleOpenAddMachinery = () => {
    setEditingMachineryId(null);
    setFormNameNumber('');
    setFormOwnership('Our');
    setFormDriver('');
    setFormLoader('');
    setFormCategory(categories[0]?.id || '');
    setFormLedger('Machine Rent');
    setFormRentType(rentTypes[0]?.id || '');
    setFormBata('10');
    setFormObAmount('0');
    setFormObType('Dr');
    setShowMachineryModal(true);
  };

  // Open Edit Machinery Modal
  const handleOpenEditMachinery = (mach: MachineryRecord) => {
    setEditingMachineryId(mach.id);
    setFormNameNumber(mach.nameNumber);
    setFormOwnership(mach.ownership);
    setFormDriver(mach.driverName || '');
    setFormLoader(mach.loaderName || '');
    setFormCategory(mach.categoryId);
    setFormLedger(mach.ledger || 'Machine Rent');
    setFormRentType(mach.rentTypeId);
    setFormBata(String(mach.bataPercentage));
    setFormObAmount(String(mach.obAmount));
    setFormObType(mach.obType);
    setShowMachineryModal(true);
  };

  // Reset Form
  const handleResetForm = () => {
    setFormNameNumber('');
    setFormOwnership('Our');
    setFormDriver('');
    setFormLoader('');
    setFormCategory(categories[0]?.id || '');
    setFormLedger('Machine Rent');
    setFormRentType(rentTypes[0]?.id || '');
    setFormBata('10');
    setFormObAmount('0');
    setFormObType('Dr');
    toast('Form fields reset', 'info');
  };

  // Save Machinery
  const handleSaveMachinery = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!formNameNumber.trim()) {
      toast('Name/Number is required', 'error');
      return;
    }

    const catObj = categories.find((c) => c.id === formCategory);
    const categoryName = catObj ? catObj.name : 'General';

    const rentObj = rentTypes.find((r) => r.id === formRentType);
    const rentTypeName = rentObj ? rentObj.name : 'Bucket';

    const newRecord: MachineryRecord = {
      id: editingMachineryId || `mach-${Date.now()}`,
      nameNumber: formNameNumber.trim().toUpperCase(),
      ownership: formOwnership,
      driverName: formDriver || undefined,
      loaderName: formLoader || undefined,
      categoryId: formCategory || categories[0]?.id || 'mcat-1',
      categoryName,
      ledger: formLedger || 'Machine Rent',
      rentTypeId: formRentType || rentTypes[0]?.id || 'mrent-1',
      rentTypeName,
      bataPercentage: parseFloat(formBata) || 0,
      obAmount: parseFloat(formObAmount) || 0,
      obType: formObType,
      createdAt: new Date().toISOString().split('T')[0],
    };

    if (editingMachineryId) {
      setMachineries((prev) => prev.map((m) => (m.id === editingMachineryId ? newRecord : m)));
      toast(`Machinery "${newRecord.nameNumber}" updated successfully`, 'success');
    } else {
      setMachineries((prev) => [newRecord, ...prev]);
      toast(`Machinery "${newRecord.nameNumber}" added successfully`, 'success');
    }

    if (formAutoClose) {
      setShowMachineryModal(false);
    } else {
      // Clear for next entry
      setFormNameNumber('');
      setFormObAmount('0');
    }
  };

  // Delete Machinery
  const handleDeleteMachinery = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete "${name}"?`)) {
      setMachineries((prev) => prev.filter((m) => m.id !== id));
      toast(`Machinery "${name}" deleted`, 'info');
    }
  };

  // Save Category (Configs)
  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameInput.trim()) {
      toast('Category name cannot be empty', 'error');
      return;
    }

    if (editingCategory) {
      setCategories((prev) =>
        prev.map((c) => (c.id === editingCategory.id ? { ...c, name: catNameInput.trim() } : c))
      );
      // Update any machinery with this category
      setMachineries((prev) =>
        prev.map((m) =>
          m.categoryId === editingCategory.id ? { ...m, categoryName: catNameInput.trim() } : m
        )
      );
      toast(`Category updated to "${catNameInput.trim()}"`, 'success');
    } else {
      const newCat: MachineryCategory = {
        id: `mcat-${Date.now()}`,
        name: catNameInput.trim(),
      };
      setCategories((prev) => [...prev, newCat]);
      toast(`Category "${catNameInput.trim()}" created`, 'success');
    }

    setShowCategoryModal(false);
    setCatNameInput('');
    setEditingCategory(null);
  };

  // Delete Category
  const handleDeleteCategory = (id: string, name: string) => {
    if (categories.length <= 1) {
      toast('At least one machinery category is required', 'error');
      return;
    }
    if (confirm(`Delete machinery category "${name}"?`)) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      toast(`Category "${name}" deleted`, 'info');
    }
  };

  // Save Rent Type (Configs)
  const handleSaveRentType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rentNameInput.trim()) {
      toast('Rent type name cannot be empty', 'error');
      return;
    }

    if (editingRentType) {
      setRentTypes((prev) =>
        prev.map((r) => (r.id === editingRentType.id ? { ...r, name: rentNameInput.trim() } : r))
      );
      setMachineries((prev) =>
        prev.map((m) =>
          m.rentTypeId === editingRentType.id ? { ...m, rentTypeName: rentNameInput.trim() } : m
        )
      );
      toast(`Rent type updated to "${rentNameInput.trim()}"`, 'success');
    } else {
      const newRent: MachineryRentType = {
        id: `mrent-${Date.now()}`,
        name: rentNameInput.trim(),
      };
      setRentTypes((prev) => [...prev, newRent]);
      toast(`Rent type "${rentNameInput.trim()}" created`, 'success');
    }

    setShowRentTypeModal(false);
    setRentNameInput('');
    setEditingRentType(null);
  };

  // Delete Rent Type
  const handleDeleteRentType = (id: string, name: string) => {
    if (rentTypes.length <= 1) {
      toast('At least one rent type is required', 'error');
      return;
    }
    if (confirm(`Delete rent type "${name}"?`)) {
      setRentTypes((prev) => prev.filter((r) => r.id !== id));
      toast(`Rent type "${name}" deleted`, 'info');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['#', 'Name/Number', 'Ownership', 'Driver', 'Loader', 'Rent Type', 'OB', 'Category'];
    const rows = filteredMachineries.map((m, idx) => [
      idx + 1,
      `"${m.nameNumber}"`,
      `"${m.ownership}"`,
      `"${m.driverName || '—'}"`,
      `"${m.loaderName || '—'}"`,
      `"${m.rentTypeName}"`,
      `"${m.obAmount > 0 ? `${m.obAmount} ${m.obType}` : '0'}"`,
      `"${m.categoryName}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Machineries_List_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('CSV file exported successfully', 'success');
  };

  return (
    <div className="space-y-4 pb-12">
      {/* ========================================================= */}
      {/* 1. TOP BAR: TITLE, TABS & ADD BUTTON (Screenshot 1 Match) */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
        {/* Left: Tab Switcher (List | Configs) */}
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

        {/* Right: + ADD MACHINERY Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenAddMachinery}
            className="h-9 px-5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ADD MACHINERY</span>
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: LIST (MACHINERIES TABLE & SEARCH)               */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-3">
          {/* SEARCH MACHINERIES COLLAPSIBLE CARD (Screenshot 1) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-xl shadow-sm">
            <div
              onClick={() => setIsFilterExpanded(!isFilterExpanded)}
              className="p-3 px-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors select-none"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <Search className="h-3.5 w-3.5 text-zinc-400" />
                <span>SEARCH MACHINERIES</span>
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
              <div className="p-4 pt-1 border-t border-black/[0.04] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-4 gap-3">
                {/* Search Text */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Name / Number
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="e.g. HITACHI 210..."
                    className="h-9 text-xs"
                  />
                </div>

                {/* Category Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Machinery Category
                  </label>
                  <select
                    value={filterCategory}
                    onChange={(e) => {
                      setFilterCategory(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                  >
                    <option value="ALL">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Ownership Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Ownership
                  </label>
                  <select
                    value={filterOwnership}
                    onChange={(e) => {
                      setFilterOwnership(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                  >
                    <option value="ALL">All Ownership</option>
                    <option value="Our">Our Owned Machine</option>
                    <option value="Other">Other / Hired</option>
                  </select>
                </div>

                {/* Rent Type Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Rent Type
                  </label>
                  <select
                    value={filterRentType}
                    onChange={(e) => {
                      setFilterRentType(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                  >
                    <option value="ALL">All Rent Types</option>
                    {rentTypes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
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
                  : `${startIndex + 1}-${Math.min(startIndex + pageSize, totalRecords)} OF ${totalRecords} RECORDS`}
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
                  title="Print Machineries"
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

          {/* MAIN MACHINERIES DATA TABLE (Screenshot 1 Columns) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3.5 w-12 text-center">#</th>
                    <th className="py-3 px-3.5">NUMBER</th>
                    <th className="py-3 px-3.5">DRIVER</th>
                    <th className="py-3 px-3.5">LOADER</th>
                    <th className="py-3 px-3.5 text-center">RENT TYPE</th>
                    <th className="py-3 px-3.5 text-right">OB</th>
                    <th className="py-3 px-3.5 text-center">CATEGORY</th>
                    <th className="py-3 px-3.5 text-center w-28">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedMachineries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12">
                        {/* Screenshot 1 Alert Banner */}
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-bold text-sm tracking-wide shadow-sm">
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            <span>NO RESULTS FOUND</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedMachineries.map((mach, index) => (
                      <tr
                        key={mach.id}
                        onClick={() => setShowDetailsMachinery(mach)}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-3 px-3.5 text-center font-mono text-zinc-400 text-[11px]">
                          {startIndex + index + 1}
                        </td>

                        {/* Name/Number + Ownership */}
                        <td className="py-3 px-3.5">
                          <div className="font-bold font-mono text-zinc-950 dark:text-white flex items-center gap-2">
                            <span className="group-hover:underline">{mach.nameNumber}</span>
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9px] font-black tracking-wide ${
                                mach.ownership === 'Our'
                                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                  : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              {mach.ownership}
                            </span>
                          </div>
                          <div className="text-[10px] text-zinc-400 mt-0.5">
                            Ledger: {mach.ledger} • Bata: {mach.bataPercentage}%
                          </div>
                        </td>

                        {/* Driver */}
                        <td className="py-3 px-3.5 font-medium text-zinc-700 dark:text-zinc-300">
                          {mach.driverName ? (
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {mach.driverName}
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        {/* Loader */}
                        <td className="py-3 px-3.5 font-medium text-zinc-700 dark:text-zinc-300">
                          {mach.loaderName ? (
                            <span>{mach.loaderName}</span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        {/* Rent Type */}
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/40">
                            {mach.rentTypeName}
                          </span>
                        </td>

                        {/* Opening Balance (OB) */}
                        <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                          {mach.obAmount > 0 ? (
                            <span className="text-zinc-950 dark:text-white">
                              {mach.obAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}{' '}
                              <span className="text-[10px] text-zinc-400">{mach.obType}</span>
                            </span>
                          ) : (
                            <span className="text-zinc-400">0</span>
                          )}
                        </td>

                        {/* Category */}
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-black tracking-wide bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-black/[0.04] dark:border-white/[0.06]">
                            {mach.categoryName}
                          </span>
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3 px-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setShowDetailsMachinery(mach)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Show Details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditMachinery(mach)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Edit Machinery"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMachinery(mach.id, mach.nameNumber)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Delete Machinery"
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
      {/* 3. TAB 2: CONFIGS (CATEGORIES & RENT TYPES - Screenshot 3) */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left Sub-Nav (Categories | Rent Types) */}
          <Card className="md:col-span-3 p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm h-fit space-y-1">
            <button
              type="button"
              onClick={() => setConfigsSubTab('Categories')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between ${
                configsSubTab === 'Categories'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span>Categories</span>
              <span className="text-[10px] opacity-70">({categories.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setConfigsSubTab('RentTypes')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between ${
                configsSubTab === 'RentTypes'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span>Rent Types</span>
              <span className="text-[10px] opacity-70">({rentTypes.length})</span>
            </button>
          </Card>

          {/* Right Content Area */}
          <div className="md:col-span-9 space-y-3">
            {/* SUBVIEW 1: CATEGORIES (Screenshot 3) */}
            {configsSubTab === 'Categories' && (
              <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-3">
                {/* Header & Add Button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
                  <div className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      MACHINERY CATEGORY
                    </span>
                    <button
                      type="button"
                      onClick={() => toast('Refreshed categories', 'info')}
                      className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                      title="Refresh"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setCatNameInput('');
                      setShowCategoryModal(true);
                    }}
                    className="h-7 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
                  >
                    <Plus className="h-3 w-3" />
                    <span>ADD</span>
                  </button>
                </div>

                {/* Categories Count */}
                <div className="flex items-center justify-between text-[11px] text-zinc-500 font-medium px-1">
                  <span>
                    1-{categories.length} OF {categories.length} RECORDS
                  </span>
                  <span>10 / page</span>
                </div>

                {/* Table */}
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
                      {categories.map((cat, index) => (
                        <tr
                          key={cat.id}
                          className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors group"
                        >
                          <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                            {index + 1}
                          </td>
                          <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                            {cat.name}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCategory(cat);
                                  setCatNameInput(cat.name);
                                  setShowCategoryModal(true);
                                }}
                                className="p-1.5 rounded-lg text-cyan-600 hover:text-cyan-800 dark:hover:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition-colors"
                                title="Edit Category"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id, cat.name)}
                                className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title="Delete Category"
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

            {/* SUBVIEW 2: RENT TYPES */}
            {configsSubTab === 'RentTypes' && (
              <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
                  <div className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      RENT TYPES
                    </span>
                    <button
                      type="button"
                      onClick={() => toast('Refreshed rent types', 'info')}
                      className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                      title="Refresh"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingRentType(null);
                      setRentNameInput('');
                      setShowRentTypeModal(true);
                    }}
                    className="h-7 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
                  >
                    <Plus className="h-3 w-3" />
                    <span>ADD</span>
                  </button>
                </div>

                <div className="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                        <th className="py-2.5 px-4 w-12 text-center">#</th>
                        <th className="py-2.5 px-4">RENT TYPE NAME</th>
                        <th className="py-2.5 px-4 text-center w-28">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                      {rentTypes.map((item, index) => (
                        <tr
                          key={item.id}
                          className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors group"
                        >
                          <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                            {index + 1}
                          </td>
                          <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                            {item.name}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRentType(item);
                                  setRentNameInput(item.name);
                                  setShowRentTypeModal(true);
                                }}
                                className="p-1.5 rounded-lg text-cyan-600 hover:text-cyan-800 dark:hover:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition-colors"
                                title="Edit Rent Type"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRentType(item.id, item.name)}
                                className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title="Delete Rent Type"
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
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. MODAL: SHOW MACHINERY DETAILS                          */}
      {/* ========================================================= */}
      {showDetailsMachinery && (
        <Modal
          isOpen={!!showDetailsMachinery}
          onClose={() => setShowDetailsMachinery(null)}
          title={`Machinery: ${showDetailsMachinery.nameNumber}`}
        >
          <div className="space-y-4 pt-1">
            {/* Top Red/Crimson Category Badge */}
            <div className="flex flex-col items-center justify-center">
              <span className="px-3.5 py-1 rounded bg-rose-600 dark:bg-rose-700 text-white font-bold text-xs shadow-sm tracking-wide">
                {showDetailsMachinery.categoryName}
              </span>
              <div className="text-[10px] text-zinc-400 font-mono mt-1">
                Fleet: <strong className="text-zinc-700 dark:text-zinc-300">{showDetailsMachinery.ownership} Owned</strong>
              </div>
            </div>

            {/* Side-by-Side Detail Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Left Column Box */}
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Driver</span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-900/50 text-[11px] font-semibold">
                    {showDetailsMachinery.driverName || '—'}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Bata %</span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900/50 font-mono font-bold text-[11px]">
                    {showDetailsMachinery.bataPercentage}%
                  </span>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">OB</span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900/50 font-mono font-bold text-[11px]">
                    {showDetailsMachinery.obAmount > 0
                      ? `${showDetailsMachinery.obAmount.toFixed(1)} ${showDetailsMachinery.obType}`
                      : '0'}
                  </span>
                </div>
              </div>

              {/* Right Column Box */}
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Loader</span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-900/50 text-[11px] font-semibold">
                    {showDetailsMachinery.loaderName || '—'}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Ledger</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-900/50 text-[10px] font-bold">
                    {showDetailsMachinery.ledger}
                  </span>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Rent Type</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-900/50 text-[10px] font-bold">
                    {showDetailsMachinery.rentTypeName}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Since:{' '}
                <strong className="text-zinc-950 dark:text-white font-mono">
                  {new Date(showDetailsMachinery.createdAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </strong>
              </span>

              <button
                type="button"
                onClick={() => setShowDetailsMachinery(null)}
                className="h-8 px-5 rounded-md text-xs font-semibold bg-slate-700 hover:bg-slate-800 text-white transition-colors shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL: ADD / EDIT MACHINERY (Screenshot 2 Exact Match) */}
      {/* ========================================================= */}
      <Modal
        isOpen={showMachineryModal}
        onClose={() => setShowMachineryModal(false)}
        title={editingMachineryId ? `Edit Machinery: ${formNameNumber}` : 'ADD MACHINERY'}
      >
        <form onSubmit={handleSaveMachinery} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {/* Row 1: Name/Number * & Ownership * (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Name/Number <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={formNameNumber}
                onChange={(e) => setFormNameNumber(e.target.value.toUpperCase())}
                placeholder="e.g. HITACHI 210"
                required
                autoFocus
                className="h-9 text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ownership <span className="text-rose-600 font-bold">*</span>
              </label>
              <div className="flex items-center gap-4 h-9">
                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  <input
                    type="radio"
                    name="machOwnership"
                    value="Our"
                    checked={formOwnership === 'Our'}
                    onChange={() => setFormOwnership('Our')}
                    className="h-4 w-4 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Our</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  <input
                    type="radio"
                    name="machOwnership"
                    value="Other"
                    checked={formOwnership === 'Other'}
                    onChange={() => setFormOwnership('Other')}
                    className="h-4 w-4 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Other</span>
                </label>
              </div>
            </div>
          </div>

          {/* Row 2: Driver, Loader, Category * (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Driver */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Driver
                </label>
                <button
                  type="button"
                  onClick={() => toast('Refreshed driver list', 'info')}
                  className="text-amber-500 hover:text-amber-600"
                  title="Reload Drivers"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
              <select
                value={formDriver}
                onChange={(e) => setFormDriver(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
              >
                <option value="">Select Driver</option>
                {driverOptions.map((drv) => (
                  <option key={drv} value={drv}>
                    {drv}
                  </option>
                ))}
              </select>
            </div>

            {/* Loader */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Loader
                </label>
                <button
                  type="button"
                  onClick={() => toast('Refreshed loader list', 'info')}
                  className="text-amber-500 hover:text-amber-600"
                  title="Reload Loaders"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
              <select
                value={formLoader}
                onChange={(e) => setFormLoader(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
              >
                <option value="">Select Loader</option>
                {loaderOptions.map((ldr) => (
                  <option key={ldr} value={ldr}>
                    {ldr}
                  </option>
                ))}
              </select>
            </div>

            {/* Category * */}
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Category <span className="text-rose-600 font-bold">*</span>
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 3: Ledger *, Rent Type *, Bata Percentage (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Ledger * */}
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Ledger <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={formLedger}
                onChange={(e) => setFormLedger(e.target.value)}
                required
                placeholder="Machine Rent"
                className="h-9 text-xs"
              />
            </div>

            {/* Rent Type * */}
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Rent Type <span className="text-rose-600 font-bold">*</span>
              </label>
              <select
                value={formRentType}
                onChange={(e) => setFormRentType(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
              >
                {rentTypes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Bata Percentage */}
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Bata Percentage
              </label>
              <Input
                type="number"
                value={formBata}
                onChange={(e) => setFormBata(e.target.value)}
                placeholder="10"
                min={0}
                max={100}
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          {/* Row 4: OB (Opening Balance) + Dr / Cr (Screenshot 2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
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
                  className="h-9 text-xs font-mono w-32"
                />
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    <input
                      type="radio"
                      name="machObType"
                      value="Dr"
                      checked={formObType === 'Dr'}
                      onChange={() => setFormObType('Dr')}
                      className="h-4 w-4 text-emerald-600"
                    />
                    <span>Dr</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    <input
                      type="radio"
                      name="machObType"
                      value="Cr"
                      checked={formObType === 'Cr'}
                      onChange={() => setFormObType('Cr')}
                      className="h-4 w-4 text-emerald-600"
                    />
                    <span>Cr</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* MODAL FOOTER: RESET (Red), Auto Close (Checkbox), SAVE Alt+s (Blue) (Screenshot 2) */}
          <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
            {/* Left: Reset Button */}
            <button
              type="button"
              onClick={handleResetForm}
              className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>RESET</span>
            </button>

            {/* Center: Auto Close Checkbox */}
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={formAutoClose}
                onChange={(e) => setFormAutoClose(e.target.checked)}
                className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
              />
              <span>Auto Close</span>
            </label>

            {/* Right: Save Button */}
            <button
              type="submit"
              className="h-9 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98]"
            >
              <Check className="h-4 w-4" />
              <span>SAVE</span>
              <kbd className="text-[10px] uppercase font-mono px-1 py-0.2 rounded bg-blue-800/60 ml-0.5">
                Alt+s
              </kbd>
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 6. MODAL: ADD / EDIT CATEGORY (Configs)                   */}
      {/* ========================================================= */}
      <Modal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title={editingCategory ? 'Edit Category' : 'ADD MACHINERY CATEGORY'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              Category Name *
            </label>
            <Input
              value={catNameInput}
              onChange={(e) => setCatNameInput(e.target.value)}
              placeholder="e.g. Hitachi, Jcb, Komatsu"
              required
              autoFocus
              className="h-9 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCategoryModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
            >
              {editingCategory ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 7. MODAL: ADD / EDIT RENT TYPE (Configs)                  */}
      {/* ========================================================= */}
      <Modal
        isOpen={showRentTypeModal}
        onClose={() => setShowRentTypeModal(false)}
        title={editingRentType ? 'Edit Rent Type' : 'ADD RENT TYPE'}
      >
        <form onSubmit={handleSaveRentType} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              Rent Type Name *
            </label>
            <Input
              value={rentNameInput}
              onChange={(e) => setRentNameInput(e.target.value)}
              placeholder="e.g. Bucket, Breaker, Trip, Hourly"
              required
              autoFocus
              className="h-9 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowRentTypeModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
            >
              {editingRentType ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
