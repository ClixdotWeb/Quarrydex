'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Boxes,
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
  Tag,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Barcode,
  Layers,
  FileSpreadsheet,
  Building2,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronUp,
  QrCode,
  CheckCircle2,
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
export interface HsnDetail {
  id: string;
  name: string; // e.g. 'SP-UAE' or '2517 - Granite Aggregates'
  taxPercent: number; // e.g. 5.00
}

export interface UnitMaster {
  id: string;
  name: string; // e.g. 'BG', 'BX', 'CFT', 'Ton', etc.
  description: string; // e.g. 'Bag', 'Box', 'Cubic Foot'
}

export interface ProductUnitConfig {
  unitId: string;
  unitName: string;
  relation: number;
  isDefault: boolean;
}

export interface ProductPriceTier {
  category: string; // 'Retail' | 'Wholesale' | 'Contractor'
  buyPrice: number;
  sellPrice: number;
}

export interface ProductRecord {
  id: string;
  code: string;
  barcode: string;
  name: string;
  nickname: string;
  groupName: string; // 'General'
  isService: boolean;
  openingStockQty: number;
  openingStockRate: number;
  minStock: number;
  minSellPrice: number;
  hsnId: string;
  hsnName: string;
  taxPercent: number;
  useIn: ('Sale' | 'Purchase')[];
  units: ProductUnitConfig[];
  prices: ProductPriceTier[];
  buyPrice: number;
  sellPrice: number;
}

// Initial 3 HSN Items (Screenshot 2)
const INITIAL_HSN: HsnDetail[] = [
  { id: 'hsn-1', name: 'SP-UAE', taxPercent: 5.0 },
  { id: 'hsn-2', name: '2517 - Granite Aggregates', taxPercent: 5.0 },
  { id: 'hsn-3', name: '6802 - Monumental Stone', taxPercent: 12.0 },
];

// Initial 12 Master Units (Screenshot 4 & 5)
const INITIAL_UNITS: UnitMaster[] = [
  { id: 'u-1', name: 'BG', description: 'Bag' },
  { id: 'u-2', name: 'BX', description: 'Box' },
  { id: 'u-3', name: 'CFT', description: 'Cubic Foot' },
  { id: 'u-4', name: 'cm', description: 'Centimetre' },
  { id: 'u-5', name: 'CS', description: 'Case' },
  { id: 'u-6', name: 'ft', description: 'Feet' },
  { id: 'u-7', name: 'Gm', description: 'Gram' },
  { id: 'u-8', name: 'Kg', description: 'Kilogram' },
  { id: 'u-9', name: 'Ld', description: 'Load' },
  { id: 'u-10', name: 'Ltr', description: 'Litre' },
  { id: 'u-11', name: 'Ton', description: 'Metric Ton' },
  { id: 'u-12', name: 'Sq Ft', description: 'Square Feet' },
];

// Initial realistic products matching Screenshot 1
const INITIAL_PRODUCTS: ProductRecord[] = [
  {
    id: 'prd-01',
    code: '12MM',
    barcode: '1001201',
    name: '12 Mm',
    nickname: '12MM',
    groupName: 'General',
    isService: false,
    openingStockQty: 450,
    openingStockRate: 32,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 32, sellPrice: 36.5 }],
    buyPrice: 32.0,
    sellPrice: 36.5,
  },
  {
    id: 'prd-02',
    code: '20MM',
    barcode: '1002002',
    name: '20mm Metal',
    nickname: '20MM',
    groupName: 'General',
    isService: false,
    openingStockQty: 850,
    openingStockRate: 35,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 35, sellPrice: 39.5 }],
    buyPrice: 35.0,
    sellPrice: 39.5,
  },
  {
    id: 'prd-03',
    code: '25MM',
    barcode: '1002503',
    name: '25 Mm',
    nickname: '25MM',
    groupName: 'General',
    isService: false,
    openingStockQty: 600,
    openingStockRate: 30,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 30, sellPrice: 34.5 }],
    buyPrice: 30.0,
    sellPrice: 34.5,
  },
  {
    id: 'prd-04',
    code: '40MM',
    barcode: '1004004',
    name: '40 Mm',
    nickname: '40MM',
    groupName: 'General',
    isService: false,
    openingStockQty: 500,
    openingStockRate: 29,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 29, sellPrice: 34.5 }],
    buyPrice: 29.0,
    sellPrice: 34.5,
  },
  {
    id: 'prd-05',
    code: '6MM',
    barcode: '1000605',
    name: '6 MM',
    nickname: '6MM',
    groupName: 'General',
    isService: false,
    openingStockQty: 400,
    openingStockRate: 26,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 26, sellPrice: 30.5 }],
    buyPrice: 26.0,
    sellPrice: 30.5,
  },
  {
    id: 'prd-06',
    code: 'BLDR',
    barcode: '1000006',
    name: 'Boulder',
    nickname: 'BLDR',
    groupName: 'General',
    isService: false,
    openingStockQty: 1200,
    openingStockRate: 22,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 35, sellPrice: 35 }],
    buyPrice: 35.0,
    sellPrice: 35.0,
  },
  {
    id: 'prd-07',
    code: 'DUST',
    barcode: '1000007',
    name: 'Dust',
    nickname: 'M-SAND DUST',
    groupName: 'General',
    isService: false,
    openingStockQty: 950,
    openingStockRate: 24,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 24, sellPrice: 28 }],
    buyPrice: 24.0,
    sellPrice: 28.0,
  },
  {
    id: 'prd-08',
    code: 'GSB',
    barcode: '1000008',
    name: 'GSB',
    nickname: 'GSB MIX',
    groupName: 'General',
    isService: false,
    openingStockQty: 750,
    openingStockRate: 23,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 23, sellPrice: 27 }],
    buyPrice: 23.0,
    sellPrice: 27.0,
  },
  {
    id: 'prd-09',
    code: 'QW',
    barcode: '1000009',
    name: 'Quarry Waste',
    nickname: 'WASTE',
    groupName: 'General',
    isService: false,
    openingStockQty: 2000,
    openingStockRate: 14,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 14, sellPrice: 18.5 }],
    buyPrice: 14.0,
    sellPrice: 18.5,
  },
  {
    id: 'prd-10',
    code: 'SLG',
    barcode: '1000010',
    name: 'Soiling',
    nickname: 'SOILING STONE',
    groupName: 'General',
    isService: false,
    openingStockQty: 1100,
    openingStockRate: 15,
    minStock: 0,
    minSellPrice: 0,
    hsnId: 'hsn-1',
    hsnName: 'SP-UAE',
    taxPercent: 5.0,
    useIn: ['Sale', 'Purchase'],
    units: [{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }],
    prices: [{ category: 'Retail', buyPrice: 15, sellPrice: 18 }],
    buyPrice: 15.0,
    sellPrice: 18.0,
  },
];

export default function ProductsPage() {
  const { toast } = useToast();

  // Top Tabs: 'List' | 'Configs'
  const [activeTab, setActiveTab] = useState<'List' | 'Configs'>('List');

  // Sub-Tabs for Configs: 'HSN' | 'Units' | 'BarcodePrint' (Screenshot 2, 4, 5)
  const [configsSubTab, setConfigsSubTab] = useState<'HSN' | 'Units' | 'BarcodePrint'>('HSN');

  // Master State
  const [products, setProducts] = useState<ProductRecord[]>(INITIAL_PRODUCTS);
  const [hsnList, setHsnList] = useState<HsnDetail[]>(INITIAL_HSN);
  const [unitsMaster, setUnitsMaster] = useState<UnitMaster[]>(INITIAL_UNITS);

  // Search & Filter State (Screenshot 1)
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterHsn, setFilterHsn] = useState<string>('ALL');

  // Pagination for List (Screenshot 1: 1-10 OF 11 RECORDS, [1] [2])
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Pagination for Configs Units (Screenshot 4: 1-10 OF 20 RECORDS)
  const [unitPageSize, setUnitPageSize] = useState<number>(10);
  const [unitCurrentPage, setUnitCurrentPage] = useState<number>(1);
  const [unitSearchQuery, setUnitSearchQuery] = useState('');

  // SHOW DETAILS MODAL
  const [showDetailsProduct, setShowDetailsProduct] = useState<ProductRecord | null>(null);

  // QUICK UPDATE RATE MODAL (High convenience feature for operator!)
  const [quickRateProduct, setQuickRateProduct] = useState<ProductRecord | null>(null);
  const [quickSellRate, setQuickSellRate] = useState('');
  const [quickBuyRate, setQuickBuyRate] = useState('');

  // ADD / EDIT PRODUCT MODAL (Screenshot 3)
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formName, setFormName] = useState('');
  const [formNickname, setFormNickname] = useState('');
  const [formIsService, setFormIsService] = useState(false);
  const [formOpenQty, setFormOpenQty] = useState('0');
  const [formOpenRate, setFormOpenRate] = useState('0');
  const [formMinStock, setFormMinStock] = useState('0');
  const [formMinSellPrice, setFormMinSellPrice] = useState('0');
  const [formHsnId, setFormHsnId] = useState('');
  const [formUseSale, setFormUseSale] = useState(true);
  const [formUsePurchase, setFormUsePurchase] = useState(true);
  const [formUnits, setFormUnits] = useState<ProductUnitConfig[]>([
    { unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true },
  ]);
  const [formPrices, setFormPrices] = useState<ProductPriceTier[]>([
    { category: 'Retail', buyPrice: 30, sellPrice: 35 },
  ]);
  const [formAutoClose, setFormAutoClose] = useState(true);

  // ADD / EDIT HSN MODAL (Screenshot 2)
  const [showHsnModal, setShowHsnModal] = useState(false);
  const [editingHsn, setEditingHsn] = useState<HsnDetail | null>(null);
  const [hsnNameInput, setHsnNameInput] = useState('');
  const [hsnTaxInput, setHsnTaxInput] = useState('5');

  // ADD / EDIT UNIT MODAL (Screenshot 4)
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitMaster | null>(null);
  const [unitNameInput, setUnitNameInput] = useState('');
  const [unitDescInput, setUnitDescInput] = useState('');

  // PRINT BARCODES MODAL STATE (Screenshot Match: media_1789219775073.png)
  const [showPrintBarcodeModal, setShowPrintBarcodeModal] = useState(false);
  const [barcodeSearchQuery, setBarcodeSearchQuery] = useState('');
  const [barcodeStickerData, setBarcodeStickerData] = useState<
    Record<string, { price: string; count: string }>
  >({});
  const [barcodeAutoClose, setBarcodeAutoClose] = useState(true);

  // Initialize barcode data whenever products change
  useEffect(() => {
    setBarcodeStickerData((prev) => {
      const updated = { ...prev };
      products.forEach((p) => {
        if (!updated[p.id]) {
          updated[p.id] = {
            price: String(p.sellPrice),
            count: '',
          };
        }
      });
      return updated;
    });
  }, [products]);

  // Set default HSN
  useEffect(() => {
    if (!formHsnId && hsnList.length > 0) {
      setFormHsnId(hsnList[0].id);
    }
  }, [hsnList, formHsnId]);

  // Keyboard shortcut Alt+S for submit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (showProductModal) {
          handleSaveProduct();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showProductModal,
    formCode,
    formName,
    formNickname,
    formPrices,
    formUnits,
    editingProductId,
  ]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = p.name.toLowerCase().includes(q);
        const matchCode = p.code.toLowerCase().includes(q);
        const matchNick = p.nickname.toLowerCase().includes(q);
        const matchHsn = p.hsnName.toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchNick && !matchHsn) {
          return false;
        }
      }

      if (filterHsn !== 'ALL' && p.hsnId !== filterHsn) {
        return false;
      }

      return true;
    });
  }, [products, searchQuery, filterHsn]);

  // Pagination for Products
  const totalRecords = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedProducts = useMemo(() => {
    return filteredProducts.slice(startIndex, startIndex + pageSize);
  }, [filteredProducts, startIndex, pageSize]);

  // Filtered Master Units for Configs
  const filteredUnits = useMemo(() => {
    if (!unitSearchQuery.trim()) return unitsMaster;
    const q = unitSearchQuery.toLowerCase().trim();
    return unitsMaster.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || u.description.toLowerCase().includes(q)
    );
  }, [unitsMaster, unitSearchQuery]);

  const totalUnitRecords = filteredUnits.length;
  const totalUnitPages = Math.max(1, Math.ceil(totalUnitRecords / unitPageSize));
  const unitStartIndex = (unitCurrentPage - 1) * unitPageSize;
  const paginatedUnits = useMemo(() => {
    return filteredUnits.slice(unitStartIndex, unitStartIndex + unitPageSize);
  }, [filteredUnits, unitStartIndex, unitPageSize]);

  // Reset Filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterHsn('ALL');
    setCurrentPage(1);
    toast('Filters reset to default', 'info');
  };

  // Open Add Product Modal (Screenshot 3)
  const handleOpenAddProduct = () => {
    setEditingProductId(null);
    setFormCode(`PRD-0${products.length + 1}`);
    setFormBarcode(`100${Date.now().toString().slice(-4)}`);
    setFormName('');
    setFormNickname('');
    setFormIsService(false);
    setFormOpenQty('0');
    setFormOpenRate('0');
    setFormMinStock('0');
    setFormMinSellPrice('0');
    setFormHsnId(hsnList[0]?.id || '');
    setFormUseSale(true);
    setFormUsePurchase(true);
    setFormUnits([{ unitId: 'u-3', unitName: 'CFT', relation: 1, isDefault: true }]);
    setFormPrices([{ category: 'Retail', buyPrice: 30, sellPrice: 35 }]);
    setShowProductModal(true);
  };

  // Open Edit Product Modal
  const handleOpenEditProduct = (prod: ProductRecord) => {
    setEditingProductId(prod.id);
    setFormCode(prod.code);
    setFormBarcode(prod.barcode);
    setFormName(prod.name);
    setFormNickname(prod.nickname);
    setFormIsService(prod.isService);
    setFormOpenQty(String(prod.openingStockQty));
    setFormOpenRate(String(prod.openingStockRate));
    setFormMinStock(String(prod.minStock));
    setFormMinSellPrice(String(prod.minSellPrice));
    setFormHsnId(prod.hsnId);
    setFormUseSale(prod.useIn.includes('Sale'));
    setFormUsePurchase(prod.useIn.includes('Purchase'));
    setFormUnits(prod.units);
    setFormPrices(prod.prices);
    setShowProductModal(true);
  };

  // Open Quick Rate Modal
  const handleOpenQuickRate = (prod: ProductRecord) => {
    setQuickRateProduct(prod);
    setQuickSellRate(String(prod.sellPrice));
    setQuickBuyRate(String(prod.buyPrice));
  };

  // Save Quick Rate
  const handleSaveQuickRate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickRateProduct) return;

    const newSell = parseFloat(quickSellRate) || 0;
    const newBuy = parseFloat(quickBuyRate) || 0;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === quickRateProduct.id
          ? {
              ...p,
              sellPrice: newSell,
              buyPrice: newBuy,
              prices: p.prices.map((pr) => ({ ...pr, sellPrice: newSell, buyPrice: newBuy })),
            }
          : p
      )
    );

    toast(`Updated rate for ${quickRateProduct.name}: ₹${newSell}`, 'success');
    setQuickRateProduct(null);
  };

  // Save Product (Screenshot 3)
  const handleSaveProduct = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!formName.trim()) {
      toast('Product Name is required', 'error');
      return;
    }
    if (!formNickname.trim()) {
      toast('Product Nickname is required', 'error');
      return;
    }

    const selectedHsn = hsnList.find((h) => h.id === formHsnId);
    const hsnName = selectedHsn ? selectedHsn.name : 'SP-UAE';
    const taxPercent = selectedHsn ? selectedHsn.taxPercent : 5.0;

    const useInArr: ('Sale' | 'Purchase')[] = [];
    if (formUseSale) useInArr.push('Sale');
    if (formUsePurchase) useInArr.push('Purchase');

    const primaryPrice = formPrices[0] || { category: 'Retail', buyPrice: 0, sellPrice: 0 };

    const newRecord: ProductRecord = {
      id: editingProductId || `prd-${Date.now()}`,
      code: formCode.trim() || `PRD-${Date.now().toString().slice(-4)}`,
      barcode: formBarcode.trim() || `100${Date.now().toString().slice(-4)}`,
      name: formName.trim(),
      nickname: formNickname.trim().toUpperCase(),
      groupName: 'General',
      isService: formIsService,
      openingStockQty: parseFloat(formOpenQty) || 0,
      openingStockRate: parseFloat(formOpenRate) || 0,
      minStock: parseFloat(formMinStock) || 0,
      minSellPrice: parseFloat(formMinSellPrice) || 0,
      hsnId: formHsnId || hsnList[0]?.id || 'hsn-1',
      hsnName,
      taxPercent,
      useIn: useInArr,
      units: formUnits,
      prices: formPrices,
      buyPrice: primaryPrice.buyPrice,
      sellPrice: primaryPrice.sellPrice,
    };

    if (editingProductId) {
      setProducts((prev) => prev.map((p) => (p.id === editingProductId ? newRecord : p)));
      toast(`Product "${newRecord.name}" updated successfully`, 'success');
    } else {
      setProducts((prev) => [newRecord, ...prev]);
      toast(`Product "${newRecord.name}" added successfully`, 'success');
    }

    if (formAutoClose) {
      setShowProductModal(false);
    } else {
      setFormName('');
      setFormNickname('');
      setFormCode(`PRD-0${products.length + 2}`);
    }
  };

  // Delete Product
  const handleDeleteProduct = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete product "${name}"?`)) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      toast(`Product "${name}" deleted`, 'info');
    }
  };

  // Save HSN (Configs - Screenshot 2)
  const handleSaveHsn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hsnNameInput.trim()) {
      toast('HSN code/name is required', 'error');
      return;
    }

    if (editingHsn) {
      setHsnList((prev) =>
        prev.map((h) =>
          h.id === editingHsn.id
            ? { ...h, name: hsnNameInput.trim(), taxPercent: parseFloat(hsnTaxInput) || 0 }
            : h
        )
      );
      toast(`HSN "${hsnNameInput.trim()}" updated`, 'success');
    } else {
      const newHsn: HsnDetail = {
        id: `hsn-${Date.now()}`,
        name: hsnNameInput.trim(),
        taxPercent: parseFloat(hsnTaxInput) || 5.0,
      };
      setHsnList((prev) => [...prev, newHsn]);
      toast(`HSN "${hsnNameInput.trim()}" created`, 'success');
    }

    setShowHsnModal(false);
    setHsnNameInput('');
    setEditingHsn(null);
  };

  // Delete HSN
  const handleDeleteHsn = (id: string, name: string) => {
    if (hsnList.length <= 1) {
      toast('At least one HSN item is required', 'error');
      return;
    }
    if (confirm(`Delete HSN "${name}"?`)) {
      setHsnList((prev) => prev.filter((h) => h.id !== id));
      toast(`HSN "${name}" deleted`, 'info');
    }
  };

  // Save Master Unit (Configs - Screenshot 4)
  const handleSaveUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitNameInput.trim()) {
      toast('Unit symbol/name is required', 'error');
      return;
    }

    if (editingUnit) {
      setUnitsMaster((prev) =>
        prev.map((u) =>
          u.id === editingUnit.id
            ? { ...u, name: unitNameInput.trim(), description: unitDescInput.trim() }
            : u
        )
      );
      toast(`Unit "${unitNameInput.trim()}" updated`, 'success');
    } else {
      const newU: UnitMaster = {
        id: `u-${Date.now()}`,
        name: unitNameInput.trim(),
        description: unitDescInput.trim() || unitNameInput.trim(),
      };
      setUnitsMaster((prev) => [...prev, newU]);
      toast(`Unit "${unitNameInput.trim()}" created`, 'success');
    }

    setShowUnitModal(false);
    setUnitNameInput('');
    setUnitDescInput('');
    setEditingUnit(null);
  };

  // Delete Master Unit
  const handleDeleteUnit = (id: string, name: string) => {
    if (unitsMaster.length <= 1) {
      toast('At least one master unit is required', 'error');
      return;
    }
    if (confirm(`Delete unit "${name}"?`)) {
      setUnitsMaster((prev) => prev.filter((u) => u.id !== id));
      toast(`Unit "${name}" deleted`, 'info');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['#', 'Name', 'Nickname', 'Code', 'Unit', 'HSN', 'Tax %', 'Buy Price', 'Sell Price', 'Min Stock'];
    const rows = filteredProducts.map((p, idx) => [
      idx + 1,
      `"${p.name}"`,
      `"${p.nickname}"`,
      `"${p.code}"`,
      `"${p.units[0]?.unitName || 'CFT'}"`,
      `"${p.hsnName}"`,
      `"${p.taxPercent}%"`,
      `"${p.buyPrice}"`,
      `"${p.sellPrice}"`,
      `"${p.minStock}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Products_Catalog_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Products catalog exported successfully', 'success');
  };

  return (
    <div className="space-y-4 pb-12">
      {/* ========================================================= */}
      {/* 1. TOP BAR: TABS (List | Configs) & + ADD PRODUCT         */}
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

        {/* Right: + ADD PRODUCT and Top Badge */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenAddProduct}
            className="h-9 px-5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] leading-none whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ADD PRODUCT</span>
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-black/[0.04] dark:border-white/[0.06] text-xs font-bold text-zinc-700 dark:text-zinc-300">
            <Boxes className="h-3.5 w-3.5 text-zinc-500" />
            <span className="uppercase text-[10px] tracking-wider">PRODUCTS</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. TAB 1: LIST (PRODUCTS TABLE - Screenshot 1)            */}
      {/* ========================================================= */}
      {activeTab === 'List' && (
        <div className="space-y-3">
          {/* SEARCH PRODUCTS COLLAPSIBLE CARD (Screenshot 1) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-xl shadow-sm">
            <div
              onClick={() => setIsFilterExpanded(!isFilterExpanded)}
              className="p-3 px-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors select-none"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <Search className="h-3.5 w-3.5 text-zinc-400" />
                <span>SEARCH PRODUCTS</span>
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
                    Search Name / Code / Nickname
                  </label>
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="e.g. 20mm, Boulder, Dust..."
                    className="h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Filter by HSN
                  </label>
                  <select
                    value={filterHsn}
                    onChange={(e) => {
                      setFilterHsn(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
                  >
                    <option value="ALL">All HSN Items</option>
                    {hsnList.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.taxPercent}%)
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

              {/* Export Buttons (Screenshot 1: PDF, Excel, Print) */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  title="Export Excel / CSV"
                  className="h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:white font-bold text-xs flex items-center gap-1"
                >
                  <FileSpreadsheet className="h-3 w-3" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print Products"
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

          {/* MAIN PRODUCTS TABLE WITH CATEGORY BANNER (Screenshot 1) */}
          <Card className="overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-3 w-10 text-center">#</th>
                    <th className="py-3 px-4">NAME</th>
                    <th className="py-3 px-3">NICKNAME</th>
                    <th className="py-3 px-3">CODE</th>
                    <th className="py-3 px-3 text-center">UNITS</th>
                    <th className="py-3 px-3 text-center">HSN</th>
                    <th className="py-3 px-3 text-center">TAX</th>
                    <th className="py-3 px-3 text-right">BUY</th>
                    <th className="py-3 px-3 text-right">SELL</th>
                    <th className="py-3 px-3 text-center">MIN-SELL (i)</th>
                    <th className="py-3 px-3 text-center">MIN STOCK</th>
                    <th className="py-3 px-4 text-center w-28">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Category Banner Row */}
                  <tr className="bg-[#FFF0EB] dark:bg-[#FF5A36]/10 border-y border-[#FF5A36]/20">
                    <td colSpan={12} className="py-1.5 px-4 font-bold text-xs text-[#FF5A36] dark:text-[#FFA38C]">
                      📁 General
                    </td>
                  </tr>

                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-12">
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-bold text-sm tracking-wide shadow-sm">
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            <span>NO RESULTS FOUND</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((prod, index) => (
                      <tr
                        key={prod.id}
                        onClick={() => setShowDetailsProduct(prod)}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors group border-b border-black/[0.04] dark:border-white/[0.05]"
                      >
                        {/* Index */}
                        <td className="py-3 px-3 text-center font-mono text-zinc-400 text-[11px]">
                          {startIndex + index + 1}
                        </td>

                        {/* Name + pink marker */}
                        <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="group-hover:underline">{prod.name}</span>
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500" />
                          </div>
                        </td>

                        {/* Nickname */}
                        <td className="py-3 px-3 font-semibold text-zinc-700 dark:text-zinc-300">
                          {prod.nickname}
                        </td>

                        {/* Code */}
                        <td className="py-3 px-3 font-mono font-medium text-zinc-500 text-[11px]">
                          {prod.code}
                        </td>

                        {/* Units Pill (Screenshot 1: CFT ✏️ 🗑️ +) */}
                        <td
                          className="py-3 px-3 text-center whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-cyan-300 dark:border-cyan-700 bg-cyan-50/70 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 font-mono text-[11px] font-bold">
                            <span>{prod.units[0]?.unitName || 'CFT'}</span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditProduct(prod)}
                              className="text-cyan-600 hover:text-cyan-900"
                              title="Edit Units"
                            >
                              <Edit2 className="h-2.5 w-2.5" />
                            </button>
                            <span className="text-cyan-300">|</span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditProduct(prod)}
                              className="text-cyan-600 hover:text-cyan-900"
                              title="Add Unit"
                            >
                              +
                            </button>
                          </div>
                        </td>

                        {/* HSN */}
                        <td className="py-3 px-3 text-center font-mono text-zinc-500 text-[11px]">
                          {prod.hsnName.split(' ')[0]}
                        </td>

                        {/* Tax */}
                        <td className="py-3 px-3 text-center font-mono font-medium text-zinc-600 dark:text-zinc-300">
                          {prod.taxPercent}%
                        </td>

                        {/* Buy Price */}
                        <td className="py-3 px-3 text-right font-mono text-zinc-600 dark:text-zinc-400">
                          {prod.buyPrice > 0 ? prod.buyPrice.toFixed(1) : '—'}
                        </td>

                        {/* Sell Price */}
                        <td className="py-3 px-3 text-right font-mono font-bold text-zinc-950 dark:text-white">
                          ₹{prod.sellPrice.toFixed(1)}
                        </td>

                        {/* Min Sell (i) */}
                        <td className="py-3 px-3 text-center font-mono text-zinc-400 text-[11px]">
                          {prod.minSellPrice > 0 ? `${prod.minSellPrice} (${(prod.minSellPrice * 1.05).toFixed(1)})` : '0 (0)'}
                        </td>

                        {/* Min Stock */}
                        <td className="py-3 px-3 text-center font-mono text-zinc-400 text-[11px]">
                          {prod.minStock}
                        </td>

                        {/* Actions (Screenshot 1: Cyan Edit, Red Delete, Navy Price) */}
                        <td
                          className="py-3 px-4 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center gap-1">
                            {/* Quick Update Rate Button (Super easy for user!) */}
                            <button
                              type="button"
                              onClick={() => handleOpenQuickRate(prod)}
                              className="p-1 rounded-full text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                              title="Quick Update Rate"
                            >
                              <DollarSign className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditProduct(prod)}
                              className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 transition-colors"
                              title="Edit Product"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod.id, prod.name)}
                              className="p-1 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                              title="Delete Product"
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
      {/* 3. TAB 2: CONFIGS (HSN | Units | Barcode Print)           */}
      {/* ========================================================= */}
      {activeTab === 'Configs' && (
        <div className="space-y-4">
          {/* Sub-Nav Bar (Screenshot 2, 4) */}
          <div className="flex items-center gap-1 border-b border-black/[0.06] dark:border-white/[0.08] pb-2">
            <button
              type="button"
              onClick={() => setConfigsSubTab('HSN')}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                configsSubTab === 'HSN'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              HSN
            </button>
            <button
              type="button"
              onClick={() => setConfigsSubTab('Units')}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                configsSubTab === 'Units'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              Units
            </button>
            <button
              type="button"
              onClick={() => setConfigsSubTab('BarcodePrint')}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                configsSubTab === 'BarcodePrint'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              Barcode Print
            </button>
          </div>

          {/* SUB-VIEW 1: HSN (Screenshot 2) */}
          {configsSubTab === 'HSN' && (
            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
                <div className="flex items-center gap-2">
                  <Search className="h-3.5 w-3.5 text-zinc-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    HSN DETAILS
                  </span>
                  <button
                    type="button"
                    onClick={() => toast('Refreshed HSN details', 'info')}
                    className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                    title="Refresh"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingHsn(null);
                    setHsnNameInput('');
                    setHsnTaxInput('5');
                    setShowHsnModal(true);
                  }}
                  className="h-7 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
                >
                  <Plus className="h-3 w-3" />
                  <span>ADD</span>
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-zinc-500 font-medium px-1">
                <span>1-{hsnList.length} OF {hsnList.length} RECORDS</span>
                <span>10 / page</span>
              </div>

              {/* Table (Screenshot 2) */}
              <div className="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                      <th className="py-2.5 px-4 w-12 text-center">#</th>
                      <th className="py-2.5 px-4">NAME</th>
                      <th className="py-2.5 px-4">TAX</th>
                      <th className="py-2.5 px-4 text-center w-28">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                    {hsnList.map((h, index) => (
                      <tr key={h.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors">
                        <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                          {index + 1}
                        </td>
                        <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white">
                          {h.name}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-zinc-800 dark:text-zinc-200">
                          {h.taxPercent.toFixed(2)} %
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingHsn(h);
                                setHsnNameInput(h.name);
                                setHsnTaxInput(String(h.taxPercent));
                                setShowHsnModal(true);
                              }}
                              className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/40"
                              title="Edit HSN"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHsn(h.id, h.name)}
                              className="p-1 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete HSN"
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

          {/* SUB-VIEW 2: UNITS (Screenshot 4 & 5) */}
          {configsSubTab === 'Units' && (
            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
                <div className="flex items-center gap-2">
                  <Search className="h-3.5 w-3.5 text-zinc-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    UNITS
                  </span>
                  <button
                    type="button"
                    onClick={() => toast('Refreshed units', 'info')}
                    className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                    title="Refresh"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingUnit(null);
                    setUnitNameInput('');
                    setUnitDescInput('');
                    setShowUnitModal(true);
                  }}
                  className="h-7 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
                >
                  <Plus className="h-3 w-3" />
                  <span>ADD</span>
                </button>
              </div>

              {/* Table Toolbar & Pagination (Screenshot 4: 1-10 OF 20 RECORDS, [1] [2]) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300 text-[11px]">
                    {unitStartIndex + 1}-{Math.min(unitStartIndex + unitPageSize, totalUnitRecords)} OF {totalUnitRecords} RECORDS
                  </span>
                  <select
                    value={unitPageSize}
                    onChange={(e) => {
                      setUnitPageSize(Number(e.target.value));
                      setUnitCurrentPage(1);
                    }}
                    className="h-7 px-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[11px] font-bold"
                  >
                    <option value={10}>10 / page</option>
                    <option value={20}>20 / page</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      value={unitSearchQuery}
                      onChange={(e) => {
                        setUnitSearchQuery(e.target.value);
                        setUnitCurrentPage(1);
                      }}
                      placeholder="Quicksearch units..."
                      className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-40 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalUnitPages }, (_, i) => i + 1).map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => setUnitCurrentPage(pg)}
                        className={`h-7 w-7 rounded-lg text-xs font-bold transition-all ${
                          unitCurrentPage === pg
                            ? 'bg-[#FF5A36] text-white shadow-sm'
                            : 'border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {pg}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Table (Screenshot 4 & 5) */}
              <div className="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                      <th className="py-2.5 px-4 w-12 text-center">#</th>
                      <th className="py-2.5 px-4">NAME</th>
                      <th className="py-2.5 px-4">DESCRIPTION</th>
                      <th className="py-2.5 px-4 text-center w-28">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                    {paginatedUnits.map((u, index) => (
                      <tr key={u.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors">
                        <td className="py-3 px-4 text-center font-mono text-zinc-400 text-[11px]">
                          {unitStartIndex + index + 1}
                        </td>
                        <td className="py-3 px-4 font-bold font-mono text-zinc-950 dark:text-white">
                          {u.name}
                        </td>
                        <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                          {u.description}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUnit(u);
                                setUnitNameInput(u.name);
                                setUnitDescInput(u.description);
                                setShowUnitModal(true);
                              }}
                              className="p-1 rounded-full text-cyan-600 hover:text-cyan-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/40"
                              title="Edit Unit"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUnit(u.id, u.name)}
                              className="p-1 rounded-full text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete Unit"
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

          {/* SUB-VIEW 3: BARCODE PRINT (Matching Screenshot media_1789219775073.png) */}
          {configsSubTab === 'BarcodePrint' && (
            <Card className="p-4 bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm space-y-4">
              {/* Header Bar matching screenshot background */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
                <div className="flex items-center gap-2">
                  <Search className="h-3.5 w-3.5 text-zinc-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    PRINT BARCODE
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      toast('Refreshed barcode items', 'info');
                    }}
                    className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                    title="Refresh"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPrintBarcodeModal(true)}
                  className="h-8 px-4 rounded-lg bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <Barcode className="h-3.5 w-3.5" />
                  <span>OPEN PRINT BARCODES</span>
                </button>
              </div>

              {/* Quick Summary View before clicking Print */}
              <div className="flex items-center justify-between text-xs text-zinc-500 px-1 font-medium">
                <span>1-{products.length} OF {products.length} PRODUCTS READY FOR BARCODE GENERATION</span>
                <span>Click "Open Print Barcodes" to enter sticker counts</span>
              </div>

              {/* Visual preview grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {products.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setShowPrintBarcodeModal(true)}
                    className="border border-zinc-200 dark:border-zinc-800 p-3 rounded-xl text-center bg-zinc-50/60 dark:bg-zinc-800/40 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition-all group"
                  >
                    <div className="font-bold text-xs text-zinc-900 dark:text-white truncate group-hover:text-[#FF5A36]">
                      {p.name}
                    </div>
                    <div className="my-2 font-mono tracking-widest text-sm font-black bg-white dark:bg-zinc-900 py-1 rounded border border-black/[0.04] dark:border-white/[0.06]">
                      ||| | | |||| |
                    </div>
                    <div className="text-[10px] font-mono text-zinc-400">{p.barcode}</div>
                    <div className="font-bold text-xs text-zinc-900 dark:text-white mt-1">
                      ₹{barcodeStickerData[p.id]?.price || p.sellPrice} / {p.units[0]?.unitName || 'CFT'}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. MODAL: PRINT BARCODES (Exact Match media_1789219775073.png) */}
      {/* ========================================================= */}
      {showPrintBarcodeModal && (
        <Modal
          isOpen={showPrintBarcodeModal}
          onClose={() => setShowPrintBarcodeModal(false)}
          title="PRINT BARCODES"
        >
          <div className="space-y-3 pt-1">
            {/* Counter Bar */}
            <div className="flex items-center justify-between text-xs text-zinc-500 font-bold px-1">
              <span className="text-zinc-700 dark:text-zinc-300">
                1-{products.length} OF {products.length} RECORDS
              </span>
              <span className="text-[11px] font-normal text-zinc-400">
                Enter sticker count for items to print
              </span>
            </div>

            {/* Scrollable Table matching screenshot */}
            <div className="max-h-[55vh] overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-800/90 z-10">
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3 w-28">Price</th>
                    <th className="py-2.5 px-3 w-28">Sticker Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                  {products.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40">
                      <td className="py-2 px-3 text-center font-mono text-zinc-400 text-[11px]">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-semibold text-zinc-900 dark:text-white text-xs">
                        {p.name}
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="any"
                          value={barcodeStickerData[p.id]?.price ?? p.sellPrice}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBarcodeStickerData((prev) => ({
                              ...prev,
                              [p.id]: {
                                ...(prev[p.id] || { count: '' }),
                                price: val,
                              },
                            }));
                          }}
                          className="w-full h-8 px-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-white dark:bg-zinc-900 text-xs font-mono font-bold text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#FF5A36]"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={barcodeStickerData[p.id]?.count ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBarcodeStickerData((prev) => ({
                              ...prev,
                              [p.id]: {
                                ...(prev[p.id] || { price: String(p.sellPrice) }),
                                count: val,
                              },
                            }));
                          }}
                          className="w-full h-8 px-2.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-zinc-900"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Modal Footer (Screenshot Match: [x] Auto Close & Green Print button) */}
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300 select-none">
                <input
                  type="checkbox"
                  checked={barcodeAutoClose}
                  onChange={(e) => setBarcodeAutoClose(e.target.checked)}
                  className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
                />
                <span>Auto Close</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  window.print();
                  toast('Barcode stickers sent to printer', 'success');
                  if (barcodeAutoClose) {
                    setShowPrintBarcodeModal(false);
                  }
                }}
                className="h-8 px-5 rounded-md bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 4. MODAL: SHOW PRODUCT DETAILS                            */}
      {/* ========================================================= */}
      {showDetailsProduct && (
        <Modal
          isOpen={!!showDetailsProduct}
          onClose={() => setShowDetailsProduct(null)}
          title={`Product: ${showDetailsProduct.name}`}
        >
          <div className="space-y-4 pt-1">
            <div className="flex flex-col items-center justify-center">
              <span className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] text-white font-bold text-xs shadow-sm tracking-wide">
                {showDetailsProduct.name} ({showDetailsProduct.nickname})
              </span>
              <div className="text-[10px] text-zinc-400 font-mono mt-1">
                HSN: <strong className="text-zinc-700 dark:text-zinc-300">{showDetailsProduct.hsnName} ({showDetailsProduct.taxPercent}%)</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Selling Price</span>
                  <span className="font-mono font-bold text-zinc-950 dark:text-white text-xs">
                    ₹{showDetailsProduct.sellPrice.toFixed(2)}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Buying Price</span>
                  <span className="font-mono font-bold text-zinc-950 dark:text-white text-xs">
                    ₹{showDetailsProduct.buyPrice.toFixed(2)}
                  </span>
                </div>
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Primary Unit</span>
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-cyan-100 text-cyan-800 text-[11px]">
                    {showDetailsProduct.units[0]?.unitName || 'CFT'}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-sm p-3 divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <div className="pb-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Code</span>
                  <span className="font-mono font-bold text-zinc-900 dark:text-white text-[11px]">
                    {showDetailsProduct.code}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Barcode</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 text-[11px]">
                    {showDetailsProduct.barcode}
                  </span>
                </div>
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 font-medium">Opening Stock</span>
                  <span className="font-mono font-bold text-zinc-900 dark:text-white text-[11px]">
                    {showDetailsProduct.openingStockQty} {showDetailsProduct.units[0]?.unitName || 'CFT'}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <Button
                type="button"
                onClick={() => {
                  setShowDetailsProduct(null);
                  handleOpenQuickRate(showDetailsProduct);
                }}
                className="h-8 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Quick Update Price
              </Button>

              <button
                type="button"
                onClick={() => setShowDetailsProduct(null)}
                className="h-8 px-5 rounded-md text-xs font-semibold bg-slate-700 hover:bg-slate-800 text-white transition-colors shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL: QUICK UPDATE RATE (Super Easy for Operator)      */}
      {/* ========================================================= */}
      {quickRateProduct && (
        <Modal
          isOpen={!!quickRateProduct}
          onClose={() => setQuickRateProduct(null)}
          title={`Quick Update Rate: ${quickRateProduct.name}`}
        >
          <form onSubmit={handleSaveQuickRate} className="space-y-4">
            <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-black/[0.06] dark:border-white/[0.06] text-xs">
              <div className="font-bold text-zinc-900 dark:text-white">{quickRateProduct.name}</div>
              <div className="text-[11px] text-zinc-500">
                Current Unit: <strong className="font-mono">{quickRateProduct.units[0]?.unitName || 'CFT'}</strong> • HSN: {quickRateProduct.hsnName} ({quickRateProduct.taxPercent}%)
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Selling Rate (₹) *
                </label>
                <Input
                  type="number"
                  step="any"
                  value={quickSellRate}
                  onChange={(e) => setQuickSellRate(e.target.value)}
                  required
                  autoFocus
                  className="h-10 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Buying Rate (₹)
                </label>
                <Input
                  type="number"
                  step="any"
                  value={quickBuyRate}
                  onChange={(e) => setQuickBuyRate(e.target.value)}
                  className="h-10 text-sm font-mono font-bold"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuickRateProduct(null)}
                className="h-8 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
              >
                Save Rate
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* 6. MODAL: ADD / EDIT PRODUCT (Screenshot 3 Exact Match)   */}
      {/* ========================================================= */}
      <Modal
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        title={editingProductId ? `Edit Product: ${formName}` : 'ADD PRODUCT'}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4 max-h-[82vh] overflow-y-auto pr-1">
          {/* Row 1: Code, Barcode, Name *, Nickname * (Screenshot 3) */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Code:
              </label>
              <Input
                value={formCode}
                onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                placeholder="PRD-01"
                className="h-9 text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Barcode:
              </label>
              <Input
                value={formBarcode}
                onChange={(e) => setFormBarcode(e.target.value)}
                placeholder="1002030"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Name: <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="20mm Metal"
                required
                autoFocus
                className="h-9 text-xs font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Nickname: <span className="text-rose-600 font-bold">*</span>
              </label>
              <Input
                value={formNickname}
                onChange={(e) => setFormNickname(e.target.value.toUpperCase())}
                placeholder="20MM"
                required
                className="h-9 text-xs font-bold"
              />
            </div>
          </div>

          {/* Row 2: Is Service, Opening Stock (Qty & Rate), Min Stock, Min Sell Price (Screenshot 3) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-2 flex flex-col justify-center">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1 whitespace-nowrap">
                Is Service
              </label>
              <label className="flex items-center gap-1.5 h-9 cursor-pointer text-xs font-medium text-zinc-800 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={formIsService}
                  onChange={(e) => setFormIsService(e.target.checked)}
                  className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
                />
                <span>Yes</span>
              </label>
            </div>

            <div className="sm:col-span-4">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Opening Stock (iRate):
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  value={formOpenQty}
                  onChange={(e) => setFormOpenQty(e.target.value)}
                  placeholder="Quantity"
                  className="h-9 text-xs font-mono"
                />
                <Input
                  type="number"
                  value={formOpenRate}
                  onChange={(e) => setFormOpenRate(e.target.value)}
                  placeholder="iRate"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Min Stock:
              </label>
              <Input
                type="number"
                value={formMinStock}
                onChange={(e) => setFormMinStock(e.target.value)}
                placeholder="0"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1 whitespace-nowrap">
                Min Sell-(i)Price:
              </label>
              <Input
                type="number"
                value={formMinSellPrice}
                onChange={(e) => setFormMinSellPrice(e.target.value)}
                placeholder="0"
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          {/* Row 3: HSN Code & Use In (Screenshot 3) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                HSN Code
              </label>
              <select
                value={formHsnId}
                onChange={(e) => setFormHsnId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium focus:outline-none"
              >
                <option value="">Select HSN</option>
                {hsnList.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.taxPercent}%)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Use In
              </label>
              <div className="flex items-center gap-2 h-9">
                <button
                  type="button"
                  onClick={() => setFormUseSale(!formUseSale)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 ${
                    formUseSale
                      ? 'bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FFA38C] border border-[#FF5A36]/30'
                      : 'bg-zinc-100 text-zinc-400 border border-zinc-200 line-through'
                  }`}
                >
                  <span>Sale</span>
                  {formUseSale ? <X className="h-3 w-3" /> : '+'}
                </button>

                <button
                  type="button"
                  onClick={() => setFormUsePurchase(!formUsePurchase)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 ${
                    formUsePurchase
                      ? 'bg-[#FFF0EB] text-[#FF5A36] dark:bg-[#FF5A36]/20 dark:text-[#FFA38C] border border-[#FF5A36]/30'
                      : 'bg-zinc-100 text-zinc-400 border border-zinc-200 line-through'
                  }`}
                >
                  <span>Purchase</span>
                  {formUsePurchase ? <X className="h-3 w-3" /> : '+'}
                </button>
              </div>
            </div>
          </div>

          {/* Section: ADD UNITS */}
          <div className="border border-black/[0.08] dark:border-white/[0.08] rounded-xl overflow-hidden">
            <div className="bg-[#FFF0EB] dark:bg-[#FF5A36]/10 px-3.5 py-2 border-b border-[#FF5A36]/20 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF5A36] dark:text-[#FFA38C]">
                <Boxes className="h-3.5 w-3.5 text-[#FF5A36]" />
                <span>ADD UNITS</span>
              </div>
            </div>

            <div className="p-3 overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider border-b border-zinc-100 dark:border-zinc-800">
                    <th className="py-2 px-2 w-8 text-center">#</th>
                    <th className="py-2 px-3">UNIT</th>
                    <th className="py-2 px-3">RELATION</th>
                    <th className="py-2 px-3 text-center">DEFAULT</th>
                  </tr>
                </thead>
                <tbody>
                  {formUnits.map((u, idx) => (
                    <tr key={idx} className="border-b border-zinc-50 dark:border-zinc-800/40">
                      <td className="py-2 px-2 text-center font-mono text-zinc-400 text-[11px]">{idx + 1}</td>
                      <td className="py-2 px-3">
                        <select
                          value={u.unitId}
                          onChange={(e) => {
                            const found = unitsMaster.find((um) => um.id === e.target.value);
                            setFormUnits((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, unitId: e.target.value, unitName: found?.name || 'CFT' }
                                  : item
                              )
                            );
                          }}
                          className="h-8 px-2 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold"
                        >
                          {unitsMaster.map((um) => (
                            <option key={um.id} value={um.id}>
                              {um.name} - {um.description}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <Input
                          type="number"
                          value={u.relation}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 1;
                            setFormUnits((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, relation: val } : item))
                            );
                          }}
                          className="h-8 text-xs font-mono w-24"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className="font-bold text-emerald-600 text-xs">Yes</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section: ADD PRICES */}
          <div className="border border-black/[0.08] dark:border-white/[0.08] rounded-xl overflow-hidden">
            <div className="bg-[#FFF0EB] dark:bg-[#FF5A36]/10 px-3.5 py-2 border-b border-[#FF5A36]/20 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF5A36] dark:text-[#FFA38C]">
                <Tag className="h-3.5 w-3.5 text-[#FF5A36]" />
                <span>ADD PRICES</span>
              </div>
            </div>

            <div className="p-3 overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider border-b border-zinc-100 dark:border-zinc-800">
                    <th className="py-2 px-2 w-10 text-center">#</th>
                    <th className="py-2 px-3">PRICE CATEGORY</th>
                    <th className="py-2 px-3">IBUY (TAX INCLUDED)</th>
                    <th className="py-2 px-3">ISEL (TAX INCLUDED)</th>
                  </tr>
                </thead>
                <tbody>
                  {formPrices.map((pr, idx) => (
                    <tr key={idx} className="border-b border-zinc-50 dark:border-zinc-800/40">
                      <td className="py-2 px-2 text-center font-mono text-zinc-400 text-[11px]">{idx + 1}</td>
                      <td className="py-2 px-3">
                        <Input
                          value={pr.category}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormPrices((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, category: val } : item))
                            );
                          }}
                          className="h-8 text-xs font-semibold"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <Input
                          type="number"
                          step="any"
                          value={pr.buyPrice}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setFormPrices((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, buyPrice: val } : item))
                            );
                          }}
                          placeholder="Tax Included Price"
                          className="h-8 text-xs font-mono"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <Input
                          type="number"
                          step="any"
                          value={pr.sellPrice}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setFormPrices((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, sellPrice: val } : item))
                            );
                          }}
                          placeholder="Tax Included Price"
                          className="h-8 text-xs font-mono font-bold"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Modal Footer: Auto Close checkbox, SAVE Alt+s (Screenshot 3) */}
          <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={formAutoClose}
                onChange={(e) => setFormAutoClose(e.target.checked)}
                className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-zinc-300"
              />
              <span>Auto Close</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toast('Barcode scanner ready', 'info')}
                className="h-9 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 flex items-center gap-1 text-xs"
                title="Barcode Scanner"
              >
                <Barcode className="h-4 w-4" />
              </button>

              <button
                type="submit"
                className="h-9 px-5 rounded-full bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02]"
              >
                <Check className="h-4 w-4" />
                <span>SAVE</span>
                <kbd className="text-[10px] uppercase font-mono px-1 py-0.2 rounded bg-black/20 text-white ml-0.5">
                  Alt+s
                </kbd>
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 7. MODAL: ADD / EDIT HSN (Screenshot 2)                   */}
      {/* ========================================================= */}
      <Modal
        isOpen={showHsnModal}
        onClose={() => setShowHsnModal(false)}
        title={editingHsn ? 'Edit HSN Details' : 'ADD HSN'}
      >
        <form onSubmit={handleSaveHsn} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              HSN Name / Code *
            </label>
            <Input
              value={hsnNameInput}
              onChange={(e) => setHsnNameInput(e.target.value)}
              placeholder="e.g. SP-UAE or 2517"
              required
              autoFocus
              className="h-9 text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              Tax Percentage (%) *
            </label>
            <Input
              type="number"
              step="any"
              value={hsnTaxInput}
              onChange={(e) => setHsnTaxInput(e.target.value)}
              placeholder="5.00"
              required
              className="h-9 text-xs font-mono font-bold"
            />
          </div>

          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowHsnModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
            >
              Save HSN
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================= */}
      {/* 8. MODAL: ADD / EDIT UNIT (Screenshot 4)                  */}
      {/* ========================================================= */}
      <Modal
        isOpen={showUnitModal}
        onClose={() => setShowUnitModal(false)}
        title={editingUnit ? 'Edit Unit' : 'ADD UNIT'}
      >
        <form onSubmit={handleSaveUnit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              Unit Symbol / Name *
            </label>
            <Input
              value={unitNameInput}
              onChange={(e) => setUnitNameInput(e.target.value)}
              placeholder="e.g. CFT, Ton, Kg"
              required
              autoFocus
              className="h-9 text-xs font-bold font-mono"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              Description *
            </label>
            <Input
              value={unitDescInput}
              onChange={(e) => setUnitDescInput(e.target.value)}
              placeholder="e.g. Cubic Foot, Metric Ton"
              required
              className="h-9 text-xs"
            />
          </div>

          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowUnitModal(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 px-5 text-xs font-bold bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 border-0 transition-all hover:scale-[1.02] rounded-full inline-flex items-center justify-center"
            >
              Save Unit
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
