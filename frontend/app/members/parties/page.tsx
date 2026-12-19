'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  Users,
  Search,
  Plus,
  Filter,
  Download,
  Printer,
  Edit2,
  Trash2,
  Phone,
  RotateCcw,
  Check,
  X,
  Truck,
  FileSpreadsheet,
  AlertCircle,
  FileCheck2,
  Tag,
  Receipt,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency } from '@/lib/formatters';
import { useToast } from '@/components/ui/Toast';

// ==========================================
// Types
// ==========================================
export type BalanceType = 'Dr' | 'Cr';
export type PriceCategory = 'Retail' | 'Wholesale' | 'Contractor' | 'VIP';

export interface PartyCategory {
  id: string;
  name: string;
  onlyForParties: boolean;
}

export interface PartyRecord {
  id: string;
  name: string;
  careOf?: string;
  state: string;
  gstNumber?: string;
  isGstRegistered: boolean;
  mobile: string;
  categoryId: string;
  categoryName: string; // 'Customer' | 'Supplier' | 'Care of' | 'Third party'
  crLimit: number;
  drLimit: number;
  priceCategory: PriceCategory;
  ledger: string; // 'Sale' | 'Purchase'
  obAmount: number;
  obType: BalanceType;
  address?: string;
  assignedVehicles: string[];
  createdAt: string;
}

// Initial Default Categories matching Screenshot 2 & 5
const INITIAL_CATEGORIES: PartyCategory[] = [
  { id: 'pcat-1', name: 'Care of', onlyForParties: true },
  { id: 'pcat-2', name: 'Customer', onlyForParties: true },
  { id: 'pcat-3', name: 'Supplier', onlyForParties: true },
  { id: 'pcat-4', name: 'Third party', onlyForParties: true },
];

// Initial realistic party records matching Screenshot 1
const INITIAL_PARTIES: PartyRecord[] = [
  {
    id: 'pty-01',
    name: 'A J S',
    careOf: '',
    state: 'KERALA',
    gstNumber: '32AABCA1122C1Z4',
    isGstRegistered: true,
    mobile: '+91 98470 12345',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 200000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 63005.5,
    obType: 'Dr',
    address: 'Site #4, Peringavu Road, Thrissur',
    assignedVehicles: ['KL-08-AV-1002'],
    createdAt: '2023-01-10',
  },
  {
    id: 'pty-02',
    name: 'Anil',
    careOf: '',
    state: 'KERALA',
    gstNumber: '',
    isGstRegistered: false,
    mobile: '+91 97450 67890',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 50000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'Near Town Hall, Kozhikode',
    assignedVehicles: [],
    createdAt: '2023-03-15',
  },
  {
    id: 'pty-03',
    name: 'Abdullakoya Beta',
    careOf: '',
    state: 'KERALA',
    gstNumber: '',
    isGstRegistered: false,
    mobile: '+91 98460 23456',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 150000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'Highway Junction, Feroke',
    assignedVehicles: [],
    createdAt: '2023-05-20',
  },
  {
    id: 'pty-04',
    name: 'Aboobackar Beta',
    careOf: '',
    state: 'KERALA',
    gstNumber: '',
    isGstRegistered: false,
    mobile: '+91 94470 34567',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 100000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'Quarry Bypass Road, Malappuram',
    assignedVehicles: [],
    createdAt: '2023-06-12',
  },
  {
    id: 'pty-05',
    name: 'Ameen',
    careOf: '',
    state: 'KERALA',
    gstNumber: '',
    isGstRegistered: false,
    mobile: '+91 98950 45678',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 75000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'Market Yard, Manjeri',
    assignedVehicles: [],
    createdAt: '2023-07-01',
  },
  {
    id: 'pty-06',
    name: 'ASLAM BOULDER',
    careOf: '',
    state: 'KERALA',
    gstNumber: '32AAXPA9988D1Z2',
    isGstRegistered: true,
    mobile: '+91 98461 56789',
    categoryId: 'pcat-3',
    categoryName: 'Supplier',
    crLimit: 300000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Purchase',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'Mining Pit Section B, Industrial Zone',
    assignedVehicles: ['KL-10-AZ-4500'],
    createdAt: '2022-11-15',
  },
  {
    id: 'pty-07',
    name: 'Basheer',
    careOf: '',
    state: 'KERALA',
    gstNumber: '',
    isGstRegistered: false,
    mobile: '+91 97451 67890',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 50000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'Railway Feeder, Shoranur',
    assignedVehicles: [],
    createdAt: '2023-08-10',
  },
  {
    id: 'pty-08',
    name: 'Beeran Kutty',
    careOf: '',
    state: 'KERALA',
    gstNumber: '',
    isGstRegistered: false,
    mobile: '+91 98472 78901',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 80000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'West Hill Road, Calicut',
    assignedVehicles: [],
    createdAt: '2023-09-05',
  },
  {
    id: 'pty-09',
    name: 'Bichava',
    careOf: '',
    state: 'KERALA',
    gstNumber: '32AABCB4433E1Z5',
    isGstRegistered: true,
    mobile: '+91 94472 89012',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 250000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Sale',
    obAmount: 26559.5,
    obType: 'Dr',
    address: 'Civil Station Junction, Palakkad',
    assignedVehicles: ['KL-09-AK-8877'],
    createdAt: '2022-04-18',
  },
  {
    id: 'pty-10',
    name: 'BICHAN BOULDER',
    careOf: '',
    state: 'KERALA',
    gstNumber: '',
    isGstRegistered: false,
    mobile: '+91 98463 90123',
    categoryId: 'pcat-3',
    categoryName: 'Supplier',
    crLimit: 400000,
    drLimit: 0,
    priceCategory: 'Retail',
    ledger: 'Purchase',
    obAmount: 0.0,
    obType: 'Dr',
    address: 'Quarry Hill Road, Walayar',
    assignedVehicles: [],
    createdAt: '2022-09-22',
  },
  {
    id: 'pty-11',
    name: 'Western Ghats Mining LLP',
    careOf: 'Alavudheen',
    state: 'KERALA',
    gstNumber: '32AAAFW1122D1Z9',
    isGstRegistered: true,
    mobile: '+91 98460 77881',
    categoryId: 'pcat-3',
    categoryName: 'Supplier',
    crLimit: 500000,
    drLimit: 0,
    priceCategory: 'Wholesale',
    ledger: 'Purchase',
    obAmount: 85000.0,
    obType: 'Cr',
    address: 'Mining Pit 4, Western Ridge, Palakkad',
    assignedVehicles: ['KL-07-BB-3322'],
    createdAt: '2021-08-01',
  },
  {
    id: 'pty-12',
    name: 'NEW ROXINDOOR INFRA',
    careOf: '',
    state: 'KERALA',
    gstNumber: '32AACCN8877K1Z8',
    isGstRegistered: true,
    mobile: '+91 98471 22334',
    categoryId: 'pcat-2',
    categoryName: 'Customer',
    crLimit: 1000000,
    drLimit: 0,
    priceCategory: 'Contractor',
    ledger: 'Sale',
    obAmount: 142000.0,
    obType: 'Dr',
    address: 'NH 66 Bypass Project Zone, Kochi',
    assignedVehicles: ['KL-01-AA-1234', 'KL-07-AB-4567'],
    createdAt: '2022-02-14',
  },
];

export default function PartiesPage() {
  const toast = useToast();

  // Top Nav State ('List' | 'Configs')
  const [activeTab, setActiveTab] = useState<'List' | 'Configs'>('List');

  // Configs Sub-Nav State ('Categories' | 'GST Details')
  const [configSubTab, setConfigSubTab] = useState<'Categories' | 'GSTDetails'>('Categories');

  // Core Data State
  const [categories, setCategories] = useState<PartyCategory[]>(INITIAL_CATEGORIES);
  const [parties, setParties] = useState<PartyRecord[]>(INITIAL_PARTIES);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterPriceCat, setFilterPriceCat] = useState<string>('ALL');
  const [showSearchPanel, setShowSearchPanel] = useState(false);

  // Pagination state
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // ADD / EDIT PARTY MODAL STATE (Screenshot 3)
  const [showPartyModal, setShowPartyModal] = useState(false);
  const [editingPartyId, setEditingPartyId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formCareOf, setFormCareOf] = useState('');
  const [formState, setFormState] = useState('KERALA');
  const [formGstNumber, setFormGstNumber] = useState('');
  const [formIsGst, setFormIsGst] = useState(false);
  const [formMobile, setFormMobile] = useState('');
  const [formCategory, setFormCategory] = useState('pcat-2'); // Default 'Customer'
  const [formCrLimit, setFormCrLimit] = useState('');
  const [formDrLimit, setFormDrLimit] = useState('');
  const [formPriceCategory, setFormPriceCategory] = useState<PriceCategory>('Retail');
  const [formLedger, setFormLedger] = useState('Sale');
  const [formObAmount, setFormObAmount] = useState('0');
  const [formObType, setFormObType] = useState<BalanceType>('Dr');
  const [formAddress, setFormAddress] = useState('');
  const [formAutoClose, setFormAutoClose] = useState(true);

  // ADD / EDIT CATEGORY MODAL STATE (Screenshot 5)
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<PartyCategory | null>(null);
  const [catFormName, setCatFormName] = useState('');
  const [catOnlyParties, setCatOnlyParties] = useState(true);
  const [catAutoClose, setCatAutoClose] = useState(true);

  // MAP VEHICLES MODAL STATE
  const [mappingParty, setMappingParty] = useState<PartyRecord | null>(null);
  const [newVehicleInput, setNewVehicleInput] = useState('');

  // ==========================================
  // Keyboard Shortcut: Alt+S to submit forms
  // ==========================================
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (showPartyModal) {
          handleSaveParty(new Event('submit') as any);
        } else if (showCategoryModal) {
          handleSaveCategory(new Event('submit') as any);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showPartyModal,
    showCategoryModal,
    formName,
    formCategory,
    formMobile,
    formObAmount,
    catFormName,
  ]);

  // ==========================================
  // Computed & Filtered Records
  // ==========================================
  const filteredParties = useMemo(() => {
    return parties.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.mobile.includes(q) ||
        (p.careOf && p.careOf.toLowerCase().includes(q)) ||
        (p.gstNumber && p.gstNumber.toLowerCase().includes(q)) ||
        (p.address && p.address.toLowerCase().includes(q));

      const matchesCat = filterCategory === 'ALL' || p.categoryId === filterCategory;
      const matchesPrice = filterPriceCat === 'ALL' || p.priceCategory === filterPriceCat;

      return matchesSearch && matchesCat && matchesPrice;
    });
  }, [parties, searchQuery, filterCategory, filterPriceCat]);

  // Pagination slice
  const totalRecords = filteredParties.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedParties = filteredParties.slice(startIndex, startIndex + pageSize);

  // Summary Metrics
  const totalCustomers = parties.filter((p) => p.categoryName === 'Customer').length;
  const totalSuppliers = parties.filter((p) => p.categoryName === 'Supplier').length;
  const totalReceivables = parties
    .filter((p) => p.obType === 'Dr')
    .reduce((sum, p) => sum + p.obAmount, 0);

  // GST Registered Parties
  const gstParties = useMemo(() => {
    return parties.filter((p) => p.isGstRegistered && p.gstNumber?.trim());
  }, [parties]);

  // ==========================================
  // Handlers: Add / Edit Party
  // ==========================================
  const handleOpenAddParty = () => {
    setEditingPartyId(null);
    setFormName('');
    setFormCareOf('');
    setFormState('KERALA');
    setFormGstNumber('');
    setFormIsGst(false);
    setFormMobile('');
    setFormCategory('pcat-2'); // Customer
    setFormCrLimit('');
    setFormDrLimit('');
    setFormPriceCategory('Retail');
    setFormLedger('Sale');
    setFormObAmount('0');
    setFormObType('Dr');
    setFormAddress('');
    setFormAutoClose(true);
    setShowPartyModal(true);
  };

  const handleOpenEditParty = (p: PartyRecord) => {
    setEditingPartyId(p.id);
    setFormName(p.name);
    setFormCareOf(p.careOf || '');
    setFormState(p.state || 'KERALA');
    setFormGstNumber(p.gstNumber || '');
    setFormIsGst(p.isGstRegistered);
    setFormMobile(p.mobile || '');
    setFormCategory(p.categoryId);
    setFormCrLimit(p.crLimit ? String(p.crLimit) : '');
    setFormDrLimit(p.drLimit ? String(p.drLimit) : '');
    setFormPriceCategory(p.priceCategory);
    setFormLedger(p.ledger || 'Sale');
    setFormObAmount(String(p.obAmount));
    setFormObType(p.obType);
    setFormAddress(p.address || '');
    setFormAutoClose(true);
    setShowPartyModal(true);
  };

  const handleResetPartyForm = () => {
    setFormName('');
    setFormCareOf('');
    setFormState('KERALA');
    setFormGstNumber('');
    setFormIsGst(false);
    setFormMobile('');
    setFormCrLimit('');
    setFormDrLimit('');
    setFormObAmount('0');
    setFormAddress('');
  };

  const handleSaveParty = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formName.trim();
    if (!trimmedName) {
      toast.show('Please enter party name', 'error');
      return;
    }

    const catObj = categories.find((c) => c.id === formCategory);
    const categoryName = catObj ? catObj.name : 'Customer';

    if (editingPartyId) {
      // Update
      setParties((prev) =>
        prev.map((p) => {
          if (p.id === editingPartyId) {
            return {
              ...p,
              name: trimmedName,
              careOf: formCareOf.trim(),
              state: formState.trim() || 'KERALA',
              gstNumber: formGstNumber.trim(),
              isGstRegistered: formIsGst || !!formGstNumber.trim(),
              mobile: formMobile.trim(),
              categoryId: formCategory,
              categoryName,
              crLimit: parseFloat(formCrLimit) || 0,
              drLimit: parseFloat(formDrLimit) || 0,
              priceCategory: formPriceCategory,
              ledger: formLedger,
              obAmount: parseFloat(formObAmount) || 0,
              obType: formObType,
              address: formAddress.trim(),
            };
          }
          return p;
        })
      );
      toast.show(`Party "${trimmedName}" updated successfully!`, 'success');
    } else {
      // Create new
      const newParty: PartyRecord = {
        id: `pty-${Date.now()}`,
        name: trimmedName,
        careOf: formCareOf.trim(),
        state: formState.trim() || 'KERALA',
        gstNumber: formGstNumber.trim(),
        isGstRegistered: formIsGst || !!formGstNumber.trim(),
        mobile: formMobile.trim() || '+91 90000 00000',
        categoryId: formCategory,
        categoryName,
        crLimit: parseFloat(formCrLimit) || 0,
        drLimit: parseFloat(formDrLimit) || 0,
        priceCategory: formPriceCategory,
        ledger: formLedger,
        obAmount: parseFloat(formObAmount) || 0,
        obType: formObType,
        address: formAddress.trim(),
        assignedVehicles: [],
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setParties((prev) => [newParty, ...prev]);
      toast.show(`Party "${trimmedName}" added successfully!`, 'success');
    }

    if (formAutoClose) {
      setShowPartyModal(false);
    } else {
      handleResetPartyForm();
    }
  };

  const handleDeleteParty = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete party "${name}"?`)) {
      setParties((prev) => prev.filter((p) => p.id !== id));
      toast.show(`Party "${name}" removed.`, 'info');
    }
  };

  // ==========================================
  // Handlers: Add / Edit Category
  // ==========================================
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCatFormName('');
    setCatOnlyParties(true);
    setCatAutoClose(true);
    setShowCategoryModal(true);
  };

  const handleOpenEditCategory = (cat: PartyCategory) => {
    setEditingCategory(cat);
    setCatFormName(cat.name);
    setCatOnlyParties(cat.onlyForParties);
    setCatAutoClose(true);
    setShowCategoryModal(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catFormName.trim();
    if (!trimmed) {
      toast.show('Please enter category name', 'error');
      return;
    }

    if (editingCategory) {
      // Edit
      setCategories((prev) =>
        prev.map((c) =>
          c.id === editingCategory.id ? { ...c, name: trimmed, onlyForParties: catOnlyParties } : c
        )
      );
      // Sync names in parties
      setParties((prev) =>
        prev.map((p) => (p.categoryId === editingCategory.id ? { ...p, categoryName: trimmed } : p))
      );
      toast.show(`Category "${trimmed}" updated!`, 'success');
    } else {
      // Add
      const newCat: PartyCategory = {
        id: `pcat-${Date.now()}`,
        name: trimmed,
        onlyForParties: catOnlyParties,
      };
      setCategories((prev) => [...prev, newCat]);
      toast.show(`Category "${trimmed}" created!`, 'success');
    }

    if (catAutoClose) {
      setShowCategoryModal(false);
    } else {
      setCatFormName('');
    }
  };

  const handleDeleteCategory = (catId: string, catName: string) => {
    const assignedCount = parties.filter((p) => p.categoryId === catId).length;
    if (assignedCount > 0) {
      toast.show(`Cannot delete "${catName}": ${assignedCount} parties are assigned to it.`, 'error');
      return;
    }
    if (confirm(`Delete category "${catName}"?`)) {
      setCategories((prev) => prev.filter((c) => c.id !== catId));
      toast.show(`Category "${catName}" deleted.`, 'info');
    }
  };

  // ==========================================
  // Handlers: Vehicle Mapping (Components)
  // ==========================================
  const handleOpenMapVehicles = (party: PartyRecord) => {
    setMappingParty(party);
    setNewVehicleInput('');
  };

  const handleAddVehicleToParty = () => {
    if (!mappingParty || !newVehicleInput.trim()) return;
    const vNum = newVehicleInput.trim().toUpperCase();
    if (mappingParty.assignedVehicles.includes(vNum)) {
      toast.show('Vehicle already mapped to this party', 'error');
      return;
    }

    const updated = {
      ...mappingParty,
      assignedVehicles: [...mappingParty.assignedVehicles, vNum],
    };

    setParties((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setMappingParty(updated);
    setNewVehicleInput('');
    toast.show(`Vehicle ${vNum} linked to ${updated.name}`, 'success');
  };

  const handleRemoveVehicleFromParty = (vNum: string) => {
    if (!mappingParty) return;
    const updated = {
      ...mappingParty,
      assignedVehicles: mappingParty.assignedVehicles.filter((v) => v !== vNum),
    };
    setParties((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setMappingParty(updated);
    toast.show(`Vehicle ${vNum} unlinked`, 'info');
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['#', 'Name', 'Care Of', 'OB', 'Category', 'Price Category', 'GST No', 'Mobile', 'Vehicles'];
    const rows = filteredParties.map((p, idx) => [
      idx + 1,
      `"${p.name}"`,
      `"${p.careOf || ''}"`,
      `"${p.obAmount.toFixed(2)} ${p.obType}"`,
      `"${p.categoryName}"`,
      p.priceCategory,
      `"${p.gstNumber || ''}"`,
      `"${p.mobile}"`,
      `"${p.assignedVehicles.join('; ')}"`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `quarry_parties_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.show('Parties ledger exported as CSV', 'success');
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      {/* ========================================================= */}
      {/* 1. TOP HEADER & SUB-NAV BAR (List | Configs + ADD PARTY)  */}
      {/* ========================================================= */}
      <div className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        {/* Left: Main Tabs matching Screenshot 1 & 2 */}
        <div className="flex items-center gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-xl">
          {[
            { id: 'List', label: 'List', count: parties.length },
            { id: 'Configs', label: 'Configs', count: categories.length },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`relative px-4 py-2 rounded-lg text-xs font-bold transition-colors select-none flex items-center gap-2 ${
                  isActive
                    ? 'text-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="partyActiveTabPill"
                    className="absolute inset-0 rounded-lg bg-zinc-950 dark:bg-white shadow-sm"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      isActive
                        ? 'bg-[#FF5A36] text-white shadow-xs'
                        : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Persistent "+ ADD PARTY" Button matching Screenshot 1 */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Button
            onClick={handleOpenAddParty}
            className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full inline-flex items-center justify-center bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ADD PARTY</span>
          </Button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: LIST VIEW (Matching Screenshot 1)               */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-4">
          {/* Quick KPI Overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                TOTAL PARTIES
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {parties.length}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">All registered accounts</div>
            </Card>

            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                ACTIVE CUSTOMERS
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {totalCustomers}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">Aggregate buyers & contractors</div>
            </Card>

            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                SUPPLIERS & VENDORS
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {totalSuppliers}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">Mining pit & consumables</div>
            </Card>

            <Card className="p-4 bg-gradient-to-br from-[#FFF5F2] to-white dark:from-[#1e1715] dark:to-[#121316] border border-[#FF5A36]/25 rounded-2xl shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-widest text-[#FF5A36] uppercase block">
                  OPENING RECEIVABLES (DR)
                </span>
                <span className="h-2 w-2 rounded-full bg-[#FF5A36] animate-pulse" />
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-[#FF5A36] dark:text-[#FF7A59] mt-1">
                {formatCurrency(totalReceivables)}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 font-medium">Initial ledger debit balance</div>
            </Card>
          </div>

          {/* SEARCH PARTIES ACCORDION (Matching Screenshot 1) */}
          <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
            <div
              onClick={() => setShowSearchPanel(!showSearchPanel)}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                <span className="text-xs font-black tracking-wider text-zinc-900 dark:text-white uppercase">
                  SEARCH PARTIES
                </span>
                {(searchQuery || filterCategory !== 'ALL' || filterPriceCat !== 'ALL') && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF5A36] text-white shadow-xs">
                    Active Filter
                  </span>
                )}
              </div>
              <button
                type="button"
                className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-white font-semibold flex items-center gap-1"
              >
                {showSearchPanel ? 'Hide Search ▲' : 'Show Search ▼'}
              </button>
            </div>

            {/* Expandable Filter Controls */}
            {showSearchPanel && (
              <div className="mt-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Search query */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Party Name / Mobile / GSTIN
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Search name, phone, C/o..."
                    className="h-9 text-xs"
                  />
                </div>

                {/* Category Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Party Category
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

                {/* Price Category Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Price Category
                  </label>
                  <select
                    value={filterPriceCat}
                    onChange={(e) => {
                      setFilterPriceCat(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                  >
                    <option value="ALL">All Price Categories</option>
                    <option value="Retail">Retail</option>
                    <option value="Wholesale">Wholesale</option>
                    <option value="Contractor">Contractor</option>
                    <option value="VIP">VIP</option>
                  </select>
                </div>
              </div>
            )}
          </Card>

          {/* TABLE METADATA TOOLBAR (Matching Screenshot 1) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 text-xs">
            {/* Left: Records Counter & Page Size */}
            <div className="flex items-center gap-3">
              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                {totalRecords === 0
                  ? '0 RECORDS'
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
                  placeholder="Quick search..."
                  className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
              </div>

              {/* Export Buttons */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  title="Export CSV"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white font-bold text-xs flex items-center gap-1"
                >
                  <Download className="h-3 w-3" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print Parties"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white font-bold text-xs flex items-center gap-1"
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

          {/* MAIN PARTIES DATA TABLE (Screenshot 1 Columns) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3.5 w-12 text-center">#</th>
                    <th className="py-3 px-3.5">NAME</th>
                    <th className="py-3 px-3.5">CARE OF</th>
                    <th className="py-3 px-3.5 text-right">OB</th>
                    <th className="py-3 px-3.5 text-center">CATEGORY</th>
                    <th className="py-3 px-3.5 text-center">PRICE CATEGORY</th>
                    <th className="py-3 px-3.5 text-center">COMPONENTS</th>
                    <th className="py-3 px-3.5 text-center w-28">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedParties.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-zinc-400">
                        No parties found matching the current search criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedParties.map((party, index) => (
                      <tr
                        key={party.id}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-3 px-3.5 text-center font-mono text-zinc-400 text-[11px]">
                          {startIndex + index + 1}
                        </td>

                        {/* Name */}
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
                            <span>{party.name}</span>
                            {party.isGstRegistered && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200" title={`GSTIN: ${party.gstNumber}`}>
                                GST
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">{party.mobile}</div>
                        </td>

                        {/* Care Of */}
                        <td className="py-3 px-3.5 text-zinc-600 dark:text-zinc-400">
                          {party.careOf ? party.careOf : '—'}
                        </td>

                        {/* Opening Balance (OB) */}
                        <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                          {party.obAmount > 0 ? (
                            <span className="text-zinc-950 dark:text-white">
                              {party.obAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}{' '}
                              <span className="text-[10px] text-zinc-400">{party.obType}</span>
                            </span>
                          ) : (
                            <span className="text-zinc-400">0</span>
                          )}
                        </td>

                        {/* Category Badge */}
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-black tracking-wide bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-black/[0.04] dark:border-white/[0.06]">
                            {party.categoryName}
                          </span>
                        </td>

                        {/* Price Category */}
                        <td className="py-3 px-3.5 text-center text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {party.priceCategory}
                        </td>

                        {/* Components (Vehicles Badge) */}
                        <td className="py-3 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleOpenMapVehicles(party)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
                            title="Map Tipper/Truck Vehicles"
                          >
                            <Truck className="h-3 w-3" />
                            <span>{party.assignedVehicles.length} VEHICLES</span>
                          </button>
                        </td>

                        {/* Action Buttons (Edit, Delete, Map) */}
                        <td className="py-3 px-3.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditParty(party)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Edit Party Details"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteParty(party.id, party.name)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Delete Party"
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
      {/* 3. TAB 2: CONFIGS (CATEGORIES & GST DETAILS)              */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left Sub-Nav (Categories | GST Details) - Screenshot 2 & 4 */}
          <Card className="md:col-span-3 p-3 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm h-fit space-y-1">
            <button
              type="button"
              onClick={() => setConfigSubTab('Categories')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold text-left transition-colors flex items-center justify-between ${
                configSubTab === 'Categories'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span>Categories</span>
              <span className="text-[10px] opacity-70 font-mono">({categories.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setConfigSubTab('GSTDetails')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold text-left transition-colors flex items-center justify-between ${
                configSubTab === 'GSTDetails'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span>GST Details</span>
              <span className="text-[10px] opacity-70 font-mono">({gstParties.length})</span>
            </button>
          </Card>

          {/* Right Sub-Content */}
          <div className="md:col-span-9 space-y-4">
            {/* SUB-VIEW 1: PARTY CATEGORIES (Screenshot 2) */}
            {configSubTab === 'Categories' && (
              <Card className="p-5 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <div>
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                        PARTY CATEGORY
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                      Account categorization and customer/supplier ledger grouping
                    </p>
                  </div>

                  <Button
                    onClick={handleOpenAddCategory}
                    className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full inline-flex items-center justify-center bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>ADD CATEGORY</span>
                  </Button>
                </div>

                {/* Categories Table (Screenshot 2) */}
                <div className="overflow-x-auto rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                        <th className="py-3 px-4 w-14 text-center">#</th>
                        <th className="py-3 px-4">NAME</th>
                        <th className="py-3 px-4 text-center">ASSIGNED PARTIES</th>
                        <th className="py-3 px-4 text-center w-28">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                      {categories.map((cat, index) => {
                        const assignedPartiesCount = parties.filter((p) => p.categoryId === cat.id).length;
                        return (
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
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                                {assignedPartiesCount} Accounts
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditCategory(cat)}
                                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                  title="Edit Category Name"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCategory(cat.id, cat.name)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                  title="Delete Category"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* SUB-VIEW 2: GST DETAILS (Screenshot 4) */}
            {configSubTab === 'GSTDetails' && (
              <Card className="p-5 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <div>
                    <div className="flex items-center gap-2">
                      <FileCheck2 className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                        GST DETAILS
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                      Statutory Goods & Service Tax identification roster
                    </p>
                  </div>
                  <span className="text-xs font-bold text-zinc-500">
                    {gstParties.length} Registered Parties
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                        <th className="py-3 px-4 w-14 text-center">#</th>
                        <th className="py-3 px-4">PARTY</th>
                        <th className="py-3 px-4 font-mono">GST NO</th>
                        <th className="py-3 px-4">STATE</th>
                        <th className="py-3 px-4 text-center w-28">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                      {gstParties.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-zinc-400">
                            <div className="flex flex-col items-center justify-center">
                              <AlertCircle className="h-6 w-6 text-zinc-400 mb-1" />
                              <span className="font-bold">NO RESULTS FOUND</span>
                              <span className="text-[11px] text-zinc-400 mt-0.5">
                                No parties with registered GSTINs currently configured.
                              </span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        gstParties.map((p, idx) => (
                          <tr
                            key={p.id}
                            className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors"
                          >
                            <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                              {p.name}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                              {p.gstNumber}
                            </td>
                            <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">
                              {p.state}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleOpenEditParty(p)}
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                title="Edit GST Number"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. MODAL: ADD / EDIT PARTY (Screenshot 3)                 */}
      {/* ========================================================= */}
      <Modal
        isOpen={showPartyModal}
        onClose={() => setShowPartyModal(false)}
        title={editingPartyId ? `Edit Party: ${formName}` : 'ADD PARTY'}
      >
        <form onSubmit={handleSaveParty} className="space-y-4">
          {/* Row 1: Name, C/o, State */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Name *
              </label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. A J S"
                required
                autoFocus
                className="h-9 text-xs font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                C/o
              </label>
              <Input
                value={formCareOf}
                onChange={(e) => setFormCareOf(e.target.value)}
                placeholder="Select Party / Supervisor"
                className="h-9 text-xs"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                State
              </label>
              <Input
                value={formState}
                onChange={(e) => setFormState(e.target.value)}
                placeholder="KERALA"
                className="h-9 text-xs font-semibold"
              />
            </div>
          </div>

          {/* Row 2: GST Number (with Registered checkbox), Mobile No, Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                GST Number:
              </label>
              <div className="flex items-center gap-2">
                <Input
                  value={formGstNumber}
                  onChange={(e) => setFormGstNumber(e.target.value.toUpperCase())}
                  placeholder="32AAAAA0000A1Z5"
                  className="h-9 text-xs font-mono flex-1"
                />
                <label className="flex items-center gap-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 cursor-pointer flex-shrink-0" title="Registered Party">
                  <input
                    type="checkbox"
                    checked={formIsGst}
                    onChange={(e) => setFormIsGst(e.target.checked)}
                    className="accent-zinc-950 rounded"
                  />
                  <span>Reg</span>
                </label>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Mobile No:
              </label>
              <Input
                value={formMobile}
                onChange={(e) => setFormMobile(e.target.value)}
                placeholder="+91 98470 00000"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Category *
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 3: Cr Limit, Dr Limit, Price Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Cr Limit (₹)
              </label>
              <Input
                type="number"
                value={formCrLimit}
                onChange={(e) => setFormCrLimit(e.target.value)}
                placeholder="200000"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Dr Limit (₹)
              </label>
              <Input
                type="number"
                value={formDrLimit}
                onChange={(e) => setFormDrLimit(e.target.value)}
                placeholder="0"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Price Category *
              </label>
              <select
                value={formPriceCategory}
                onChange={(e) => setFormPriceCategory(e.target.value as PriceCategory)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950"
              >
                <option value="Retail">Retail</option>
                <option value="Wholesale">Wholesale</option>
                <option value="Contractor">Contractor</option>
                <option value="VIP">VIP</option>
              </select>
            </div>
          </div>

          {/* Row 4: Ledger & OB (Amount + Dr/Cr radio buttons) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Ledger *
              </label>
              <select
                value={formLedger}
                onChange={(e) => setFormLedger(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-semibold focus:outline-none"
              >
                <option value="Sale">Sale (Debtors)</option>
                <option value="Purchase">Purchase (Creditors)</option>
                <option value="General">General Ledger</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Opening Balance (OB)
              </label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  step="0.01"
                  value={formObAmount}
                  onChange={(e) => setFormObAmount(e.target.value)}
                  placeholder="0.00"
                  className="h-9 text-xs font-mono font-bold flex-1"
                />
                <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg gap-1">
                  <button
                    type="button"
                    onClick={() => setFormObType('Dr')}
                    className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                      formObType === 'Dr'
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'text-zinc-500'
                    }`}
                  >
                    Dr
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormObType('Cr')}
                    className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                      formObType === 'Cr'
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'text-zinc-500'
                    }`}
                  >
                    Cr
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Row 5: Address */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              Address
            </label>
            <textarea
              value={formAddress}
              onChange={(e) => setFormAddress(e.target.value)}
              placeholder="Enter site / delivery address..."
              rows={2}
              className="w-full p-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs focus:outline-none focus:ring-1 focus:ring-zinc-950"
            />
            <span className="text-[10px] text-zinc-400 mt-0.5 block">
              Press Shift+Enter for new row
            </span>
          </div>

          {/* Modal Footer Actions (Reset, Auto Close, Save Alt+s) */}
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetPartyForm}
              className="h-9 px-3.5 text-xs font-bold gap-1.5 text-zinc-600 rounded-full inline-flex items-center justify-center"
            >
              <RotateCcw className="h-3 w-3" />
              <span>RESET</span>
            </Button>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formAutoClose}
                  onChange={(e) => setFormAutoClose(e.target.checked)}
                  className="accent-zinc-950 rounded"
                />
                <span>Auto Close</span>
              </label>

              <Button
                type="submit"
                className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
              >
                SAVE <span className="opacity-75 text-[10px] ml-1">Alt+s</span>
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 5. MODAL: ADD / EDIT CATEGORY (Screenshot 5)              */}
      {/* ========================================================= */}
      <Modal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title={editingCategory ? 'Edit Category' : 'ADD CATEGORY'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              NAME: *
            </label>
            <Input
              value={catFormName}
              onChange={(e) => setCatFormName(e.target.value)}
              placeholder="e.g. Sub-Contractor"
              required
              autoFocus
              className="h-9 text-xs font-bold"
            />
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
              ONLY FOR
            </span>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={catOnlyParties}
                onChange={(e) => setCatOnlyParties(e.target.checked)}
                className="accent-zinc-950 rounded"
              />
              <span>Parties</span>
            </label>
          </div>

          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={catAutoClose}
                onChange={(e) => setCatAutoClose(e.target.checked)}
                className="accent-zinc-950 rounded"
              />
              <span>Auto Close</span>
            </label>

            <Button
              type="submit"
              className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
            >
              SAVE
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 6. MODAL: MAP VEHICLES (COMPONENTS)                       */}
      {/* ========================================================= */}
      {mappingParty && (
        <Modal
          isOpen={!!mappingParty}
          onClose={() => setMappingParty(null)}
          title={`Map Trucks / Vehicles for ${mappingParty.name}`}
        >
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Link dedicated customer or supplier transport tippers so they automatically pop up during weighbridge tare/gross operations.
            </p>

            <div className="flex items-center gap-2">
              <Input
                value={newVehicleInput}
                onChange={(e) => setNewVehicleInput(e.target.value.toUpperCase())}
                placeholder="e.g. KL-07-CD-9988"
                className="h-9 text-xs font-mono font-bold"
              />
              <Button
                type="button"
                onClick={handleAddVehicleToParty}
                className="h-9 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0"
              >
                + Link Vehicle
              </Button>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-2">
                Currently Linked Fleet ({mappingParty.assignedVehicles.length})
              </label>
              {mappingParty.assignedVehicles.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] text-center text-xs text-zinc-400">
                  No dedicated vehicles currently assigned. Vehicles will be recorded on-the-fly at scale.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {mappingParty.assignedVehicles.map((v) => (
                    <span
                      key={v}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-zinc-100 dark:bg-zinc-800 border border-black/[0.06] dark:border-white/[0.08]"
                    >
                      <Truck className="h-3 w-3 text-zinc-500" />
                      <span>{v}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveVehicleFromParty(v)}
                        className="text-zinc-400 hover:text-red-500 ml-1"
                        title="Unlink Vehicle"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMappingParty(null)}
                className="text-xs font-semibold"
              >
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
