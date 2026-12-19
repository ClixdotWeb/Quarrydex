'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Truck,
  Plus,
  Search,
  Scale,
  CarFront,
  User,
  ShieldCheck,
  Edit2,
  Trash2,
  Download,
  Printer,
  RotateCcw,
  Check,
  X,
  Tag,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Calculator,
  Layers,
  FileCheck2,
  Eye,
  DollarSign,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency, formatWeight } from '@/lib/formatters';
import { useToast } from '@/components/ui/Toast';

// ==========================================
// Types
// ==========================================
export type OwnershipType = 'Our' | 'Other';
export type BalanceType = 'Dr' | 'Cr';
export type DimensionUnit = 'in' | 'cm';

export interface VehicleCategory {
  id: string;
  name: string; // e.g. '100 cft', '200 cft', '300 cft'
  description?: string;
}

export interface RentTypeItem {
  id: string;
  name: string; // 'Breaker' | 'Bucket' | 'Trip'
  memberType: 'Vehicle' | 'Machine';
}

export interface VehicleRecord {
  id: string;
  number: string;
  ownership: OwnershipType;
  driverName?: string;
  loaderName?: string;
  bataPercentage: number;
  categoryId: string;
  categoryName: string;
  measurementUnit: DimensionUnit;
  length: number;
  breadth: number;
  height: number;
  xHeight: number;
  cft: number;
  maxCft: number;
  capacityKg: number;
  maxCapacityKg: number;
  unladenWeightKg: number; // Tare weight
  ledger: string; // 'Vehicle Rent'
  rentTypeId: string;
  rentTypeName: string; // 'Trip'
  obAmount: number;
  obType: BalanceType;
  createdAt: string;
}

// Initial Vehicle Categories matching Screenshot 2
const INITIAL_CATEGORIES: VehicleCategory[] = [
  { id: 'vcat-1', name: '100 cft' },
  { id: 'vcat-2', name: '200 cft' },
  { id: 'vcat-3', name: '300 cft' },
];

// Initial Rent Types matching Screenshot 4
const INITIAL_RENT_TYPES: RentTypeItem[] = [
  { id: 'rent-1', name: 'Breaker', memberType: 'Machine' },
  { id: 'rent-2', name: 'Bucket', memberType: 'Machine' },
  { id: 'rent-3', name: 'Trip', memberType: 'Vehicle' },
];

// Initial realistic vehicle records matching Screenshot 1
const INITIAL_VEHICLES: VehicleRecord[] = [
  {
    id: 'veh-01',
    number: 'KL 11 AC 766',
    ownership: 'Other',
    driverName: 'Manoj Kumar',
    loaderName: 'Ajith Loader',
    bataPercentage: 10,
    categoryId: 'vcat-2',
    categoryName: '200 cft',
    measurementUnit: 'cm',
    length: 156,
    breadth: 84,
    height: 38,
    xHeight: 12,
    cft: 92.0,
    maxCft: 120.0,
    capacityKg: 16000,
    maxCapacityKg: 24000,
    unladenWeightKg: 8950,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2022-09-30',
  },
  {
    id: 'veh-02',
    number: 'KL 11 AG 999',
    ownership: 'Other',
    driverName: 'Alas Driver',
    loaderName: 'Akshay Loading',
    bataPercentage: 10,
    categoryId: 'vcat-2',
    categoryName: '200 cft',
    measurementUnit: 'cm',
    length: 152,
    breadth: 82,
    height: 36,
    xHeight: 10,
    cft: 88.0,
    maxCft: 115.0,
    capacityKg: 15000,
    maxCapacityKg: 22000,
    unladenWeightKg: 8650,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2022-10-15',
  },
  {
    id: 'veh-03',
    number: 'KL 11 BM 6537',
    ownership: 'Other',
    driverName: 'Aji Tipper',
    loaderName: 'Apachin Kp',
    bataPercentage: 12,
    categoryId: 'vcat-2',
    categoryName: '200 cft',
    measurementUnit: 'cm',
    length: 180,
    breadth: 90,
    height: 48,
    xHeight: 14,
    cft: 138.0,
    maxCft: 190.0,
    capacityKg: 25000,
    maxCapacityKg: 35000,
    unladenWeightKg: 11450,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2022-11-20',
  },
  {
    id: 'veh-04',
    number: 'KL 11 BN 1787',
    ownership: 'Other',
    driverName: 'Akmal Hussain Ldr',
    loaderName: 'Apachin Helper',
    bataPercentage: 10,
    categoryId: 'vcat-2',
    categoryName: '200 cft',
    measurementUnit: 'cm',
    length: 148,
    breadth: 80,
    height: 36,
    xHeight: 10,
    cft: 81.0,
    maxCft: 105.0,
    capacityKg: 14000,
    maxCapacityKg: 20000,
    unladenWeightKg: 8200,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2023-01-05',
  },
  {
    id: 'veh-05',
    number: 'KL 01 AM 9438',
    ownership: 'Other',
    driverName: 'Sujith K.P.',
    loaderName: 'Akshay Loading',
    bataPercentage: 10,
    categoryId: 'vcat-1',
    categoryName: '100 cft',
    measurementUnit: 'cm',
    length: 146,
    breadth: 80,
    height: 36,
    xHeight: 10,
    cft: 80.0,
    maxCft: 116.0,
    capacityKg: 14000,
    maxCapacityKg: 20000,
    unladenWeightKg: 8100,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2023-02-12',
  },
  {
    id: 'veh-06',
    number: 'KL 01 BE 1016',
    ownership: 'Other',
    driverName: 'Rahim Khan',
    loaderName: 'Ajith Loader',
    bataPercentage: 10,
    categoryId: 'vcat-1',
    categoryName: '100 cft',
    measurementUnit: 'cm',
    length: 150,
    breadth: 80,
    height: 36,
    xHeight: 10,
    cft: 82.0,
    maxCft: 116.0,
    capacityKg: 14500,
    maxCapacityKg: 21000,
    unladenWeightKg: 8350,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2023-03-18',
  },
  {
    id: 'veh-07',
    number: 'KL 01 CJ 4099',
    ownership: 'Other',
    driverName: 'Albathali (OE)',
    loaderName: 'Apachin Kp',
    bataPercentage: 10,
    categoryId: 'vcat-1',
    categoryName: '100 cft',
    measurementUnit: 'cm',
    length: 150,
    breadth: 80,
    height: 36,
    xHeight: 10,
    cft: 82.0,
    maxCft: 110.0,
    capacityKg: 14000,
    maxCapacityKg: 20000,
    unladenWeightKg: 8400,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2023-04-20',
  },
  {
    id: 'veh-08',
    number: 'KL 01 AN 6199',
    ownership: 'Other',
    driverName: 'Manoj Kumar',
    loaderName: 'Apachin Helper',
    bataPercentage: 10,
    categoryId: 'vcat-1',
    categoryName: '100 cft',
    measurementUnit: 'cm',
    length: 154,
    breadth: 82,
    height: 37,
    xHeight: 10,
    cft: 89.0,
    maxCft: 110.0,
    capacityKg: 15000,
    maxCapacityKg: 22000,
    unladenWeightKg: 8750,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2023-05-14',
  },
  {
    id: 'veh-09',
    number: 'KL 01 AT 5900',
    ownership: 'Other',
    driverName: 'Alas Driver',
    loaderName: 'Ajith Loader',
    bataPercentage: 10,
    categoryId: 'vcat-1',
    categoryName: '100 cft',
    measurementUnit: 'cm',
    length: 148,
    breadth: 80,
    height: 36,
    xHeight: 10,
    cft: 81.0,
    maxCft: 128.0,
    capacityKg: 14000,
    maxCapacityKg: 20000,
    unladenWeightKg: 8300,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2023-06-25',
  },
  {
    id: 'veh-10',
    number: 'KL 02 AT 9540',
    ownership: 'Our',
    driverName: 'Aji Tipper',
    loaderName: 'Akshay Loading',
    bataPercentage: 10,
    categoryId: 'vcat-1',
    categoryName: '100 cft',
    measurementUnit: 'cm',
    length: 120,
    breadth: 60,
    height: 24,
    xHeight: 6,
    cft: 25.0,
    maxCft: 35.0,
    capacityKg: 5000,
    maxCapacityKg: 7500,
    unladenWeightKg: 3400,
    ledger: 'VEHICLE RENT',
    rentTypeId: 'rent-3',
    rentTypeName: 'TRIP',
    obAmount: 0.0,
    obType: 'Dr',
    createdAt: '2022-09-30',
  },
];

export default function VehiclesPage() {
  const toast = useToast();

  // Top Nav State ('List' | 'Configs')
  const [activeTab, setActiveTab] = useState<'List' | 'Configs'>('List');

  // Configs Sub-Nav State ('Categories' | 'RentTypes')
  const [configSubTab, setConfigSubTab] = useState<'Categories' | 'RentTypes'>('Categories');

  // Core Data State
  const [categories, setCategories] = useState<VehicleCategory[]>(INITIAL_CATEGORIES);
  const [rentTypes, setRentTypes] = useState<RentTypeItem[]>(INITIAL_RENT_TYPES);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>(INITIAL_VEHICLES);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterOwnership, setFilterOwnership] = useState<string>('ALL');
  const [showSearchPanel, setShowSearchPanel] = useState(false);

  // Pagination State
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // SHOW DETAILS MODAL STATE (Matching User's latest screenshot)
  const [showDetailsVehicle, setShowDetailsVehicle] = useState<VehicleRecord | null>(null);

  // ADD / EDIT VEHICLE MODAL STATE
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [formNumber, setFormNumber] = useState('');
  const [formOwnership, setFormOwnership] = useState<OwnershipType>('Our');
  const [formDriver, setFormDriver] = useState('');
  const [formLoader, setFormLoader] = useState('');
  const [formBata, setFormBata] = useState('10');
  const [formCategory, setFormCategory] = useState('vcat-1');
  const [formUnit, setFormUnit] = useState<DimensionUnit>('cm');
  const [formLength, setFormLength] = useState('150');
  const [formBreadth, setFormBreadth] = useState('80');
  const [formHeight, setFormHeight] = useState('36');
  const [formXHeight, setFormXHeight] = useState('10');
  const [formCft, setFormCft] = useState('82.00');
  const [formMaxCft, setFormMaxCft] = useState('110.00');
  const [formCapacityKg, setFormCapacityKg] = useState('15000');
  const [formMaxCapacityKg, setFormMaxCapacityKg] = useState('22000');
  const [formUnladenWeight, setFormUnladenWeight] = useState('8500');
  const [formLedger, setFormLedger] = useState('VEHICLE RENT');
  const [formRentType, setFormRentType] = useState('rent-3'); // 'Trip'
  const [formObAmount, setFormObAmount] = useState('0');
  const [formObType, setFormObType] = useState<BalanceType>('Dr');
  const [formAutoClose, setFormAutoClose] = useState(true);

  // ADD / EDIT CATEGORY MODAL STATE (Configs)
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<VehicleCategory | null>(null);
  const [catNameInput, setCatNameInput] = useState('');

  // ADD / EDIT RENT TYPE MODAL STATE (Configs)
  const [showRentTypeModal, setShowRentTypeModal] = useState(false);
  const [editingRentType, setEditingRentType] = useState<RentTypeItem | null>(null);
  const [rentNameInput, setRentNameInput] = useState('');
  const [rentMemberType, setRentMemberType] = useState<'Vehicle' | 'Machine'>('Vehicle');

  // ==========================================
  // Auto-Calculate CFT based on L x B x H
  // ==========================================
  useEffect(() => {
    const l = parseFloat(formLength) || 0;
    const b = parseFloat(formBreadth) || 0;
    const h = parseFloat(formHeight) || 0;
    const xh = parseFloat(formXHeight) || 0;

    if (l > 0 && b > 0 && h > 0) {
      if (formUnit === 'in') {
        const standardCft = (l * b * h) / 1728;
        const maxCftVal = (l * b * (h + xh)) / 1728;
        setFormCft(standardCft.toFixed(2));
        setFormMaxCft(maxCftVal.toFixed(2));
      } else {
        // cm
        const standardCft = (l * b * h) / 28316.85;
        const maxCftVal = (l * b * (h + xh)) / 28316.85;
        setFormCft(standardCft.toFixed(2));
        setFormMaxCft(maxCftVal.toFixed(2));
      }
    }
  }, [formLength, formBreadth, formHeight, formXHeight, formUnit]);

  // Keyboard shortcut Alt+S for submit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (showVehicleModal) {
          handleSaveVehicle(new Event('submit') as any);
        } else if (showCategoryModal) {
          handleSaveCategory(new Event('submit') as any);
        } else if (showRentTypeModal) {
          handleSaveRentType(new Event('submit') as any);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showVehicleModal,
    showCategoryModal,
    showRentTypeModal,
    formNumber,
    formCft,
    catNameInput,
    rentNameInput,
  ]);

  // ==========================================
  // Computed & Filtered Records
  // ==========================================
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        v.number.toLowerCase().includes(q) ||
        (v.driverName && v.driverName.toLowerCase().includes(q)) ||
        (v.loaderName && v.loaderName.toLowerCase().includes(q)) ||
        v.categoryName.toLowerCase().includes(q);

      const matchesCat = filterCategory === 'ALL' || v.categoryId === filterCategory;
      const matchesOwner = filterOwnership === 'ALL' || v.ownership === filterOwnership;

      return matchesSearch && matchesCat && matchesOwner;
    });
  }, [vehicles, searchQuery, filterCategory, filterOwnership]);

  // Pagination slice
  const totalRecords = filteredVehicles.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedVehicles = filteredVehicles.slice(startIndex, startIndex + pageSize);

  // Summary Metrics
  const totalVehiclesCount = vehicles.length;
  const ourVehiclesCount = vehicles.filter((v) => v.ownership === 'Our').length;
  const otherVehiclesCount = vehicles.filter((v) => v.ownership === 'Other').length;
  const avgCft =
    vehicles.length > 0
      ? Math.round(vehicles.reduce((sum, v) => sum + v.cft, 0) / vehicles.length)
      : 0;

  // ==========================================
  // Handlers: Add / Edit Vehicle
  // ==========================================
  const handleOpenAddVehicle = () => {
    setEditingVehicleId(null);
    setFormNumber('');
    setFormOwnership('Our');
    setFormDriver('');
    setFormLoader('');
    setFormBata('10');
    setFormCategory(categories[0]?.id || 'vcat-1');
    setFormUnit('cm');
    setFormLength('150');
    setFormBreadth('80');
    setFormHeight('36');
    setFormXHeight('10');
    setFormCft('82.00');
    setFormMaxCft('110.00');
    setFormCapacityKg('15000');
    setFormMaxCapacityKg('22000');
    setFormUnladenWeight('8500');
    setFormLedger('VEHICLE RENT');
    setFormRentType(rentTypes[2]?.id || 'rent-3');
    setFormObAmount('0');
    setFormObType('Dr');
    setFormAutoClose(true);
    setShowVehicleModal(true);
  };

  const handleOpenEditVehicle = (v: VehicleRecord) => {
    setEditingVehicleId(v.id);
    setFormNumber(v.number);
    setFormOwnership(v.ownership);
    setFormDriver(v.driverName || '');
    setFormLoader(v.loaderName || '');
    setFormBata(String(v.bataPercentage));
    setFormCategory(v.categoryId);
    setFormUnit(v.measurementUnit);
    setFormLength(String(v.length));
    setFormBreadth(String(v.breadth));
    setFormHeight(String(v.height));
    setFormXHeight(String(v.xHeight));
    setFormCft(v.cft.toFixed(2));
    setFormMaxCft(v.maxCft.toFixed(2));
    setFormCapacityKg(String(v.capacityKg));
    setFormMaxCapacityKg(String(v.maxCapacityKg));
    setFormUnladenWeight(String(v.unladenWeightKg));
    setFormLedger(v.ledger);
    setFormRentType(v.rentTypeId);
    setFormObAmount(String(v.obAmount));
    setFormObType(v.obType);
    setFormAutoClose(true);
    setShowVehicleModal(true);
  };

  const handleResetVehicleForm = () => {
    setFormNumber('');
    setFormDriver('');
    setFormLoader('');
    setFormBata('10');
    setFormLength('150');
    setFormBreadth('80');
    setFormHeight('36');
    setFormXHeight('10');
    setFormCapacityKg('15000');
    setFormUnladenWeight('8500');
    setFormObAmount('0');
  };

  const handleSaveVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNumber = formNumber.trim().toUpperCase();
    if (!trimmedNumber) {
      toast.show('Please enter vehicle registration number', 'error');
      return;
    }

    const catObj = categories.find((c) => c.id === formCategory);
    const categoryName = catObj ? catObj.name : '100 cft';

    const rentObj = rentTypes.find((r) => r.id === formRentType);
    const rentTypeName = rentObj ? rentObj.name : 'Trip';

    if (editingVehicleId) {
      // Update
      setVehicles((prev) =>
        prev.map((v) => {
          if (v.id === editingVehicleId) {
            return {
              ...v,
              number: trimmedNumber,
              ownership: formOwnership,
              driverName: formDriver.trim(),
              loaderName: formLoader.trim(),
              bataPercentage: parseFloat(formBata) || 0,
              categoryId: formCategory,
              categoryName,
              measurementUnit: formUnit,
              length: parseFloat(formLength) || 0,
              breadth: parseFloat(formBreadth) || 0,
              height: parseFloat(formHeight) || 0,
              xHeight: parseFloat(formXHeight) || 0,
              cft: parseFloat(formCft) || 0,
              maxCft: parseFloat(formMaxCft) || 0,
              capacityKg: parseFloat(formCapacityKg) || 0,
              maxCapacityKg: parseFloat(formMaxCapacityKg) || 0,
              unladenWeightKg: parseFloat(formUnladenWeight) || 0,
              ledger: formLedger,
              rentTypeId: formRentType,
              rentTypeName,
              obAmount: parseFloat(formObAmount) || 0,
              obType: formObType,
            };
          }
          return v;
        })
      );
      toast.show(`Vehicle "${trimmedNumber}" updated successfully!`, 'success');
    } else {
      // Create
      const newVeh: VehicleRecord = {
        id: `veh-${Date.now()}`,
        number: trimmedNumber,
        ownership: formOwnership,
        driverName: formDriver.trim(),
        loaderName: formLoader.trim(),
        bataPercentage: parseFloat(formBata) || 0,
        categoryId: formCategory,
        categoryName,
        measurementUnit: formUnit,
        length: parseFloat(formLength) || 0,
        breadth: parseFloat(formBreadth) || 0,
        height: parseFloat(formHeight) || 0,
        xHeight: parseFloat(formXHeight) || 0,
        cft: parseFloat(formCft) || 0,
        maxCft: parseFloat(formMaxCft) || 0,
        capacityKg: parseFloat(formCapacityKg) || 0,
        maxCapacityKg: parseFloat(formMaxCapacityKg) || 0,
        unladenWeightKg: parseFloat(formUnladenWeight) || 0,
        ledger: formLedger,
        rentTypeId: formRentType,
        rentTypeName,
        obAmount: parseFloat(formObAmount) || 0,
        obType: formObType,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setVehicles((prev) => [newVeh, ...prev]);
      toast.show(`Vehicle "${trimmedNumber}" registered successfully!`, 'success');
    }

    if (formAutoClose) {
      setShowVehicleModal(false);
    } else {
      handleResetVehicleForm();
    }
  };

  const handleDeleteVehicle = (id: string, number: string) => {
    if (confirm(`Are you sure you want to remove vehicle "${number}"?`)) {
      setVehicles((prev) => prev.filter((v) => v.id !== id));
      toast.show(`Vehicle "${number}" removed.`, 'info');
    }
  };

  // ==========================================
  // Handlers: Category Management (Configs)
  // ==========================================
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCatNameInput('');
    setShowCategoryModal(true);
  };

  const handleOpenEditCategory = (cat: VehicleCategory) => {
    setEditingCategory(cat);
    setCatNameInput(cat.name);
    setShowCategoryModal(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catNameInput.trim();
    if (!trimmed) {
      toast.show('Please enter category name', 'error');
      return;
    }

    if (editingCategory) {
      setCategories((prev) =>
        prev.map((c) => (c.id === editingCategory.id ? { ...c, name: trimmed } : c))
      );
      setVehicles((prev) =>
        prev.map((v) => (v.categoryId === editingCategory.id ? { ...v, categoryName: trimmed } : v))
      );
      toast.show(`Category updated to "${trimmed}"`, 'success');
    } else {
      const newCat: VehicleCategory = {
        id: `vcat-${Date.now()}`,
        name: trimmed,
      };
      setCategories((prev) => [...prev, newCat]);
      toast.show(`Category "${trimmed}" created!`, 'success');
    }
    setShowCategoryModal(false);
  };

  const handleDeleteCategory = (catId: string, catName: string) => {
    const assignedCount = vehicles.filter((v) => v.categoryId === catId).length;
    if (assignedCount > 0) {
      toast.show(`Cannot delete "${catName}": ${assignedCount} vehicles are assigned.`, 'error');
      return;
    }
    if (confirm(`Delete category "${catName}"?`)) {
      setCategories((prev) => prev.filter((c) => c.id !== catId));
      toast.show(`Category "${catName}" deleted.`, 'info');
    }
  };

  // ==========================================
  // Handlers: Rent Types Management (Configs)
  // ==========================================
  const handleOpenAddRentType = () => {
    setEditingRentType(null);
    setRentNameInput('');
    setRentMemberType('Vehicle');
    setShowRentTypeModal(true);
  };

  const handleOpenEditRentType = (item: RentTypeItem) => {
    setEditingRentType(item);
    setRentNameInput(item.name);
    setRentMemberType(item.memberType);
    setShowRentTypeModal(true);
  };

  const handleSaveRentType = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = rentNameInput.trim();
    if (!trimmed) {
      toast.show('Please enter rent type name', 'error');
      return;
    }

    if (editingRentType) {
      setRentTypes((prev) =>
        prev.map((r) =>
          r.id === editingRentType.id ? { ...r, name: trimmed, memberType: rentMemberType } : r
        )
      );
      setVehicles((prev) =>
        prev.map((v) => (v.rentTypeId === editingRentType.id ? { ...v, rentTypeName: trimmed } : v))
      );
      toast.show(`Rent type updated to "${trimmed}"`, 'success');
    } else {
      const newItem: RentTypeItem = {
        id: `rent-${Date.now()}`,
        name: trimmed,
        memberType: rentMemberType,
      };
      setRentTypes((prev) => [...prev, newItem]);
      toast.show(`Rent type "${trimmed}" created!`, 'success');
    }
    setShowRentTypeModal(false);
  };

  const handleDeleteRentType = (id: string, name: string) => {
    if (confirm(`Delete rent type "${name}"?`)) {
      setRentTypes((prev) => prev.filter((r) => r.id !== id));
      toast.show(`Rent type "${name}" deleted.`, 'info');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['#', 'Number', 'Ownership', 'OB', 'Category', 'Volume (CFT)', 'Driver', 'Tare Weight (Kg)'];
    const rows = filteredVehicles.map((v, idx) => [
      idx + 1,
      `"${v.number}"`,
      v.ownership,
      `"${v.obAmount.toFixed(2)} ${v.obType}"`,
      `"${v.categoryName}"`,
      `"${v.cft.toFixed(2)} (${v.maxCft.toFixed(2)}) CFT"`,
      `"${v.driverName || 'Unassigned'}"`,
      v.unladenWeightKg,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `quarry_vehicles_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.show('Vehicles roster exported as CSV', 'success');
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12">
      {/* ========================================================= */}
      {/* 1. TOP HEADER & SUB-NAV BAR (List | Configs + ADD VEHICLE) */}
      {/* ========================================================= */}
      <div className="bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        {/* Left: Main Tabs matching Screenshot 1 & 2 */}
        <div className="flex items-center gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-xl">
          {[
            { id: 'List', label: 'List', count: vehicles.length },
            { id: 'Configs', label: 'Configs', count: categories.length + rentTypes.length },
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
                    layoutId="vehicleActiveTabPill"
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

        {/* Right: Persistent "+ ADD VEHICLE" Button matching Screenshot 1 */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Button
            onClick={handleOpenAddVehicle}
            className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] inline-flex items-center justify-center leading-none whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ADD VEHICLE</span>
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
                REGISTERED FLEET
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {vehicles.length}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">All trucks, tippers & tractors</div>
            </Card>

            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                COMPANY OWNED
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {ourVehiclesCount}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">Quarry owned dedicated fleet</div>
            </Card>

            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
              <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">
                CUSTOMER / HIRED
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-zinc-950 dark:text-white mt-1">
                {otherVehiclesCount}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 font-medium">Third party aggregate transport</div>
            </Card>

            <Card className="p-4 bg-gradient-to-br from-[#FFF5F2] to-white dark:from-[#1e1715] dark:to-[#121316] border border-[#FF5A36]/25 rounded-2xl shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-widest text-[#FF5A36] uppercase block">
                  AVERAGE BED VOLUME
                </span>
                <span className="h-2 w-2 rounded-full bg-[#FF5A36] animate-pulse" />
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-[#FF5A36] dark:text-[#FF7A59] mt-1">
                {avgCft} <span className="text-sm font-bold text-zinc-400">CFT</span>
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 font-medium">Approx 16–22 Tonnes net capacity</div>
            </Card>
          </div>

          {/* SEARCH VEHICLES ACCORDION (Matching Screenshot 1) */}
          <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
            <div
              onClick={() => setShowSearchPanel(!showSearchPanel)}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                <span className="text-xs font-black tracking-wider text-zinc-900 dark:text-white uppercase">
                  SEARCH VEHICLES
                </span>
                {(searchQuery || filterCategory !== 'ALL' || filterOwnership !== 'ALL') && (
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
                    Plate Number / Driver
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="e.g. KL 11 AC 766..."
                    className="h-9 text-xs"
                  />
                </div>

                {/* Category Filter */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Volume Category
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
                    Fleet Ownership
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
                    <option value="Our">Our Owned Fleet</option>
                    <option value="Other">Other / Hired / Customer</option>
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
                  title="Print Fleet"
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

          {/* MAIN VEHICLES DATA TABLE (Screenshot 1 Columns) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3.5 w-12 text-center">#</th>
                    <th className="py-3 px-3.5">NUMBER</th>
                    <th className="py-3 px-3.5 text-right">OB</th>
                    <th className="py-3 px-3.5 text-center">CATEGORY</th>
                    <th className="py-3 px-3.5 text-center">VOLUME</th>
                    <th className="py-3 px-3.5 text-center w-28">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedVehicles.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-zinc-400">
                        No vehicles found matching the current search criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedVehicles.map((veh, index) => (
                      <tr
                        key={veh.id}
                        onClick={() => setShowDetailsVehicle(veh)}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-3 px-3.5 text-center font-mono text-zinc-400 text-[11px]">
                          {startIndex + index + 1}
                        </td>

                        {/* Number + Ownership Tag */}
                        <td className="py-3 px-3.5">
                          <div className="font-bold font-mono text-zinc-950 dark:text-white flex items-center gap-2">
                            <span className="group-hover:underline">{veh.number}</span>
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9px] font-black tracking-wide ${
                                veh.ownership === 'Our'
                                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                  : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              {veh.ownership}
                            </span>
                          </div>
                          <div className="text-[10px] text-zinc-400 mt-0.5 flex items-center gap-2">
                            <span>Driver: {veh.driverName || 'Unassigned'}</span>
                            <span>•</span>
                            <span>Tare: {formatWeight(veh.unladenWeightKg)}</span>
                          </div>
                        </td>

                        {/* Opening Balance (OB) */}
                        <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                          {veh.obAmount > 0 ? (
                            <span className="text-zinc-950 dark:text-white">
                              {veh.obAmount.toLocaleString('en-IN', { minimumFractionDigits: 1 })}{' '}
                              <span className="text-[10px] text-zinc-400">{veh.obType}</span>
                            </span>
                          ) : (
                            <span className="text-zinc-400">0</span>
                          )}
                        </td>

                        {/* Category */}
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-black tracking-wide bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-black/[0.04] dark:border-white/[0.06]">
                            {veh.categoryName}
                          </span>
                        </td>

                        {/* Volume (e.g. 92.00 (120.00) CFT) */}
                        <td className="py-3 px-3.5 text-center font-mono font-bold text-zinc-900 dark:text-zinc-100">
                          {veh.cft.toFixed(2)} ({veh.maxCft.toFixed(2)}) CFT
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3 px-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setShowDetailsVehicle(veh)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Show Vehicle Details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditVehicle(veh)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Edit Vehicle Details"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVehicle(veh.id, veh.number)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              title="Delete Vehicle"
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
      {/* 3. TAB 2: CONFIGS (CATEGORIES & RENT TYPES)               */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left Sub-Nav (Categories | Rent Types) - Screenshot 2 & 4 */}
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
              onClick={() => setConfigSubTab('RentTypes')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold text-left transition-colors flex items-center justify-between ${
                configSubTab === 'RentTypes'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span>Rent Types</span>
              <span className="text-[10px] opacity-70 font-mono">({rentTypes.length})</span>
            </button>
          </Card>

          {/* Right Sub-Content */}
          <div className="md:col-span-9 space-y-4">
            {/* SUB-VIEW 1: VEHICLE CATEGORY (Screenshot 2) */}
            {configSubTab === 'Categories' && (
              <Card className="p-5 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <div>
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                        VEHICLE CATEGORY
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                      Tipper capacity classification (e.g. 100 cft, 200 cft, 300 cft)
                    </p>
                  </div>

                  <Button
                    onClick={handleOpenAddCategory}
                    className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] inline-flex items-center justify-center leading-none whitespace-nowrap"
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
                        <th className="py-3 px-4">DESCRIPTION</th>
                        <th className="py-3 px-4 text-center w-28">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                      {categories.map((c, idx) => (
                        <tr
                          key={c.id}
                          className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors group"
                        >
                          <td className="py-3 px-4 text-center font-mono text-zinc-400 font-bold">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-bold text-zinc-900 dark:text-white">
                            {c.name}
                          </td>
                          <td className="py-3 px-4 text-zinc-500">
                            {c.description || 'Standard volume capacity container'}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => handleOpenEditCategory(c)}
                                className="p-1 rounded-md text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                title="Edit Category"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(c.id, c.name)}
                                className="p-1 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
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

            {/* SUB-VIEW 2: RENT TYPE (Screenshot 3 & 4) */}
            {configSubTab === 'RentTypes' && (
              <Card className="p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <div>
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-[#FF5A36]" />
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white uppercase tracking-tight">
                        RENT TYPES
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                      Hauling, tripping & machine breaker rental rates
                    </p>
                  </div>

                  <Button
                    onClick={handleOpenAddRentType}
                    className="h-9 px-5 text-xs font-bold gap-1.5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] inline-flex items-center justify-center leading-none whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>ADD RENT TYPE</span>
                  </Button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                        <th className="py-3 px-4 w-14 text-center">#</th>
                        <th className="py-3 px-4">NAME</th>
                        <th className="py-3 px-4">MEMBER TYPE</th>
                        <th className="py-3 px-4 text-center w-28">ACTION</th>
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
                            <div className="flex items-center gap-2">
                              <span>{item.name}</span>
                              <Check className="h-3.5 w-3.5 text-zinc-900 dark:text-white" />
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                              {item.memberType}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditRentType(item)}
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                title="Edit Rent Type"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRentType(item.id, item.name)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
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
      {/* 4. MODAL: SHOW VEHICLE DETAILS (Exact Screenshot Match)   */}
      {/* ========================================================= */}
      {showDetailsVehicle && (
        <Modal
          isOpen={!!showDetailsVehicle}
          onClose={() => setShowDetailsVehicle(null)}
          title={`Vehicle: ${showDetailsVehicle.number}`}
        >
          <div className="space-y-4 pt-1">
            {/* Top Red/Crimson Category Badge */}
            <div className="flex flex-col items-center justify-center">
              <span className="px-3.5 py-1 rounded bg-rose-600 dark:bg-rose-700 text-white font-bold text-xs shadow-sm tracking-wide">
                {showDetailsVehicle.categoryName || '200 cft'}
              </span>
              <div className="text-[10px] text-zinc-400 font-mono mt-1">
                Fleet: <strong className="text-zinc-700 dark:text-zinc-300">{showDetailsVehicle.ownership} Owned</strong>
              </div>
            </div>

            {/* Two Side-by-Side Detail Cards matching the user screenshot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Left Column Box */}
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                {/* Driver */}
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Driver</span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-900/50 text-[11px] font-semibold">
                    {showDetailsVehicle.driverName || '—'}
                  </span>
                </div>

                {/* Length */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Length</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.length} {showDetailsVehicle.measurementUnit.toUpperCase()}
                  </span>
                </div>

                {/* Height */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Height</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.height} {showDetailsVehicle.measurementUnit.toUpperCase()}
                  </span>
                </div>

                {/* CFT */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">CFT</span>
                  <span className="px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.cft.toFixed(0)} CFT
                  </span>
                </div>

                {/* Capacity Kg */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Capacity Kg</span>
                  <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-100 dark:border-rose-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.capacityKg} KG
                  </span>
                </div>

                {/* Bata % */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Bata %</span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.bataPercentage}%
                  </span>
                </div>

                {/* OB */}
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">OB</span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.obAmount > 0
                      ? `${showDetailsVehicle.obAmount.toFixed(1)} ${showDetailsVehicle.obType}`
                      : '0'}
                  </span>
                </div>
              </div>

              {/* Right Column Box */}
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                {/* Loader */}
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Loader</span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-900/50 text-[11px] font-semibold">
                    {showDetailsVehicle.loaderName || '—'}
                  </span>
                </div>

                {/* Breadth */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Breadth</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.breadth} {showDetailsVehicle.measurementUnit.toUpperCase()}
                  </span>
                </div>

                {/* X-Height */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">X-Height</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.xHeight} {showDetailsVehicle.measurementUnit.toUpperCase()}
                  </span>
                </div>

                {/* Max CFT */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Max CFT</span>
                  <span className="px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.maxCft.toFixed(0)} CFT
                  </span>
                </div>

                {/* Max Kg */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Max Kg</span>
                  <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-100 dark:border-rose-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.maxCapacityKg} KG
                  </span>
                </div>

                {/* Unladen Weight */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Unladen Weight</span>
                  <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-100 dark:border-rose-900/50 font-mono font-bold text-[11px]">
                    {showDetailsVehicle.unladenWeightKg} KG
                  </span>
                </div>

                {/* Ledger */}
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Ledger</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-900/50 text-[10px] font-bold">
                    {showDetailsVehicle.ledger}
                  </span>
                </div>

                {/* Rent type */}
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium">Rent type</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-900/50 text-[10px] font-bold">
                    {showDetailsVehicle.rentTypeName}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Footer matching the screenshot */}
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Since:{' '}
                <strong className="text-zinc-950 dark:text-white font-mono">
                  {new Date(showDetailsVehicle.createdAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </strong>
              </span>

              <button
                type="button"
                onClick={() => setShowDetailsVehicle(null)}
                className="h-8 px-5 rounded-md text-xs font-semibold bg-slate-700 hover:bg-slate-800 text-white transition-colors shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL: ADD / EDIT VEHICLE                              */}
      {/* ========================================================= */}
      <Modal
        isOpen={showVehicleModal}
        onClose={() => setShowVehicleModal(false)}
        title={editingVehicleId ? `Edit Vehicle: ${formNumber}` : 'ADD VEHICLE'}
      >
        <form onSubmit={handleSaveVehicle} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {/* Row 1: Number, Ownership, Driver, Loader */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Number *
              </label>
              <Input
                value={formNumber}
                onChange={(e) => setFormNumber(e.target.value.toUpperCase())}
                placeholder="e.g. KL 11 AC 766"
                required
                autoFocus
                className="h-9 text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Ownership *
              </label>
              <div className="flex items-center gap-3 h-9 px-1">
                <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                  <input
                    type="radio"
                    name="vehOwnership"
                    checked={formOwnership === 'Our'}
                    onChange={() => setFormOwnership('Our')}
                    className="accent-zinc-950"
                  />
                  <span>Our</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                  <input
                    type="radio"
                    name="vehOwnership"
                    checked={formOwnership === 'Other'}
                    onChange={() => setFormOwnership('Other')}
                    className="accent-zinc-950"
                  />
                  <span>Other</span>
                </label>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Driver
              </label>
              <Input
                value={formDriver}
                onChange={(e) => setFormDriver(e.target.value)}
                placeholder="Select Driver"
                className="h-9 text-xs"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Loader
              </label>
              <Input
                value={formLoader}
                onChange={(e) => setFormLoader(e.target.value)}
                placeholder="Select Loader"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Row 2: Bata %, Category, Unit (in/cm), Length */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Bata Percentage (%)
              </label>
              <Input
                type="number"
                value={formBata}
                onChange={(e) => setFormBata(e.target.value)}
                placeholder="10"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Category
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Measurement Unit
              </label>
              <div className="flex items-center gap-3 h-9 px-1">
                <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                  <input
                    type="radio"
                    name="vehUnit"
                    checked={formUnit === 'in'}
                    onChange={() => setFormUnit('in')}
                    className="accent-zinc-950"
                  />
                  <span>in</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                  <input
                    type="radio"
                    name="vehUnit"
                    checked={formUnit === 'cm'}
                    onChange={() => setFormUnit('cm')}
                    className="accent-zinc-950"
                  />
                  <span>cm</span>
                </label>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Length ({formUnit})
              </label>
              <Input
                type="number"
                value={formLength}
                onChange={(e) => setFormLength(e.target.value)}
                placeholder="150"
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          {/* Row 3: Breadth, Height, X-Height, Computed CFT */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Breadth ({formUnit})
              </label>
              <Input
                type="number"
                value={formBreadth}
                onChange={(e) => setFormBreadth(e.target.value)}
                placeholder="80"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Height ({formUnit})
              </label>
              <Input
                type="number"
                value={formHeight}
                onChange={(e) => setFormHeight(e.target.value)}
                placeholder="36"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                X-Height (Extra Heap)
              </label>
              <Input
                type="number"
                value={formXHeight}
                onChange={(e) => setFormXHeight(e.target.value)}
                placeholder="10"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Standard CFT (Volume)
              </label>
              <Input
                type="text"
                value={formCft}
                onChange={(e) => setFormCft(e.target.value)}
                placeholder="82.00"
                className="h-9 text-xs font-mono font-black"
              />
            </div>
          </div>

          {/* Row 4: Max CFT, Capacity in Kg, Max Capacity in Kg, Unladen (Tare) Weight */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Max CFT (Heaped)
              </label>
              <Input
                type="text"
                value={formMaxCft}
                onChange={(e) => setFormMaxCft(e.target.value)}
                placeholder="110.00"
                className="h-9 text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Capacity in Kg
              </label>
              <Input
                type="number"
                value={formCapacityKg}
                onChange={(e) => setFormCapacityKg(e.target.value)}
                placeholder="15000"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Max Capacity in Kg
              </label>
              <Input
                type="number"
                value={formMaxCapacityKg}
                onChange={(e) => setFormMaxCapacityKg(e.target.value)}
                placeholder="22000"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Unladen Weight (Tare Kg) *
              </label>
              <Input
                type="number"
                value={formUnladenWeight}
                onChange={(e) => setFormUnladenWeight(e.target.value)}
                placeholder="8500"
                required
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
          </div>

          {/* Row 5: Ledger, Rent Type, OB (Amount + Dr/Cr) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Ledger *
              </label>
              <Input
                value={formLedger}
                onChange={(e) => setFormLedger(e.target.value)}
                placeholder="VEHICLE RENT"
                className="h-9 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Rent Type *
              </label>
              <select
                value={formRentType}
                onChange={(e) => setFormRentType(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none"
              >
                {rentTypes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.memberType})
                  </option>
                ))}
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

          {/* Modal Footer Actions */}
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetVehicleForm}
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
      {/* 6. MODAL: ADD / EDIT CATEGORY (Configs)                   */}
      {/* ========================================================= */}
      <Modal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title={editingCategory ? 'Edit Vehicle Category' : 'Add Vehicle Category'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              Category Name * (e.g. 100 cft, 200 cft)
            </label>
            <Input
              value={catNameInput}
              onChange={(e) => setCatNameInput(e.target.value)}
              placeholder="e.g. 400 cft"
              required
              autoFocus
              className="h-9 text-xs font-bold"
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
              className="text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0"
            >
              Save Category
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
        title={editingRentType ? 'Edit Rent Type' : 'Add Rent Type'}
      >
        <form onSubmit={handleSaveRentType} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              Rent Type Name *
            </label>
            <Input
              value={rentNameInput}
              onChange={(e) => setRentNameInput(e.target.value)}
              placeholder="e.g. Per Hour"
              required
              autoFocus
              className="h-9 text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              Member Type *
            </label>
            <select
              value={rentMemberType}
              onChange={(e) => setRentMemberType(e.target.value as any)}
              className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-bold focus:outline-none"
            >
              <option value="Vehicle">Vehicle</option>
              <option value="Machine">Machine</option>
            </select>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowRentTypeModal(false)}
              className="text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0"
            >
              Save Rent Type
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
