'use client';

import React, { useState, useMemo } from 'react';
import {
  Users,
  UserCheck,
  Plus,
  Search,
  Phone,
  Calendar,
  DollarSign,
  CheckCircle2,
  Clock,
  Filter,
  Edit2,
  Trash2,
  Download,
  Printer,
  FileText,
  RotateCcw,
  Tag,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  SlidersHorizontal,
  Check,
  X,
  Building2,
  Briefcase,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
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
export type WageType = 'DAILY' | 'SALARY' | 'PIECE_RATE';
export type EmployeeType = 'OUR' | 'OTHER';
export type BalanceType = 'Dr' | 'Cr';

export interface EmployeeCategory {
  id: string;
  name: string;
}

export interface EmployeeRecord {
  id: string;
  name: string;
  joinDate: string;
  obAmount: number;
  obType: BalanceType;
  categoryId: string;
  categoryName: string;
  wageType: WageType;
  dailyWage: number;
  otRate: number;
  monthlySalary: number;
  empType: EmployeeType;
  phone: string;
  status: 'ACTIVE' | 'INACTIVE';
  remarks?: string;
}

// Initial default categories matching user screenshot
const INITIAL_CATEGORIES: EmployeeCategory[] = [
  { id: 'cat-1', name: 'Accountant' },
  { id: 'cat-2', name: 'Driver' },
  { id: 'cat-3', name: 'Loader' },
  { id: 'cat-4', name: 'Salesman' },
  { id: 'cat-5', name: 'Staff' },
  { id: 'cat-6', name: 'Crusher Operator' },
];

// Initial realistic employee records matching user screenshot
const INITIAL_EMPLOYEES: EmployeeRecord[] = [
  {
    id: 'emp-01',
    name: 'Abdulrahoyar',
    joinDate: '2022-01-10',
    obAmount: 8923.0,
    obType: 'Dr',
    categoryId: 'cat-5',
    categoryName: 'Staff',
    wageType: 'DAILY',
    dailyWage: 950,
    otRate: 120,
    monthlySalary: 0,
    empType: 'OUR',
    phone: '+91 97450 12001',
    status: 'ACTIVE',
    remarks: 'Head quarry weigh station clerk',
  },
  {
    id: 'emp-02',
    name: 'Ajith Loader',
    joinDate: '2021-03-24',
    obAmount: 0.0,
    obType: 'Dr',
    categoryId: 'cat-3',
    categoryName: 'Loader',
    wageType: 'DAILY',
    dailyWage: 900,
    otRate: 110,
    monthlySalary: 0,
    empType: 'OUR',
    phone: '+91 97450 12002',
    status: 'ACTIVE',
    remarks: 'Wheel loader aggregate bay operations',
  },
  {
    id: 'emp-03',
    name: 'Akmal Hussain Ldr',
    joinDate: '2021-04-05',
    obAmount: 0.0,
    obType: 'Dr',
    categoryId: 'cat-2',
    categoryName: 'Driver',
    wageType: 'DAILY',
    dailyWage: 950,
    otRate: 120,
    monthlySalary: 0,
    empType: 'OUR',
    phone: '+91 98470 99994',
    status: 'ACTIVE',
    remarks: 'Tipper driver 10-wheeler fleet',
  },
  {
    id: 'emp-04',
    name: 'Akshay Loading',
    joinDate: '2024-01-15',
    obAmount: 0.0,
    obType: 'Dr',
    categoryId: 'cat-3',
    categoryName: 'Loader',
    wageType: 'DAILY',
    dailyWage: 850,
    otRate: 100,
    monthlySalary: 0,
    empType: 'OUR',
    phone: '+91 94470 33445',
    status: 'ACTIVE',
    remarks: 'Secondary crusher chute loader',
  },
  {
    id: 'emp-05',
    name: 'Alavudheenkav',
    joinDate: '2020-04-10',
    obAmount: 17890.0,
    obType: 'Dr',
    categoryId: 'cat-5',
    categoryName: 'Staff',
    wageType: 'DAILY',
    dailyWage: 1000,
    otRate: 130,
    monthlySalary: 0,
    empType: 'OUR',
    phone: '+91 97450 12003',
    status: 'ACTIVE',
    remarks: 'Plant maintenance supervisor',
  },
  {
    id: 'emp-06',
    name: 'Alas Driver',
    joinDate: '2023-01-02',
    obAmount: 0.0,
    obType: 'Dr',
    categoryId: 'cat-2',
    categoryName: 'Driver',
    wageType: 'DAILY',
    dailyWage: 950,
    otRate: 120,
    monthlySalary: 0,
    empType: 'OUR',
    phone: '+91 97450 12004',
    status: 'ACTIVE',
    remarks: 'CAT Excavator & dump truck operator',
  },
  {
    id: 'emp-07',
    name: 'Albathali (OE)',
    joinDate: '2024-01-03',
    obAmount: 0.0,
    obType: 'Dr',
    categoryId: 'cat-2',
    categoryName: 'Driver',
    wageType: 'DAILY',
    dailyWage: 900,
    otRate: 110,
    monthlySalary: 0,
    empType: 'OTHER',
    phone: '+91 98470 99993',
    status: 'ACTIVE',
    remarks: 'Contract driver heavy hauling',
  },
  {
    id: 'emp-08',
    name: 'Apachin Kp',
    joinDate: '2020-01-10',
    obAmount: 3790.0,
    obType: 'Dr',
    categoryId: 'cat-3',
    categoryName: 'Loader',
    wageType: 'SALARY',
    dailyWage: 0,
    otRate: 100,
    monthlySalary: 25000,
    empType: 'OUR',
    phone: '+91 98950 66778',
    status: 'ACTIVE',
    remarks: 'Senior quarry pit loader',
  },
  {
    id: 'emp-09',
    name: 'Apachin Helper',
    joinDate: '2022-01-10',
    obAmount: 5500.0,
    obType: 'Dr',
    categoryId: 'cat-3',
    categoryName: 'Loader',
    wageType: 'SALARY',
    dailyWage: 0,
    otRate: 90,
    monthlySalary: 22000,
    empType: 'OUR',
    phone: '+91 98470 88877',
    status: 'ACTIVE',
    remarks: 'Yard helper & screening maintenance',
  },
  {
    id: 'emp-10',
    name: 'Aji Tipper',
    joinDate: '2022-05-18',
    obAmount: 20554.0,
    obType: 'Dr',
    categoryId: 'cat-2',
    categoryName: 'Driver',
    wageType: 'SALARY',
    dailyWage: 0,
    otRate: 120,
    monthlySalary: 28000,
    empType: 'OUR',
    phone: '+91 97450 12005',
    status: 'ACTIVE',
    remarks: 'Dedicated tipper driver (KL-01-AA-1234)',
  },
  {
    id: 'emp-11',
    name: 'Sujith Accountant',
    joinDate: '2021-02-01',
    obAmount: 0.0,
    obType: 'Dr',
    categoryId: 'cat-1',
    categoryName: 'Accountant',
    wageType: 'SALARY',
    dailyWage: 0,
    otRate: 0,
    monthlySalary: 32000,
    empType: 'OUR',
    phone: '+91 98470 11223',
    status: 'ACTIVE',
    remarks: 'Head accountant & GST filing',
  },
  {
    id: 'emp-12',
    name: 'Naseer Salesman',
    joinDate: '2022-08-15',
    obAmount: 4200.0,
    obType: 'Cr',
    categoryId: 'cat-4',
    categoryName: 'Salesman',
    wageType: 'SALARY',
    dailyWage: 0,
    otRate: 0,
    monthlySalary: 26000,
    empType: 'OUR',
    phone: '+91 97450 44556',
    status: 'ACTIVE',
    remarks: 'Customer site coordinator & orders',
  },
];

export default function EmployeesPage() {
  const toast = useToast();

  // Top Nav Tab State ('List' | 'Add' | 'Configs')
  const [activeTab, setActiveTab] = useState<'List' | 'Add' | 'Configs'>('List');

  // Core Data State
  const [categories, setCategories] = useState<EmployeeCategory[]>(INITIAL_CATEGORIES);
  const [employees, setEmployees] = useState<EmployeeRecord[]>(INITIAL_EMPLOYEES);

  // List Tab Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterWageType, setFilterWageType] = useState<string>('ALL');
  const [showSearchPanel, setShowSearchPanel] = useState(false);

  // Pagination
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Add Form State
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [formName, setFormName] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>(INITIAL_CATEGORIES[4]?.id || 'cat-5');
  const [formWageType, setFormWageType] = useState<WageType>('DAILY');
  const [formSalary, setFormSalary] = useState<string>('0');
  const [formDaily, setFormDaily] = useState<string>('950');
  const [formOt, setFormOt] = useState<string>('120');
  const [formEmpType, setFormEmpType] = useState<EmployeeType>('OUR');
  const [formObAmount, setFormObAmount] = useState<string>('0');
  const [formObType, setFormObType] = useState<BalanceType>('Dr');
  const [formPhone, setFormPhone] = useState<string>('');
  const [formRemarks, setFormRemarks] = useState<string>('');

  // Category Config State & Modal
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<EmployeeCategory | null>(null);
  const [categoryInputName, setCategoryInputName] = useState('');

  // Edit Employee Modal State
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null);

  // ==========================================
  // Computed & Filtered Records
  // ==========================================
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.phone.includes(q) ||
        emp.categoryName.toLowerCase().includes(q) ||
        (emp.remarks && emp.remarks.toLowerCase().includes(q));

      const matchesCat = filterCategory === 'ALL' || emp.categoryId === filterCategory;
      const matchesWage = filterWageType === 'ALL' || emp.wageType === filterWageType;

      return matchesSearch && matchesCat && matchesWage;
    });
  }, [employees, searchQuery, filterCategory, filterWageType]);

  // Pagination slice
  const totalRecords = filteredEmployees.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedEmployees = filteredEmployees.slice(startIndex, startIndex + pageSize);

  // Summary Metrics
  const totalStaffCount = employees.length;
  const dailyWageCount = employees.filter((e) => e.wageType === 'DAILY').length;
  const monthlySalaryCount = employees.filter((e) => e.wageType === 'SALARY').length;
  const totalDailyLiability = employees
    .filter((e) => e.wageType === 'DAILY' && e.status === 'ACTIVE')
    .reduce((sum, e) => sum + e.dailyWage, 0);

  // ==========================================
  // Handlers: Add Employee
  // ==========================================
  const handleResetAddForm = () => {
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormName('');
    setFormCategory(categories[0]?.id || '');
    setFormWageType('DAILY');
    setFormSalary('0');
    setFormDaily('950');
    setFormOt('120');
    setFormEmpType('OUR');
    setFormObAmount('0');
    setFormObType('Dr');
    setFormPhone('');
    setFormRemarks('');
  };

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.show('Please enter employee name', 'error');
      return;
    }

    const categoryObj = categories.find((c) => c.id === formCategory);
    const categoryName = categoryObj ? categoryObj.name : 'Staff';

    const newEmp: EmployeeRecord = {
      id: `emp-${Date.now()}`,
      name: formName.trim(),
      joinDate: formDate || new Date().toISOString().slice(0, 10),
      obAmount: parseFloat(formObAmount) || 0,
      obType: formObType,
      categoryId: formCategory,
      categoryName,
      wageType: formWageType,
      dailyWage: parseFloat(formDaily) || 0,
      otRate: parseFloat(formOt) || 0,
      monthlySalary: parseFloat(formSalary) || 0,
      empType: formEmpType,
      phone: formPhone.trim() || '+91 90000 00000',
      status: 'ACTIVE',
      remarks: formRemarks.trim(),
    };

    setEmployees((prev) => [newEmp, ...prev]);
    toast.show(`Employee "${newEmp.name}" successfully added!`, 'success');
    handleResetAddForm();
    setActiveTab('List');
  };

  // ==========================================
  // Handlers: Edit Employee
  // ==========================================
  const handleUpdateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee || !editingEmployee.name.trim()) return;

    const cat = categories.find((c) => c.id === editingEmployee.categoryId);
    const updated = {
      ...editingEmployee,
      categoryName: cat ? cat.name : editingEmployee.categoryName,
    };

    setEmployees((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    toast.show(`Employee "${updated.name}" updated successfully!`, 'success');
    setEditingEmployee(null);
  };

  const handleDeleteEmployee = (id: string, name: string) => {
    if (confirm(`Are you sure you want to remove employee "${name}"?`)) {
      setEmployees((prev) => prev.filter((e) => e.id !== id));
      toast.show(`Employee "${name}" removed.`, 'info');
    }
  };

  // ==========================================
  // Handlers: Category Management (Configs Tab)
  // ==========================================
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCategoryInputName('');
    setShowCategoryModal(true);
  };

  const handleOpenEditCategory = (cat: EmployeeCategory) => {
    setEditingCategory(cat);
    setCategoryInputName(cat.name);
    setShowCategoryModal(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = categoryInputName.trim();
    if (!trimmed) {
      toast.show('Please enter category name', 'error');
      return;
    }

    if (editingCategory) {
      // Update existing
      setCategories((prev) =>
        prev.map((c) => (c.id === editingCategory.id ? { ...c, name: trimmed } : c))
      );
      // Also update name in employees list
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.categoryId === editingCategory.id ? { ...emp, categoryName: trimmed } : emp
        )
      );
      toast.show(`Category updated to "${trimmed}"`, 'success');
    } else {
      // Add new
      const newCat: EmployeeCategory = {
        id: `cat-${Date.now()}`,
        name: trimmed,
      };
      setCategories((prev) => [...prev, newCat]);
      toast.show(`Category "${trimmed}" created!`, 'success');
    }

    setShowCategoryModal(false);
    setCategoryInputName('');
    setEditingCategory(null);
  };

  const handleDeleteCategory = (catId: string, catName: string) => {
    const assignedCount = employees.filter((e) => e.categoryId === catId).length;
    if (assignedCount > 0) {
      toast.show(`Cannot delete "${catName}": ${assignedCount} employees are assigned to it.`, 'error');
      return;
    }
    if (confirm(`Delete category "${catName}"?`)) {
      setCategories((prev) => prev.filter((c) => c.id !== catId));
      toast.show(`Category "${catName}" deleted.`, 'info');
    }
  };

  // Quick export
  const handleExportCSV = () => {
    const headers = ['#', 'Name', 'Join Date', 'OB', 'Category', 'Wage Type', 'Daily', 'OT', 'Salary', 'Phone', 'Status'];
    const rows = filteredEmployees.map((e, idx) => [
      idx + 1,
      `"${e.name}"`,
      e.joinDate,
      `"${e.obAmount.toFixed(2)} ${e.obType}"`,
      `"${e.categoryName}"`,
      e.wageType,
      e.dailyWage,
      e.otRate,
      e.monthlySalary,
      `"${e.phone}"`,
      e.status,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `quarry_employees_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.show('Employee roster exported as CSV', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      {/* ========================================================= */}
      {/* 1. TOP SUB-NAV BAR (List | Add | Configs)                 */}
      {/* ========================================================= */}
      <div className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        {/* Left: Interactive Tabs matching reference */}
        <div className="flex items-center gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-xl">
          {[
            { id: 'List', label: 'List', count: employees.length },
            { id: 'Add', label: 'Add Employee' },
            { id: 'Configs', label: 'Configs (Categories)', count: categories.length },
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
                    layoutId="employeeActiveTabPill"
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

        {/* Right: Quick Action Indicator - Vibrant Finexy Coral Orange */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          {activeTab === 'List' && (
            <Button
              onClick={() => setActiveTab('Add')}
              className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full inline-flex items-center justify-center bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>NEW EMPLOYEE</span>
            </Button>
          )}
          {activeTab === 'Configs' && (
            <Button
              onClick={handleOpenAddCategory}
              className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full inline-flex items-center justify-center bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ADD CATEGORY</span>
            </Button>
          )}
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: LIST VIEW (Screenshot 1 matching reference)    */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-4">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                TOTAL REGISTERED CREW
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {totalStaffCount}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">Across all quarry departments</div>
            </Card>

            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                DAILY WAGE WORKERS
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {dailyWageCount}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">Drivers, loaders & helpers</div>
            </Card>

            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                MONTHLY SALARIED
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {monthlySalaryCount}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">Staff, accountants & managers</div>
            </Card>

            <Card className="p-4 bg-gradient-to-br from-[#FFF5F2] to-white dark:from-[#1e1715] dark:to-[#121316] border border-[#FF5A36]/25 rounded-2xl shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-widest text-[#FF5A36] uppercase block">
                  TODAY'S DAILY WAGE TOTAL
                </span>
                <span className="h-2 w-2 rounded-full bg-[#FF5A36] animate-pulse" />
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-[#FF5A36] dark:text-[#FF7A59] mt-1">
                {formatCurrency(totalDailyLiability)}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 font-medium">Daily counter cash outflow</div>
            </Card>
          </div>

          {/* SEARCH & FILTERS ACCORDION (Matching reference "SEARCH EMPLOYEES") */}
          <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
            <div
              onClick={() => setShowSearchPanel(!showSearchPanel)}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                <span className="text-xs font-black tracking-wider text-zinc-900 dark:text-white uppercase">
                  SEARCH & FILTER EMPLOYEES
                </span>
                {(searchQuery || filterCategory !== 'ALL' || filterWageType !== 'ALL') && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF5A36] text-white shadow-xs">
                    Filters Active
                  </span>
                )}
              </div>
              <button
                type="button"
                className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-white font-semibold flex items-center gap-1"
              >
                {showSearchPanel ? 'Hide Filters ▲' : 'Show Filter Controls ▼'}
              </button>
            </div>

            {/* Expandable Filter Controls */}
            {showSearchPanel && (
              <div className="mt-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Search text */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Search Name / Mobile
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Type name, phone or role..."
                    className="h-9 text-xs"
                  />
                </div>

                {/* Category Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Designation Category
                  </label>
                  <select
                    value={filterCategory}
                    onChange={(e) => {
                      setFilterCategory(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-zinc-950"
                  >
                    <option value="ALL">All Categories ({categories.length})</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Wage Type Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Wage Accrual Structure
                  </label>
                  <select
                    value={filterWageType}
                    onChange={(e) => {
                      setFilterWageType(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-zinc-950"
                  >
                    <option value="ALL">All Wage Types</option>
                    <option value="DAILY">Daily Wage</option>
                    <option value="SALARY">Monthly Salary</option>
                    <option value="PIECE_RATE">Piece Rate / Tonnage</option>
                  </select>
                </div>
              </div>
            )}
          </Card>

          {/* TABLE METADATA & CONTROLS TOOLBAR (Matching reference exactly) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 text-xs">
            {/* Left: Records Indicator & Page Size */}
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

            {/* Right: Quick Search, Export buttons & Pagination */}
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
                  title="Export CSV Roster"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white font-bold text-xs flex items-center gap-1"
                >
                  <Download className="h-3 w-3" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  title="Print Register"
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

          {/* MAIN EMPLOYEES DATA TABLE (Matching reference screenshot columns) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3.5 w-12 text-center">#</th>
                    <th className="py-3 px-3.5">NAME</th>
                    <th className="py-3 px-3.5">DATE</th>
                    <th className="py-3 px-3.5 text-right">OB</th>
                    <th className="py-3 px-3.5 text-center">CATEGORY</th>
                    <th className="py-3 px-3.5 text-center">WAGE TYPE</th>
                    <th className="py-3 px-3.5 text-right">DAILY</th>
                    <th className="py-3 px-3.5 text-right">OT</th>
                    <th className="py-3 px-3.5 text-right">SALARY</th>
                    <th className="py-3 px-3.5 text-center w-28">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-zinc-400">
                        No employees found matching the current search criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedEmployees.map((emp, index) => (
                      <tr
                        key={emp.id}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-3 px-3.5 text-center font-mono text-zinc-400 text-[11px]">
                          {startIndex + index + 1}
                        </td>

                        {/* Name + Phone */}
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                            <span>{emp.name}</span>
                            {emp.empType === 'OTHER' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300">
                                CONTRACT
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-400 font-mono mt-0.5">{emp.phone}</div>
                        </td>

                        {/* Date */}
                        <td className="py-3 px-3.5 text-zinc-500 font-mono text-[11px] whitespace-nowrap">
                          {emp.joinDate}
                        </td>

                        {/* Opening Balance (OB) */}
                        <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                          {emp.obAmount > 0 ? (
                            <span className="text-zinc-900 dark:text-zinc-100">
                              {emp.obAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                              <span className="text-[10px] text-zinc-400">{emp.obType}</span>
                            </span>
                          ) : (
                            <span className="text-zinc-400">0.00</span>
                          )}
                        </td>

                        {/* Category Badge (Monochrome & subtle) */}
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-black tracking-wide bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-black/[0.04] dark:border-white/[0.06]">
                            {emp.categoryName}
                          </span>
                        </td>

                        {/* Wage Type */}
                        <td className="py-3 px-3.5 text-center">
                          <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            {emp.wageType === 'DAILY'
                              ? 'Daily'
                              : emp.wageType === 'SALARY'
                              ? 'Salary'
                              : 'Piece Rate'}
                          </span>
                        </td>

                        {/* Daily Rate */}
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-zinc-900 dark:text-white">
                          {emp.dailyWage > 0 ? formatCurrency(emp.dailyWage) : '—'}
                        </td>

                        {/* OT Rate */}
                        <td className="py-3 px-3.5 text-right font-mono text-zinc-600 dark:text-zinc-400">
                          {emp.otRate > 0 ? `₹${emp.otRate}/hr` : '—'}
                        </td>

                        {/* Monthly Salary */}
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-zinc-900 dark:text-white">
                          {emp.monthlySalary > 0 ? formatCurrency(emp.monthlySalary) : '—'}
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3 px-3.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingEmployee(emp)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Edit Employee Details"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Delete Employee"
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
      {/* 3. TAB 2: ADD EMPLOYEE FORM (Screenshot 2 reference)      */}
      {/* ========================================================= */}
      {activeTab === 'Add' && (
        <Card className="p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center font-black text-sm">
                <Plus className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white tracking-tight">
                  ADD NEW EMPLOYEE
                </h2>
                <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                  Register driver, loader, scale clerk or plant staff member
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab('List')}
              className="text-xs font-semibold"
            >
              Back to Employee List
            </Button>
          </div>

          <form onSubmit={handleSaveEmployee} className="space-y-6">
            {/* Top Grid: Date, Name, Category, Wage Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Date */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  DATE *
                </label>
                <div className="relative">
                  <Input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    required
                    className="h-10 text-xs font-medium"
                  />
                </div>
              </div>

              {/* Name */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  NAME *
                </label>
                <Input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Ramesh Babu"
                  required
                  autoFocus
                  className="h-10 text-xs font-bold"
                />
              </div>

              {/* Category */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  CATEGORY *
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-zinc-950"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Wage Type Selection */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  WAGE TYPE / ACCRUAL *
                </label>
                <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg gap-1">
                  {[
                    { id: 'DAILY', label: 'Daily' },
                    { id: 'SALARY', label: 'Salary' },
                    { id: 'PIECE_RATE', label: 'Piece Rate' },
                  ].map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setFormWageType(w.id as any)}
                      className={`flex-1 py-1.5 rounded-md text-[11px] font-bold transition-all ${
                        formWageType === w.id
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                          : 'text-zinc-500 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Middle Grid: Rates (Salary, Daily, OT) & Employee Type & OB */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-zinc-50/70 dark:bg-zinc-800/30 border border-black/[0.04] dark:border-white/[0.05]">
              {/* Salary */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  MONTHLY SALARY (₹)
                </label>
                <Input
                  type="number"
                  value={formSalary}
                  onChange={(e) => setFormSalary(e.target.value)}
                  disabled={formWageType === 'DAILY'}
                  placeholder="0.00"
                  className="h-10 text-xs font-mono font-bold"
                />
              </div>

              {/* Daily Wage */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  DAILY WAGE (₹ / DAY)
                </label>
                <Input
                  type="number"
                  value={formDaily}
                  onChange={(e) => setFormDaily(e.target.value)}
                  disabled={formWageType === 'SALARY'}
                  placeholder="0.00"
                  className="h-10 text-xs font-mono font-bold"
                />
              </div>

              {/* OT Rate */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  OVERTIME RATE (₹ / HR)
                </label>
                <Input
                  type="number"
                  value={formOt}
                  onChange={(e) => setFormOt(e.target.value)}
                  placeholder="120"
                  className="h-10 text-xs font-mono font-bold"
                />
              </div>

              {/* Employee Type (Our vs Other) */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  EMPLOYEE TYPE
                </label>
                <div className="flex items-center gap-4 h-10 px-2">
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="empType"
                      checked={formEmpType === 'OUR'}
                      onChange={() => setFormEmpType('OUR')}
                      className="accent-zinc-950"
                    />
                    <span>Our Staff</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="empType"
                      checked={formEmpType === 'OTHER'}
                      onChange={() => setFormEmpType('OTHER')}
                      className="accent-zinc-950"
                    />
                    <span>Contractor / Other</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Bottom Grid: OB Amount + Dr/Cr & Contact Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Opening Balance */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  OPENING BALANCE (OB)
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={formObAmount}
                    onChange={(e) => setFormObAmount(e.target.value)}
                    placeholder="0.00"
                    className="h-10 text-xs font-mono font-bold flex-1"
                  />
                  <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg gap-1">
                    <button
                      type="button"
                      onClick={() => setFormObType('Dr')}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all ${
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
                      className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all ${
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

              {/* Phone */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  MOBILE / CONTACT NUMBER
                </label>
                <Input
                  type="text"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="+91 98470 00000"
                  className="h-10 text-xs font-mono"
                />
              </div>

              {/* Remarks */}
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                  REMARKS / NOTES
                </label>
                <Input
                  type="text"
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  placeholder="e.g. Tipper KL-01-AA-1234 driver"
                  className="h-10 text-xs"
                />
              </div>
            </div>

            {/* Form Actions (RESET & SAVE) */}
            <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleResetAddForm}
                className="h-10 px-5 text-xs font-bold gap-2 text-zinc-600 hover:text-zinc-950"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Form</span>
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveTab('List')}
                  className="h-10 px-5 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-10 px-6 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 gap-2 transition-all hover:scale-[1.02]"
                >
                  <Check className="h-4 w-4" />
                  <span>Save Employee</span>
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {/* ========================================================= */}
      {/* 4. TAB 3: CONFIGS (CATEGORIES) (Screenshot 3 reference)   */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <div className="space-y-4">
          <Card className="p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#FF5A36]" />
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    EMPLOYEE CATEGORIES
                  </h3>
                </div>
                <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                  Configure job roles, designations and category groupings
                </p>
              </div>

              <Button
                onClick={handleOpenAddCategory}
                className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full inline-flex items-center justify-center bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 self-start sm:self-auto transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ADD CATEGORY</span>
              </Button>
            </div>

            {/* Table of Categories matching Screenshot 3 */}
            <div className="overflow-x-auto rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-4 w-14 text-center">#</th>
                    <th className="py-3 px-4">CATEGORY NAME</th>
                    <th className="py-3 px-4 text-center">ASSIGNED STAFF</th>
                    <th className="py-3 px-4 text-center w-28">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {categories.map((cat, index) => {
                    const assignedStaff = employees.filter((e) => e.categoryId === cat.id);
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
                            {assignedStaff.length} Employees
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
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL: ADD / EDIT CATEGORY                             */}
      {/* ========================================================= */}
      <Modal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title={editingCategory ? 'Edit Employee Category' : 'Add Employee Category'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
              Category Name *
            </label>
            <Input
              value={categoryInputName}
              onChange={(e) => setCategoryInputName(e.target.value)}
              placeholder="e.g. Crusher Mechanic"
              required
              autoFocus
              className="h-10 text-xs font-bold"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCategoryModal(false)}
              className="text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="text-xs font-bold bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
            >
              {editingCategory ? 'Update Category' : 'Save Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 6. MODAL: EDIT EMPLOYEE DETAILS                           */}
      {/* ========================================================= */}
      {editingEmployee && (
        <Modal
          isOpen={!!editingEmployee}
          onClose={() => setEditingEmployee(null)}
          title={`Edit Employee: ${editingEmployee.name}`}
        >
          <form onSubmit={handleUpdateEmployee} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  Name *
                </label>
                <Input
                  value={editingEmployee.name}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, name: e.target.value })
                  }
                  required
                  className="h-9 text-xs font-bold"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  Category
                </label>
                <select
                  value={editingEmployee.categoryId}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, categoryId: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  Wage Type
                </label>
                <select
                  value={editingEmployee.wageType}
                  onChange={(e) =>
                    setEditingEmployee({
                      ...editingEmployee,
                      wageType: e.target.value as any,
                    })
                  }
                  className="w-full h-9 px-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                >
                  <option value="DAILY">Daily Wage</option>
                  <option value="SALARY">Salary</option>
                  <option value="PIECE_RATE">Piece Rate</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  Daily (₹)
                </label>
                <Input
                  type="number"
                  value={editingEmployee.dailyWage}
                  onChange={(e) =>
                    setEditingEmployee({
                      ...editingEmployee,
                      dailyWage: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  Salary (₹)
                </label>
                <Input
                  type="number"
                  value={editingEmployee.monthlySalary}
                  onChange={(e) =>
                    setEditingEmployee({
                      ...editingEmployee,
                      monthlySalary: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  OT Rate (₹/hr)
                </label>
                <Input
                  type="number"
                  value={editingEmployee.otRate}
                  onChange={(e) =>
                    setEditingEmployee({
                      ...editingEmployee,
                      otRate: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  Phone
                </label>
                <Input
                  type="text"
                  value={editingEmployee.phone}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, phone: e.target.value })
                  }
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                Remarks
              </label>
              <Input
                type="text"
                value={editingEmployee.remarks || ''}
                onChange={(e) =>
                  setEditingEmployee({ ...editingEmployee, remarks: e.target.value })
                }
                className="h-9 text-xs"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingEmployee(null)}
                className="text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0"
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
