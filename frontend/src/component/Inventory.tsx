import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Package,
  Plus,
  Search,
  History,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
  Loader2,
  SlidersHorizontal,
  RotateCcw,
  Calendar,
  TrendingUp,
  TrendingDown,
  Minus,
  Pencil
} from 'lucide-react';
import './Inventory.css';
import { fetchCategoriesAndItems, addCategory, addItem, updateInventoryItem, addIncomingInventory, addOutgoingInventory, fetchAllIncomingInventory, fetchAllOutgoingInventory, fetchOutgoingInventoryByType } from '../apiConfig';

// Type definitions
export interface InventoryItem {
  id: number;
  dateLastPurchased: string;
  expiryDate?: string | null;
  name: string;
  category: string;
  unit: string; // gm, kg, litre, piece, etc.
  stock: number;
  isActive: boolean;
  amount: number;
  image?: string;
  unitRateDisplay?: string; // e.g. "₹79.00/kg"
  unitRateValue?: number;
  standardUnit?: string;
  prevUnitRateValue?: number | null;
  priceDiff?: number | null;
  pricePercentChange?: number | null;
  priceTrend?: 'increased' | 'decreased' | 'unchanged' | 'none';
}

export interface SaleTransaction {
  id: number;
  itemId: number;
  itemName?: string;
  categoryName?: string;
  date: string; // yyyy-mm-dd
  unitValue: number; // e.g. 15
  unitType: string; // e.g. "kg"
  amount: number; // revenue generated in ₹
  image?: string;
  type?: 'sold' | 'expired' | 'family eaten' | 'wastage';
}

export interface IncomingTransaction {
  id: number;
  itemId: number;
  date: string; // yyyy-mm-dd
  unitValue: number;
  unitType: string;
  amount: number;
  expiryDate?: string | null;
}

export const calculateStandardUnitRate = (unitVal: number, unitType: string, txAmount: number) => {
  const t = (unitType || '').toLowerCase().trim();
  if (unitVal <= 0 || txAmount <= 0) {
    return { rate: 0, stdUnit: t || 'unit', display: '₹0.00' };
  }
  if (t === 'gm' || t === 'gram' || t === 'grams') {
    const kgVal = unitVal / 1000;
    const rate = txAmount / kgVal;
    return { rate, stdUnit: 'kg', display: `₹${rate.toFixed(2)}/kg` };
  }
  if (t === 'kg' || t === 'kilogram' || t === 'kgs') {
    const rate = txAmount / unitVal;
    return { rate, stdUnit: 'kg', display: `₹${rate.toFixed(2)}/kg` };
  }
  if (t === 'ml' || t === 'millilitre' || t === 'milliliter') {
    const litreVal = unitVal / 1000;
    const rate = txAmount / litreVal;
    return { rate, stdUnit: 'litre', display: `₹${rate.toFixed(2)}/litre` };
  }
  if (t === 'litre' || t === 'liter' || t === 'l' || t === 'litres' || t === 'liters') {
    const rate = txAmount / unitVal;
    return { rate, stdUnit: 'litre', display: `₹${rate.toFixed(2)}/litre` };
  }
  if (t === 'piece' || t === 'peice' || t === 'pc' || t === 'pcs' || t === 'packet' || t === 'pkt' || t === 'box' || t === 'count') {
    const rate = txAmount / unitVal;
    const label = (t === 'peice' || t === 'pc' || t === 'pcs') ? 'piece' : t;
    return { rate, stdUnit: label, display: `₹${rate.toFixed(2)}/${label}` };
  }
  const rate = txAmount / unitVal;
  return { rate, stdUnit: t, display: `₹${rate.toFixed(2)}/${t}` };
};

export default function Inventory() {
  const [showToast, setShowToast] = useState<string | null>(null);

  // Core Data States
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [selectedLookupItem, setSelectedLookupItem] = useState<InventoryItem | null>(null);
  const [isLookupDropdownOpen, setIsLookupDropdownOpen] = useState<boolean>(false);
  const [isCarouselPaused, setIsCarouselPaused] = useState<boolean>(false);
  const [analysisSearch, setAnalysisSearch] = useState<string>('');
  const [isAnalysisDropdownOpen, setIsAnalysisDropdownOpen] = useState<boolean>(false);
  const [salesTransactions, setSalesTransactions] = useState<SaleTransaction[]>([]);
  const [incomingTransactions, setIncomingTransactions] = useState<IncomingTransaction[]>([]);

  // Tab States
  const [activeTab, setActiveTab] = useState<'current' | 'wastage' | 'family eaten' | 'sold' | 'expired'>('current');
  const [tabTransactions, setTabTransactions] = useState<SaleTransaction[]>([]);
  const [isTabLoading, setIsTabLoading] = useState<boolean>(false);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [priceTrendFilter, setPriceTrendFilter] = useState<'ALL' | 'INCREASED' | 'DECREASED' | 'UNCHANGED'>('ALL');
  const [tableFromDate, setTableFromDate] = useState<string>('');
  const [tableToDate, setTableToDate] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Filter Modal State
  const [isFilterModalOpen, setIsFilterModalOpen] = useState<boolean>(false);
  const [tempCategoryFilter, setTempCategoryFilter] = useState<string>('All');
  const [tempPriceTrendFilter, setTempPriceTrendFilter] = useState<'ALL' | 'INCREASED' | 'DECREASED' | 'UNCHANGED'>('ALL');
  const [tempFromDate, setTempFromDate] = useState<string>('');
  const [tempToDate, setTempToDate] = useState<string>('');

  // Database Categories & Items
  const [dbCategories, setDbCategories] = useState<any[]>([]);

  // Add Inventory State
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [categoriesList, setCategoriesList] = useState<string[]>([]);
  const [formCategory, setFormCategory] = useState<string>('');
  const [formItemName, setFormItemName] = useState<string>('');
  const [formUnitValue, setFormUnitValue] = useState<string>('');
  const [formUnitType, setFormUnitType] = useState<string>('kg');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formHasExpiry, setFormHasExpiry] = useState<boolean>(false);
  const [formExpiryDate, setFormExpiryDate] = useState<string>('');

  // Add Inventory Custom Fields
  const [isAddingCustomCategory, setIsAddingCustomCategory] = useState<boolean>(false);
  const [customCategoryInput, setCustomCategoryInput] = useState<string>('');
  const [isAddingCustomItem, setIsAddingCustomItem] = useState<boolean>(false);
  const [customItemInput, setCustomItemInput] = useState<string>('');

  // Sold Inventory Modal State
  const [isSoldModalOpen, setIsSoldModalOpen] = useState<boolean>(false);
  const [soldCategory, setSoldCategory] = useState<string>('');
  const [soldItemName, setSoldItemName] = useState<string>('');
  const [soldUnitValue, setSoldUnitValue] = useState<string>('');
  const [soldUnitType, setSoldUnitType] = useState<string>('kg');
  const [soldAmount, setSoldAmount] = useState<string>('');



  // Image upload states
  const [formImage, setFormImage] = useState<string>('');
  const [soldImage, setSoldImage] = useState<string>('');
  const [formImageFile, setFormImageFile] = useState<File | null>(null);
  const [soldImageFile, setSoldImageFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Sold modal options states (sold, expired, family eaten, wastage)
  const [soldType, setSoldType] = useState<'sold' | 'expired' | 'family eaten' | 'wastage'>('sold');
  const [soldCurrentStock, setSoldCurrentStock] = useState<string>('');
  const [soldKitchenStock, setSoldKitchenStock] = useState<string>('');

  // Add Inventory Custom Date States
  const [formUseCustomDate, setFormUseCustomDate] = useState<boolean>(false);
  const [formCustomDate, setFormCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Sold Inventory Custom Date States
  const [soldUseCustomDate, setSoldUseCustomDate] = useState<boolean>(false);
  const [soldCustomDate, setSoldCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Sales History Modal State
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [historyDateFilter, setHistoryDateFilter] = useState<string>('all'); // all, today, week, month, year, custom
  const [historyFromDate, setHistoryFromDate] = useState<string>('');
  const [historyToDate, setHistoryToDate] = useState<string>('');

  // Incoming Transactions and History Tab States
  const [historyTab, setHistoryTab] = useState<'incoming' | 'sales'>('incoming');

  // Edit Item Modal States
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [editItemName, setEditItemName] = useState<string>('');
  const [editItemImage, setEditItemImage] = useState<string>('');
  const [editItemImageFile, setEditItemImageFile] = useState<File | null>(null);
  const [isUpdatingItem, setIsUpdatingItem] = useState<boolean>(false);

  // Refs for Dropdowns
  const lookupDropdownRef = useRef<HTMLDivElement>(null);
  const analysisDropdownRef = useRef<HTMLDivElement>(null);

  // Toast Helper
  const triggerToast = (message: string) => {
    setShowToast(message);
    setTimeout(() => {
      setShowToast(null);
    }, 3000);
  };

  // Image Upload handler
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'add' | 'sold') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        triggerToast('Image file is too large (max 2MB)!');
        return;
      }
      if (type === 'add') {
        setFormImageFile(file);
      } else {
        setSoldImageFile(file);
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === 'add') {
          setFormImage(reader.result as string);
        } else {
          setSoldImage(reader.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Initialize stock lookup and analysis selected item
  useEffect(() => {
    if (inventoryItems.length > 0 && !selectedLookupItem) {
      setSelectedLookupItem(inventoryItems[0]);
    }
  }, [inventoryItems, selectedLookupItem]);

  // Auto-rotate selected item in both cards (carousel)
  useEffect(() => {
    if (inventoryItems.length === 0 || isLookupDropdownOpen || isAnalysisDropdownOpen || isCarouselPaused) {
      return;
    }

    const interval = setInterval(() => {
      setSelectedLookupItem(prev => {
        if (!prev) return inventoryItems[0];
        const currentIndex = inventoryItems.findIndex(i => i.id === prev.id);
        const nextIndex = (currentIndex + 1) % inventoryItems.length;
        return inventoryItems[nextIndex];
      });
    }, 3000); // Rotate every 3 seconds

    return () => clearInterval(interval);
  }, [inventoryItems, isLookupDropdownOpen, isAnalysisDropdownOpen, isCarouselPaused]);

  // Click outside listener for lookup & analysis dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (lookupDropdownRef.current && !lookupDropdownRef.current.contains(event.target as Node)) {
        setIsLookupDropdownOpen(false);
      }
      if (analysisDropdownRef.current && !analysisDropdownRef.current.contains(event.target as Node)) {
        setIsAnalysisDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Fetch transactions of a specific type when activeTab is a transaction tab
  useEffect(() => {
    if (activeTab === 'current') {
      setTabTransactions([]);
      return;
    }

    const loadTabTransactions = async () => {
      setIsTabLoading(true);
      try {
        const typeParam = activeTab === 'family eaten' ? 'family_eaten' : activeTab;
        const data = await fetchOutgoingInventoryByType(typeParam);
        const mapped: SaleTransaction[] = data.map((tx: any) => ({
          id: tx.id,
          itemId: tx.itemId,
          itemName: tx.itemName,
          categoryName: tx.categoryName,
          date: tx.timestamp.split('T')[0],
          unitValue: tx.unitSize,
          unitType: tx.unitType.toLowerCase(),
          amount: tx.amount,
          image: tx.imageUrl || undefined,
          type: tx.transactionType.toLowerCase().replace('_', ' ') as any
        }));
        setTabTransactions(mapped);
      } catch (err: any) {
        // Fallback: Filter locally from salesTransactions if backend is not restarted yet or API fails
        const localFiltered = salesTransactions.filter(tx => tx.type === activeTab);
        setTabTransactions(localFiltered);
      } finally {
        setIsTabLoading(false);
      }
    };

    loadTabTransactions();
  }, [activeTab, salesTransactions]);

  // Reset page number on search/filter/tab update
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategoryFilter, activeTab, tableFromDate, tableToDate, priceTrendFilter]);

  // Load all categories, items, and compute real stock from database transactions
  const loadInventoryData = async () => {
    try {
      const dbCats = await fetchCategoriesAndItems();
      setDbCategories(dbCats);
      
      const names = dbCats.map((cat: any) => cat.name);
      setCategoriesList(names);

      // Fetch transactions
      const incomingTxs = await fetchAllIncomingInventory();
      const outgoingTxs = await fetchAllOutgoingInventory();

      // Map incomingTxs to IncomingTransaction format
      const localIncoming: IncomingTransaction[] = incomingTxs.map((tx: any) => ({
        id: tx.id,
        itemId: tx.itemId,
        date: tx.timestamp ? tx.timestamp.split('T')[0] : '',
        unitValue: tx.unitSize,
        unitType: tx.unitType ? tx.unitType.toLowerCase() : '',
        amount: tx.amount,
        expiryDate: tx.expiryDate ? String(tx.expiryDate).split('T')[0] : null
      }));
      setIncomingTransactions(localIncoming);

      // Map outgoingTxs to SaleTransaction format
      const localSales: SaleTransaction[] = outgoingTxs.map((tx: any) => ({
        id: tx.id,
        itemId: tx.itemId,
        itemName: tx.itemName,
        categoryName: tx.categoryName,
        date: tx.timestamp ? tx.timestamp.split('T')[0] : '',
        unitValue: tx.unitSize,
        unitType: tx.unitType ? tx.unitType.toLowerCase() : '',
        amount: tx.amount,
        image: tx.imageUrl || undefined,
        type: tx.transactionType.toLowerCase().replace('_', ' ') as any
      }));
      setSalesTransactions(localSales);

      // Compute inventory items stock dynamically
      const computedItems: InventoryItem[] = [];
      dbCats.forEach((cat: any) => {
        cat.items.forEach((item: any) => {
          const itemIncoming = incomingTxs.filter((tx: any) => tx.itemId === item.id);
          const itemOutgoing = outgoingTxs.filter((tx: any) => tx.itemId === item.id);

          const convertToBase = (value: number, type: string) => {
            const normalizedType = type.toLowerCase().trim();
            if (normalizedType === 'kg' || normalizedType === 'kilogram') return { baseValue: value * 1000, category: 'mass' };
            if (normalizedType === 'gm' || normalizedType === 'g' || normalizedType === 'gram') return { baseValue: value, category: 'mass' };
            if (normalizedType === 'litre' || normalizedType === 'liter' || normalizedType === 'l') return { baseValue: value * 1000, category: 'volume' };
            if (normalizedType === 'ml' || normalizedType === 'millilitre') return { baseValue: value, category: 'volume' };
            if (normalizedType === 'piece' || normalizedType === 'peice' || normalizedType === 'pc' || normalizedType === 'pcs') return { baseValue: value, category: 'count' };
            return { baseValue: value, category: 'unknown' };
          };

          const totalIncomingBase = itemIncoming.reduce((sum: number, tx: any) => sum + convertToBase(tx.unitSize, tx.unitType).baseValue, 0);
          const totalOutgoingBase = itemOutgoing.reduce((sum: number, tx: any) => sum + convertToBase(tx.unitSize, tx.unitType).baseValue, 0);
          const remainingBase = totalIncomingBase - totalOutgoingBase;

          let dateLastPurchased = item.createdAt ? item.createdAt.split('T')[0] : new Date().toISOString().split('T')[0];
          let expiryDate: string | null = item.expiryDate ? String(item.expiryDate).split('T')[0] : null;
          let unit = '0 kg';
          let amount = 0.0;
          let image: string | undefined = item.imageUrl || undefined;
          let stock = 0;
          let unitRateDisplay = '-';
          let unitRateValue = 0;
          let standardUnit = '';
          let prevUnitRateValue: number | null = null;
          let priceDiff: number | null = null;
          let pricePercentChange: number | null = null;
          let priceTrend: 'increased' | 'decreased' | 'unchanged' | 'none' = 'none';

          if (itemIncoming.length > 0) {
            // Sort by ID to get the latest transaction details
            const sortedIncoming = [...itemIncoming].sort((a: any, b: any) => b.id - a.id);
            const latest = sortedIncoming[0];
            dateLastPurchased = latest.timestamp.split('T')[0];
            if (latest.expiryDate) {
              expiryDate = String(latest.expiryDate).split('T')[0];
            }
            amount = latest.amount;
            image = item.imageUrl || latest.imageUrl || undefined;

            const latestUnitType = latest.unitType.toLowerCase();
            const latestUnitSize = latest.unitSize;

            if (latestUnitType === 'kg') {
              const remainingVal = remainingBase / 1000;
              unit = `${remainingVal} kg`;
              stock = latestUnitSize > 0 ? remainingBase / (latestUnitSize * 1000) : 0;
            } else if (latestUnitType === 'gm') {
              unit = `${remainingBase} gm`;
              stock = latestUnitSize > 0 ? remainingBase / latestUnitSize : 0;
            } else if (latestUnitType === 'litre' || latestUnitType === 'liter' || latestUnitType === 'l') {
              const remainingVal = remainingBase / 1000;
              unit = `${remainingVal} litre`;
              stock = latestUnitSize > 0 ? remainingBase / (latestUnitSize * 1000) : 0;
            } else if (latestUnitType === 'ml' || latestUnitType === 'millilitre') {
              unit = `${remainingBase} ml`;
              stock = latestUnitSize > 0 ? remainingBase / latestUnitSize : 0;
            } else if (latestUnitType === 'piece' || latestUnitType === 'peice') {
              unit = `${remainingBase} piece`;
              stock = latestUnitSize > 0 ? remainingBase / latestUnitSize : 0;
            } else {
              unit = `${remainingBase} ${latestUnitType}`;
              stock = latestUnitSize > 0 ? remainingBase / latestUnitSize : 0;
            }

            // Calculate Unit Rate for latest purchase
            const latestRateInfo = calculateStandardUnitRate(latest.unitSize, latest.unitType, latest.amount);
            unitRateDisplay = latestRateInfo.display;
            unitRateValue = latestRateInfo.rate;
            standardUnit = latestRateInfo.stdUnit;

            // Calculate Price Trend by comparing with previous incoming purchase
            if (sortedIncoming.length > 1) {
              const prev = sortedIncoming[1];
              const prevRateInfo = calculateStandardUnitRate(prev.unitSize, prev.unitType, prev.amount);
              prevUnitRateValue = prevRateInfo.rate;

              if (prevRateInfo.rate > 0 && latestRateInfo.rate > 0) {
                priceDiff = latestRateInfo.rate - prevRateInfo.rate;
                pricePercentChange = ((latestRateInfo.rate - prevRateInfo.rate) / prevRateInfo.rate) * 100;

                if (priceDiff > 0.005) {
                  priceTrend = 'increased';
                } else if (priceDiff < -0.005) {
                  priceTrend = 'decreased';
                } else {
                  priceTrend = 'unchanged';
                }
              } else {
                priceTrend = 'none';
              }
            } else {
              priceTrend = 'none';
            }
          }

          computedItems.push({
            id: item.id,
            dateLastPurchased,
            expiryDate,
            name: item.name,
            category: cat.name,
            unit,
            stock,
            isActive: true,
            amount,
            image,
            unitRateDisplay,
            unitRateValue,
            standardUnit,
            prevUnitRateValue,
            priceDiff,
            pricePercentChange,
            priceTrend
          });
        });
      });

      setInventoryItems(computedItems);
    } catch (err: any) {
      console.error('Error loading inventory data:', err);
    }
  };

  // Fetch all inventory data on mount
  useEffect(() => {
    loadInventoryData();
  }, []);

  // Add category in database
  const handleAddCategoryBackend = async (categoryName: string) => {
    try {
      const data = await addCategory(categoryName);
      triggerToast(data.message || `Category "${categoryName}" added!`);
      await loadInventoryData(); // Refetch updated list
      setFormCategory(categoryName);
      setIsAddingCustomCategory(false);
    } catch (err: any) {
      triggerToast(err.message || 'Error adding category');
    }
  };
  // Add item in database
  const handleAddItemBackend = async (itemName: string) => {
    const matchedCategory = dbCategories.find(c => c.name.toLowerCase() === formCategory.toLowerCase());
    if (!matchedCategory) {
      triggerToast('Please select a category first');
      return;
    }

    try {
      const data = await addItem(matchedCategory.id, itemName);
      triggerToast(data.message || `Item "${itemName}" added!`);
      await loadInventoryData(); // Refetch updated list
      setFormItemName(itemName);
      setIsAddingCustomItem(false);
    } catch (err: any) {
      triggerToast(err.message || 'Error adding item');
    }
  };

  // Reset formItemName when formCategory changes
  useEffect(() => {
    setFormItemName('');
    setIsAddingCustomItem(false);
  }, [formCategory]);

  // Reset soldItemName when soldCategory changes
  useEffect(() => {
    setSoldItemName('');
  }, [soldCategory]);

  // Clear modal specific states on modal closing
  useEffect(() => {
    if (!isAddModalOpen) {
      setFormImage('');
      setFormImageFile(null);
      setFormUseCustomDate(false);
      setFormCustomDate(new Date().toISOString().split('T')[0]);
    }
  }, [isAddModalOpen]);

  useEffect(() => {
    if (!isSoldModalOpen) {
      setSoldImage('');
      setSoldImageFile(null);
      setSoldUseCustomDate(false);
      setSoldCustomDate(new Date().toISOString().split('T')[0]);
      setSoldCurrentStock('');
      setSoldKitchenStock('');
    }
  }, [isSoldModalOpen]);

  // Pre-populate Sold Modal form fields based on selected Category and Item Name
  useEffect(() => {
    const item = inventoryItems.find(i => 
      i.category.toLowerCase() === soldCategory.toLowerCase() && 
      i.name.toLowerCase() === soldItemName.toLowerCase()
    );
    if (item) {
      const parts = item.unit.split(' ');
      const val = parts[0] || '';
      const type = parts[1] || 'kg';
      
      setSoldUnitType(type);
      setSoldKitchenStock('');
      if (soldType === 'wastage') {
        setSoldUnitValue('');
      } else {
        setSoldUnitValue(val);
      }
    } else {
      setSoldUnitValue('');
      setSoldKitchenStock('');
      setSoldUnitType('kg');
    }
  }, [soldCategory, soldItemName, inventoryItems, soldType]);

  // Pre-populate Add Modal formUnitType based on selected Category and Item Name
  useEffect(() => {
    if (formCategory && formItemName) {
      const item = inventoryItems.find(i => 
        i.category.toLowerCase() === formCategory.toLowerCase() && 
        i.name.toLowerCase() === formItemName.toLowerCase()
      );
      if (item) {
        const parts = item.unit.split(' ');
        const type = (parts[1] || 'kg').toLowerCase();
        if (['gm', 'kg', 'litre', 'piece'].includes(type)) {
          setFormUnitType(type);
        }
      }
    }
  }, [formCategory, formItemName, inventoryItems]);

  // Handle Kitchen Stock input change (auto-calculates wastage)
  const handleKitchenStockChange = (val: string) => {
    setSoldKitchenStock(val);
    if (val.trim() === '') {
      setSoldUnitValue('');
      return;
    }
    const kitchenNum = parseFloat(val);
    const sysStockNum = parseFloat(soldCurrentStock) || 0;
    if (!isNaN(kitchenNum)) {
      if (kitchenNum > sysStockNum) {
        setSoldUnitValue('0');
      } else {
        const wastage = Math.max(0, Math.round((sysStockNum - kitchenNum) * 1000) / 1000);
        setSoldUnitValue(wastage.toString());
      }
    } else {
      setSoldUnitValue('');
    }
  };

  // Handle Wastage Quantity input change (auto-calculates kitchen stock)
  const handleWastageQuantityChange = (val: string) => {
    setSoldUnitValue(val);
    if (soldType === 'wastage') {
      if (val.trim() === '') {
        setSoldKitchenStock('');
        return;
      }
      const wastageNum = parseFloat(val);
      const sysStockNum = parseFloat(soldCurrentStock) || 0;
      if (!isNaN(wastageNum)) {
        if (wastageNum > sysStockNum) {
          setSoldKitchenStock('0');
        } else {
          const kitchen = Math.max(0, Math.round((sysStockNum - wastageNum) * 1000) / 1000);
          setSoldKitchenStock(kitchen.toString());
        }
      } else {
        setSoldKitchenStock('');
      }
    }
  };

  // Handle transaction type switch
  const handleSelectSoldType = (newType: 'sold' | 'expired' | 'family eaten' | 'wastage') => {
    setSoldType(newType);
    setSoldKitchenStock('');
    if (newType === 'wastage') {
      setSoldUnitValue('');
    } else {
      const item = inventoryItems.find(i => 
        i.category.toLowerCase() === soldCategory.toLowerCase() && 
        i.name.toLowerCase() === soldItemName.toLowerCase()
      );
      if (item) {
        const parts = item.unit.split(' ');
        setSoldUnitValue(parts[0] || '');
      }
    }
  };

  // Auto-calculate soldAmount and soldCurrentStock dynamically based on units/sizes
  useEffect(() => {
    const item = inventoryItems.find(i => 
      i.category.toLowerCase() === soldCategory.toLowerCase() && 
      i.name.toLowerCase() === soldItemName.toLowerCase()
    );
    if (item) {
      let purchaseVal = 0;
      let purchaseType = 'kg';
      let originalAmount = item.amount;

      const itemIncoming = incomingTransactions.filter(tx => tx.itemId === item.id);
      if (itemIncoming.length > 0) {
        const sorted = [...itemIncoming].sort((a, b) => b.id - a.id);
        purchaseVal = sorted[0].unitValue;
        purchaseType = sorted[0].unitType.toLowerCase();
        originalAmount = sorted[0].amount;
      } else {
        const parts = item.unit.split(' ');
        purchaseVal = parseFloat(parts[0]) || 0;
        purchaseType = (parts[1] || 'kg').toLowerCase();
      }

      const convertToBase = (value: number, type: string) => {
        const normalizedType = type.toLowerCase().trim();
        if (normalizedType === 'kg') return { baseValue: value * 1000, category: 'mass' };
        if (normalizedType === 'gm') return { baseValue: value, category: 'mass' };
        if (normalizedType === 'litre') return { baseValue: value, category: 'volume' };
        if (normalizedType === 'piece' || normalizedType === 'peice') return { baseValue: value, category: 'count' };
        return { baseValue: value, category: 'unknown' };
      };

      const purchaseBase = convertToBase(purchaseVal, purchaseType);
      
      // Calculate current stock in terms of selected soldUnitType
      const currentParts = item.unit.split(' ');
      const remainingVal = parseFloat(currentParts[0]) || 0;
      const remainingType = (currentParts[1] || 'kg').toLowerCase();
      const remainingBase = convertToBase(remainingVal, remainingType);

      if (remainingBase.category === 'mass') {
        if (soldUnitType.toLowerCase() === 'kg') {
          setSoldCurrentStock((remainingBase.baseValue / 1000).toString());
        } else {
          setSoldCurrentStock(remainingBase.baseValue.toString());
        }
      } else {
        // Volume or count or unknown - no conversion needed as units match
        setSoldCurrentStock(remainingVal.toString());
      }

      if (soldUnitValue) {
        const soldValNum = parseFloat(soldUnitValue) || 0;
        const soldBase = convertToBase(soldValNum, soldUnitType);

        if (purchaseBase.baseValue > 0) {
          if (purchaseBase.category === soldBase.category && purchaseBase.category !== 'unknown') {
            const ratePerBase = originalAmount / purchaseBase.baseValue;
            const calculatedAmount = ratePerBase * soldBase.baseValue;
            setSoldAmount(calculatedAmount.toFixed(2));
          } else {
            // Fallback if categories do not match
            const rate = originalAmount / purchaseVal;
            const calculatedAmount = rate * soldValNum;
            setSoldAmount(calculatedAmount.toFixed(2));
          }
        }
      } else {
        setSoldAmount('0.00');
      }
    } else {
      setSoldAmount('');
      setSoldCurrentStock('');
    }
  }, [soldCategory, soldItemName, soldUnitValue, soldUnitType, inventoryItems, incomingTransactions]);



  // Add Inventory Item
  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formUseCustomDate && !formCustomDate) {
      triggerToast('Please select a custom date!');
      return;
    }
    if (!formCategory) {
      triggerToast('Category is required!');
      return;
    }
    if (!formItemName.trim()) {
      triggerToast('Item name is required!');
      return;
    }
    if (!formUnitValue.trim()) {
      triggerToast('Unit size value is required!');
      return;
    }
    const amountVal = formAmount.trim() === '' ? 0 : parseFloat(formAmount);
    if (isNaN(amountVal) || amountVal < 0) {
      triggerToast('Please enter a valid amount!');
      return;
    }

    const matchedCategory = dbCategories.find(c => c.name.toLowerCase() === formCategory.toLowerCase());
    const matchedItem = matchedCategory
      ? matchedCategory.items.find((item: any) => item.name.toLowerCase() === formItemName.toLowerCase())
      : undefined;
    if (!matchedCategory || !matchedItem) {
      triggerToast('Selected category or item could not be resolved from database!');
      return;
    }

    const data = {
      is_customDate: formUseCustomDate ? "True" : "False",
      timestamp: formUseCustomDate ? formCustomDate : "",
      Inventory_category_id: matchedCategory.id,
      Inventory_Item_id: matchedItem.id,
      unit_size: parseFloat(formUnitValue.trim()),
      unit_type: formUnitType.toUpperCase(),
      amount: amountVal,
      has_expiry: formHasExpiry,
      expiry_date: formHasExpiry && formExpiryDate ? formExpiryDate : null
    };

    setIsSubmitting(true);
    try {
      const res = await addIncomingInventory(data, formImageFile);
      triggerToast(res.message || 'inventory added successfully');

      await loadInventoryData();

      // Reset Form & Close Modal
      setFormItemName('');
      setFormUnitValue('');
      setFormUnitType('kg');
      setFormAmount('');
      setFormHasExpiry(false);
      setFormExpiryDate('');
      setFormImageFile(null);
      setIsAddModalOpen(false);
    } catch (err: any) {
      triggerToast(err.message || 'Failed to add incoming inventory');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update Inventory Item Name and Image
  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!editItemName.trim()) {
      triggerToast('Item name cannot be empty!');
      return;
    }

    setIsUpdatingItem(true);
    try {
      const res = await updateInventoryItem(editingItem.id, editItemName.trim(), editItemImageFile);
      triggerToast(res.message || 'Inventory item updated successfully');
      await loadInventoryData();
      setIsEditModalOpen(false);
      setEditingItem(null);
      setEditItemName('');
      setEditItemImage('');
      setEditItemImageFile(null);
    } catch (err: any) {
      triggerToast(err.message || 'Failed to update inventory item');
    } finally {
      setIsUpdatingItem(false);
    }
  };

  // Sold Inventory Item (Deducts stock and logs transaction)
  const handleSoldInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (soldUseCustomDate && !soldCustomDate) {
      triggerToast('Please select a custom date!');
      return;
    }

    if (!soldCategory) {
      triggerToast('Please select a category!');
      return;
    }

    if (!soldItemName) {
      triggerToast('Please select an item name!');
      return;
    }

    const matchedCategory = dbCategories.find(c => c.name.toLowerCase() === soldCategory.toLowerCase());
    const matchedItem = matchedCategory
      ? matchedCategory.items.find((item: any) => item.name.toLowerCase() === soldItemName.toLowerCase())
      : undefined;
    if (!matchedCategory || !matchedItem) {
      triggerToast('Selected category or item could not be resolved from database!');
      return;
    }

    let targetItem = inventoryItems.find(i => 
      (i.category?.toLowerCase() === soldCategory.toLowerCase()) && 
      (i.name?.toLowerCase() === soldItemName.toLowerCase())
    );

    let amountVal = 0;

    if (!targetItem) {
      triggerToast('Cannot record transaction: item has no available stock!');
      return;
    }

    const currentParts = targetItem.unit.split(' ');
    const remainingVal = parseFloat(currentParts[0]) || 0;
    const remainingType = (currentParts[1] || 'kg').toLowerCase();

    const convertToBase = (value: number, type: string) => {
      const normalizedType = type.toLowerCase().trim();
      if (normalizedType === 'kg' || normalizedType === 'kilogram') return { baseValue: value * 1000, category: 'mass' };
      if (normalizedType === 'gm' || normalizedType === 'g' || normalizedType === 'gram') return { baseValue: value, category: 'mass' };
      if (normalizedType === 'litre' || normalizedType === 'liter' || normalizedType === 'l') return { baseValue: value * 1000, category: 'volume' };
      if (normalizedType === 'ml' || normalizedType === 'millilitre') return { baseValue: value, category: 'volume' };
      if (normalizedType === 'piece' || normalizedType === 'peice' || normalizedType === 'pc' || normalizedType === 'pcs') return { baseValue: value, category: 'count' };
      return { baseValue: value, category: 'unknown' };
    };

    const remainingBase = convertToBase(remainingVal, remainingType);
    const totalStockBase = remainingBase.baseValue;

    if (totalStockBase <= 0) {
      triggerToast('Cannot record transaction: item has no available stock!');
      return;
    }

    const soldValNum = parseFloat(soldUnitValue) || 0;
    if (soldValNum <= 0) {
      if (soldType === 'wastage') {
        const kitchenNum = parseFloat(soldKitchenStock);
        const sysStockNum = parseFloat(soldCurrentStock) || 0;
        if (!isNaN(kitchenNum) && kitchenNum >= sysStockNum) {
          triggerToast(`Kitchen stock matches system stock (${sysStockNum} ${soldUnitType}) — no wastage to record!`);
          return;
        }
        triggerToast('Please enter the current stock in kitchen to calculate wastage!');
        return;
      }
      triggerToast('Please enter a valid quantity greater than 0!');
      return;
    }

    if (soldType === 'wastage' && soldKitchenStock.trim() !== '') {
      const kitchenNum = parseFloat(soldKitchenStock);
      const sysStockNum = parseFloat(soldCurrentStock) || 0;
      if (!isNaN(kitchenNum) && kitchenNum > sysStockNum) {
        triggerToast(`Cannot record wastage: Kitchen stock (${kitchenNum} ${soldUnitType}) cannot exceed system stock (${sysStockNum} ${soldUnitType})!`);
        return;
      }
    }

    // Validate that entered value does not exceed available stock (allows equal to current stock)
    const soldBase = convertToBase(soldValNum, soldUnitType);
    if (remainingBase.category === soldBase.category && remainingBase.category !== 'unknown') {
      if (soldBase.baseValue > totalStockBase) {
        triggerToast(`Cannot enter more than available stock (max: ${remainingVal} ${remainingType})`);
        return;
      }
    } else {
      const currentStockNum = parseFloat(soldCurrentStock) || 0;
      if (soldValNum > currentStockNum) {
        triggerToast(`Cannot enter more than available stock (max: ${currentStockNum} ${soldUnitType})`);
        return;
      }
    }

    const actualUnitSize = soldValNum;

    amountVal = soldAmount.trim() === '' ? 0 : parseFloat(soldAmount);
    if (isNaN(amountVal) || amountVal < 0) {
      triggerToast('Please enter a valid amount!');
      return;
    }

    const data = {
      is_customDate: soldUseCustomDate ? "True" : "False",
      timestamp: soldUseCustomDate ? soldCustomDate : "",
      transaction_type: soldType.toUpperCase().replace(" ", "_"),
      Inventory_category_id: matchedCategory.id,
      Inventory_Item_id: matchedItem.id,
      unit_size: actualUnitSize,   // For wastage: computed wastage (currentStock - entered)
      unit_type: soldUnitType.toUpperCase(),
      amount: amountVal
    };

    setIsSubmitting(true);
    try {
      const res = await addOutgoingInventory(data, soldImageFile);
      triggerToast(res.message || 'sold inventory added successfully');

      await loadInventoryData();

      setIsSoldModalOpen(false);
    } catch (err: any) {
      triggerToast(err.message || 'Failed to record outgoing transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const uniqueCategories = Array.from(new Set(inventoryItems.map(item => item.category)));

  const filteredItems = inventoryItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategoryFilter === 'All' || item.category === selectedCategoryFilter;
    
    // Date Range Filter
    if (tableFromDate && item.dateLastPurchased < tableFromDate) return false;
    if (tableToDate && item.dateLastPurchased > tableToDate) return false;

    // Price Trend Filter
    if (priceTrendFilter === 'INCREASED' && item.priceTrend !== 'increased') return false;
    if (priceTrendFilter === 'DECREASED' && item.priceTrend !== 'decreased') return false;
    if (priceTrendFilter === 'UNCHANGED' && item.priceTrend !== 'unchanged') return false;

    return matchesSearch && matchesCategory;
  });

  const sortedItems = [...filteredItems];

  // Filtered transactions for active tab
  const filteredTransactions = tabTransactions.filter(tx => {
    const matchesSearch = (tx.itemName || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (tx.categoryName || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategoryFilter === 'All' || tx.categoryName === selectedCategoryFilter;
    
    // Date Range Filter
    if (tableFromDate && tx.date < tableFromDate) return false;
    if (tableToDate && tx.date > tableToDate) return false;

    return matchesSearch && matchesCategory;
  });

  const sortedTransactions = [...filteredTransactions];

  // Filter Modal Helpers & Active Filter Counts
  const activeFiltersCount = (selectedCategoryFilter !== 'All' ? 1 : 0) + 
                             (tableFromDate ? 1 : 0) + 
                             (tableToDate ? 1 : 0) + 
                             (priceTrendFilter !== 'ALL' ? 1 : 0);
  const hasActiveFilters = activeFiltersCount > 0;

  const handleApplyDatePreset = (preset: 'today' | 'week' | 'month' | 'all') => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;

    if (preset === 'today') {
      setTempFromDate(todayStr);
      setTempToDate(todayStr);
    } else if (preset === 'week') {
      const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const wYear = lastWeek.getFullYear();
      const wMonth = String(lastWeek.getMonth() + 1).padStart(2, '0');
      const wDay = String(lastWeek.getDate()).padStart(2, '0');
      setTempFromDate(`${wYear}-${wMonth}-${wDay}`);
      setTempToDate(todayStr);
    } else if (preset === 'month') {
      setTempFromDate(`${year}-${month}-01`);
      setTempToDate(todayStr);
    } else if (preset === 'all') {
      setTempFromDate('');
      setTempToDate('');
    }
  };

  const handleApplyModalFilters = () => {
    setSelectedCategoryFilter(tempCategoryFilter);
    setTableFromDate(tempFromDate);
    setTableToDate(tempToDate);
    setPriceTrendFilter(tempPriceTrendFilter);
    setIsFilterModalOpen(false);
    setCurrentPage(1);
    triggerToast('Filters applied');
  };

  const handleResetModalFilters = () => {
    setTempCategoryFilter('All');
    setTempFromDate('');
    setTempToDate('');
    setTempPriceTrendFilter('ALL');
  };

  const handleClearAllFilters = () => {
    setSelectedCategoryFilter('All');
    setTableFromDate('');
    setTableToDate('');
    setPriceTrendFilter('ALL');
    setTempPriceTrendFilter('ALL');
    setCurrentPage(1);
    triggerToast('Filters cleared');
  };

  // Paginated Lists (7 items per page)
  const itemsPerPage = 7;
  const totalItemsCount = activeTab === 'current' ? sortedItems.length : sortedTransactions.length;
  const totalPages = Math.ceil(totalItemsCount / itemsPerPage) || 1;
  const paginatedItems = sortedItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const paginatedTransactions = sortedTransactions.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);



  // Unique item names matching formCategory for select dropdown in Modal
  const matchedCategory = dbCategories.find(c => c.name.toLowerCase() === formCategory.toLowerCase());
  const currentCategoryItems: string[] = matchedCategory ? matchedCategory.items.map((item: any) => item.name) : [];

  // Unique item names matching soldCategory for sold select dropdown
  const matchedSoldCategory = dbCategories.find(c => c.name.toLowerCase() === soldCategory.toLowerCase());
  const currentSoldCategoryItems: string[] = matchedSoldCategory ? matchedSoldCategory.items.map((item: any) => item.name) : [];

  const targetItem = inventoryItems.find(i => 
    (i.category?.toLowerCase() === soldCategory.toLowerCase()) && 
    (i.name?.toLowerCase() === soldItemName.toLowerCase())
  );

  const targetAddItem = inventoryItems.find(i => 
    (i.category?.toLowerCase() === formCategory.toLowerCase()) && 
    (i.name?.toLowerCase() === formItemName.toLowerCase())
  );

  // Real-time price trend calculation for Add Inventory modal
  const newPurchaseTrendInfo = useMemo(() => {
    if (!formCategory || !formItemName) return null;
    const unitVal = parseFloat(formUnitValue) || 0;
    const txAmount = parseFloat(formAmount) || 0;
    if (unitVal <= 0 || txAmount <= 0) return null;

    const currentRateInfo = calculateStandardUnitRate(unitVal, formUnitType, txAmount);
    if (currentRateInfo.rate <= 0) return null;

    // Check if the item has previous incoming purchase history
    if (!targetAddItem || !targetAddItem.unitRateValue || targetAddItem.unitRateValue <= 0) {
      return {
        currentRate: currentRateInfo.rate,
        displayRate: currentRateInfo.display,
        stdUnit: currentRateInfo.stdUnit,
        prevRate: null,
        priceDiff: null,
        pricePercentChange: null,
        priceTrend: 'none' as const,
        isFirstPurchase: true
      };
    }

    const prevRate = targetAddItem.unitRateValue;
    const priceDiff = currentRateInfo.rate - prevRate;
    const pricePercentChange = ((currentRateInfo.rate - prevRate) / prevRate) * 100;

    let priceTrend: 'increased' | 'decreased' | 'unchanged' = 'unchanged';
    if (priceDiff > 0.005) {
      priceTrend = 'increased';
    } else if (priceDiff < -0.005) {
      priceTrend = 'decreased';
    } else {
      priceTrend = 'unchanged';
    }

    return {
      currentRate: currentRateInfo.rate,
      displayRate: currentRateInfo.display,
      stdUnit: currentRateInfo.stdUnit,
      prevRate,
      priceDiff,
      pricePercentChange,
      priceTrend,
      isFirstPurchase: false
    };
  }, [formCategory, formItemName, formUnitValue, formUnitType, formAmount, targetAddItem]);

  // Dynamic calculations for History Modal
  const getFilteredSales = () => {
    if (!historyItem) return [];
    const itemSales = salesTransactions.filter(tx => tx.itemId === historyItem.id);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;
    
    const currentMonthPrefix = todayStr.substring(0, 7);
    const currentYearPrefix = todayStr.substring(0, 4);
    const today = new Date(todayStr);

    return itemSales.filter(tx => {
      const txDate = new Date(tx.date);
      if (historyDateFilter === 'today') {
        return tx.date === todayStr;
      } else if (historyDateFilter === 'week') {
        const diffTime = Math.abs(today.getTime() - txDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays <= 7 && tx.date <= todayStr;
      } else if (historyDateFilter === 'month') {
        return tx.date.startsWith(currentMonthPrefix);
      } else if (historyDateFilter === 'year') {
        return tx.date.startsWith(currentYearPrefix);
      } else if (historyDateFilter === 'custom') {
        if (!historyFromDate && !historyToDate) return true;
        if (historyFromDate && tx.date < historyFromDate) return false;
        if (historyToDate && tx.date > historyToDate) return false;
        return true;
      }
      return true; // all
    });
  };

  const getFilteredIncoming = () => {
    if (!historyItem) return [];
    const itemIncoming = incomingTransactions.filter(tx => tx.itemId === historyItem.id);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;
    
    const currentMonthPrefix = todayStr.substring(0, 7);
    const currentYearPrefix = todayStr.substring(0, 4);
    const today = new Date(todayStr);

    return itemIncoming.filter(tx => {
      const txDate = new Date(tx.date);
      if (historyDateFilter === 'today') {
        return tx.date === todayStr;
      } else if (historyDateFilter === 'week') {
        const diffTime = Math.abs(today.getTime() - txDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays <= 7 && tx.date <= todayStr;
      } else if (historyDateFilter === 'month') {
        return tx.date.startsWith(currentMonthPrefix);
      } else if (historyDateFilter === 'year') {
        return tx.date.startsWith(currentYearPrefix);
      } else if (historyDateFilter === 'custom') {
        if (!historyFromDate && !historyToDate) return true;
        if (historyFromDate && tx.date < historyFromDate) return false;
        if (historyToDate && tx.date > historyToDate) return false;
        return true;
      }
      return true; // all
    });
  };

  // Dynamic lifecycle analysis data calculation
  const getAnalysisData = (item: InventoryItem) => {
    // Find all incoming for this item
    const itemIncoming = incomingTransactions.filter(tx => tx.itemId === item.id);
    // Find all outgoing for this item
    const itemSales = salesTransactions.filter(tx => tx.itemId === item.id);

    // Parse unit to get the unit type (e.g. "litre", "kg", "gm", "piece")
    const parts = item.unit.split(' ');
    const defaultType = (parts[1] || 'kg').toLowerCase();

    // Convert a transaction size to defaultType
    const getValInDefaultUnit = (val: number, type: string) => {
      const t = type.toLowerCase().trim();
      if (t === defaultType) return val;
      // Grams to KG
      if (t === 'gm' && defaultType === 'kg') return val / 1000;
      // KG to Grams
      if (t === 'kg' && defaultType === 'gm') return val * 1000;
      // Ml to Litre
      if (t === 'ml' && defaultType === 'litre') return val / 1000;
      // Litre to Ml
      if (t === 'litre' && defaultType === 'ml') return val * 1000;
      return val;
    };

    const totalPurchased = itemIncoming.reduce((sum, tx) => sum + getValInDefaultUnit(tx.unitValue, tx.unitType), 0);
    const totalSold = itemSales.filter(tx => tx.type === 'sold').reduce((sum, tx) => sum + getValInDefaultUnit(tx.unitValue, tx.unitType), 0);
    const totalExpired = itemSales.filter(tx => tx.type === 'expired').reduce((sum, tx) => sum + getValInDefaultUnit(tx.unitValue, tx.unitType), 0);
    const totalWastage = itemSales.filter(tx => tx.type === 'wastage').reduce((sum, tx) => sum + getValInDefaultUnit(tx.unitValue, tx.unitType), 0);
    const totalEaten = itemSales.filter(tx => tx.type === 'family eaten').reduce((sum, tx) => sum + getValInDefaultUnit(tx.unitValue, tx.unitType), 0);

    return {
      unit: defaultType,
      purchased: totalPurchased,
      sold: totalSold,
      expired: totalExpired,
      wastage: totalWastage,
      eaten: totalEaten
    };
  };

  const filteredAnalysisItems = inventoryItems.filter(item => 
    item.name.toLowerCase().includes(analysisSearch.toLowerCase())
  );

  const activeFilteredSales = getFilteredSales();
  const activeFilteredIncoming = getFilteredIncoming();
  
  // Outgoing transactions filtered by type
  const soldSales = activeFilteredSales.filter(s => s.type === 'sold');
  const expiredSales = activeFilteredSales.filter(s => s.type === 'expired');
  const wastageSales = activeFilteredSales.filter(s => s.type === 'wastage');
  const eatenSales = activeFilteredSales.filter(s => s.type === 'family eaten');

  // Sold Aggregates
  const totalVolumeSold = soldSales.reduce((sum, s) => sum + s.unitValue, 0);
  const totalAmountSold = soldSales.reduce((sum, s) => sum + s.amount, 0);

  // Expired Aggregates
  const totalVolumeExpired = expiredSales.reduce((sum, s) => sum + s.unitValue, 0);
  const totalAmountExpired = expiredSales.reduce((sum, s) => sum + s.amount, 0);

  // Wastage Aggregates
  const totalVolumeWasted = wastageSales.reduce((sum, s) => sum + s.unitValue, 0);
  const totalAmountWasted = wastageSales.reduce((sum, s) => sum + s.amount, 0);

  // Family Eaten Aggregates
  const totalVolumeEaten = eatenSales.reduce((sum, s) => sum + s.unitValue, 0);
  const totalAmountEaten = eatenSales.reduce((sum, s) => sum + s.amount, 0);

  // Calculate Stats Card aggregates (Incoming)
  const totalIncomingVolume = activeFilteredIncoming.reduce((sum, s) => sum + s.unitValue, 0);
  const totalIncomingAmount = activeFilteredIncoming.reduce((sum, s) => sum + s.amount, 0);

  const historyUnitLabel = historyItem ? (historyItem.unit.split(' ')[1] || 'kg') : 'kg';
  const analysisData = selectedLookupItem ? getAnalysisData(selectedLookupItem) : null;
  const soldPercent = analysisData && analysisData.purchased > 0 ? Math.min((analysisData.sold / analysisData.purchased) * 100, 100) : 0;
  const expiredPercent = analysisData && analysisData.purchased > 0 ? Math.min((analysisData.expired / analysisData.purchased) * 100, 100) : 0;
  const wastagePercent = analysisData && analysisData.purchased > 0 ? Math.min((analysisData.wastage / analysisData.purchased) * 100, 100) : 0;
  const eatenPercent = analysisData && analysisData.purchased > 0 ? Math.min((analysisData.eaten / analysisData.purchased) * 100, 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Notification inside Inventory */}
      {showToast && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-zinc-900 border border-yellow-500/30 text-white px-4 py-3 rounded-lg shadow-xl animate-fade-in-down">
          <CheckCircle2 className="w-5 h-5 text-yellow-400" />
          <span className="text-sm font-medium">{showToast}</span>
        </div>
      )}      {/* Top Cards: Inventory Overview & Quick Lookup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Box 1: Item Stock Analysis */}
        <div 
          className="bg-zinc-950 border border-zinc-900 rounded-2xl p-6 shadow-lg relative z-30 flex flex-col justify-between min-h-[140px] group transition-all duration-300 hover:border-yellow-500/20"
          ref={analysisDropdownRef}
          onMouseEnter={() => setIsCarouselPaused(true)}
          onMouseLeave={() => setIsCarouselPaused(false)}
        >
          <div className="flex flex-col space-y-1 w-full">
            <div className="flex items-center justify-between">
              <p className="text-base font-bold text-zinc-300 uppercase tracking-wider">Item Stock Analysis</p>
              {selectedLookupItem && (
                <div className="flex items-center gap-2">
                  <span className="text-sm bg-zinc-900 border border-zinc-800 text-yellow-400 px-3 py-1 rounded-full font-mono font-bold">
                    Available: {selectedLookupItem.unit}
                  </span>
                  <span className="text-sm bg-zinc-900 border border-zinc-800 text-zinc-300 px-3 py-1 rounded-full font-mono">
                    Purchased: {analysisData?.purchased.toFixed(1) ?? 0} {analysisData?.unit}
                  </span>
                </div>
              )}
            </div>
            
            {/* Dropdown with Search Bar */}
            <div className="relative mt-2">
              <button
                type="button"
                onClick={() => setIsAnalysisDropdownOpen(!isAnalysisDropdownOpen)}
                className="w-full flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-base text-left text-white focus:outline-none focus:ring-1 focus:ring-yellow-400 cursor-pointer"
              >
                <span className="truncate">{selectedLookupItem ? selectedLookupItem.name : 'Select item...'}</span>
                <ChevronDown className="w-4 h-4 text-zinc-400 ml-1 flex-shrink-0" />
              </button>

              {isAnalysisDropdownOpen && (
                <div className="absolute left-0 right-0 mt-2 bg-zinc-950 border border-zinc-900 rounded-xl shadow-2xl p-2 z-50 space-y-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-500" />
                    <input
                      type="text"
                      placeholder="Search items..."
                      value={analysisSearch}
                      onChange={(e) => setAnalysisSearch(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-zinc-900/50">
                    {filteredAnalysisItems.length > 0 ? (
                      filteredAnalysisItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedLookupItem(item);
                            setIsAnalysisDropdownOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-900 hover:text-white rounded-lg transition cursor-pointer"
                        >
                          {item.name}
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-sm text-zinc-500 text-center">No items found</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Progress loader animations */}
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex justify-between text-sm text-zinc-400">
                <span>Sold</span>
                <span className="font-semibold text-white">{analysisData?.sold.toFixed(1) ?? 0} {analysisData?.unit} ({soldPercent.toFixed(0)}%)</span>
              </div>
              <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500 ease-out" style={{ width: `${soldPercent}%` }} />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-sm text-zinc-400">
                <span>Expired</span>
                <span className="font-semibold text-white">{analysisData?.expired.toFixed(1) ?? 0} {analysisData?.unit} ({expiredPercent.toFixed(0)}%)</span>
              </div>
              <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-red-500 h-1.5 rounded-full transition-all duration-500 ease-out" style={{ width: `${expiredPercent}%` }} />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-sm text-zinc-400">
                <span>Wastage</span>
                <span className="font-semibold text-white">{analysisData?.wastage.toFixed(1) ?? 0} {analysisData?.unit} ({wastagePercent.toFixed(0)}%)</span>
              </div>
              <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-yellow-500 h-1.5 rounded-full transition-all duration-500 ease-out" style={{ width: `${wastagePercent}%` }} />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-sm text-zinc-400">
                <span>Family Eaten</span>
                <span className="font-semibold text-white">{analysisData?.eaten.toFixed(1) ?? 0} {analysisData?.unit} ({eatenPercent.toFixed(0)}%)</span>
              </div>
              <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-blue-500 h-1.5 rounded-full transition-all duration-500 ease-out" style={{ width: `${eatenPercent}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Box 3: Empty Placeholder Card */}
        <div className="bg-zinc-950 border border-zinc-900 rounded-2xl min-h-[140px]" />

      </div>

      {/* Filter and Search Bar Row */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between bg-zinc-950 border border-zinc-900 rounded-2xl p-4 shadow-md">
        
        {/* Left Side: Search Bar, Quick Price Filter & Filter Modal Trigger */}
        <div className="flex flex-wrap items-center gap-3 flex-1">
          
          {/* Search bar */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search by product name..."
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl text-sm placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition-all font-medium"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Quick Price Trend Filter */}
          <div className="relative">
            <select
              value={priceTrendFilter}
              onChange={(e) => setPriceTrendFilter(e.target.value as any)}
              className={`pl-3.5 pr-8 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer appearance-none ${
                priceTrendFilter !== 'ALL'
                  ? 'bg-yellow-400/10 border-yellow-400 text-yellow-400'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <option value="ALL" className="bg-zinc-950 text-white">Price: All</option>
              <option value="INCREASED" className="bg-zinc-950 text-rose-400 font-bold">Price: Increased (↑)</option>
              <option value="DECREASED" className="bg-zinc-950 text-emerald-400 font-bold">Price: Decreased (↓)</option>
              <option value="UNCHANGED" className="bg-zinc-950 text-zinc-300">Price: Unchanged (—)</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
          </div>

          {/* Filter Modal Button */}
          <button
            type="button"
            onClick={() => {
              setTempCategoryFilter(selectedCategoryFilter);
              setTempFromDate(tableFromDate);
              setTempToDate(tableToDate);
              setTempPriceTrendFilter(priceTrendFilter);
              setIsFilterModalOpen(true);
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer select-none ${
              hasActiveFilters
                ? 'bg-yellow-400/10 border-yellow-400 text-yellow-400 hover:bg-yellow-400/20'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="w-5 h-5 rounded-full bg-yellow-400 text-black text-xs font-black flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {/* Active Filter Clear Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="text-xs font-bold text-zinc-400 hover:text-red-400 transition flex items-center gap-1 cursor-pointer px-2 py-1 hover:bg-zinc-900 rounded-lg"
              title="Clear all active filters"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}

        </div>

        {/* Modal Actions: Sold Inventory replacing Update Inventory */}
        <div className="flex items-center gap-3 justify-end">
          <button
            onClick={() => {
              setSoldCategory('');
              setSoldItemName('');
              setSoldAmount('');
              setSoldCurrentStock('');
              setSoldKitchenStock('');
              setSoldImage('');
              setSoldType('sold');
              setIsSoldModalOpen(true);
            }}
            className="bg-black hover:bg-yellow-400 hover:text-black text-yellow-400 border border-yellow-400 px-5 py-2.5 rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
          >
            <span>Sold Inventory Item</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="bg-yellow-400 hover:bg-yellow-500 text-black px-5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] transition cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3px]" />
            <span>Add Inventory</span>
          </button>
        </div>
      </div>

      {/* Table View (Actions column with History button added at end) */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden shadow-xl">
        
        {/* Tab Bars */}
        <div className="flex flex-wrap items-center gap-2 p-4 bg-zinc-900/30 border-b border-zinc-900">
          {(['current', 'wastage', 'family eaten', 'sold', 'expired'] as const).map((tab) => {
            const isActive = activeTab === tab;
            let label = 'Current Stock';
            if (tab === 'wastage') label = 'Wastage';
            else if (tab === 'family eaten') label = 'Family Eaten';
            else if (tab === 'sold') label = 'Sold';
            else if (tab === 'expired') label = 'Expired';

            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  isActive
                    ? 'bg-yellow-400 text-black shadow-md'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          {isTabLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-2">
              <Loader2 className="w-8 h-8 animate-spin text-yellow-400" />
              <p className="text-sm text-zinc-400 font-mono">Loading transaction records...</p>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-zinc-900 text-left">
              <thead className="bg-zinc-900/50">
                <tr>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">Sl.No</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">
                    {activeTab === 'current' ? 'Expiry Date' : 'Date'}
                  </th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">Item Name</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">Category</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">gm/kg/litre</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Unit Rate</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Price Trend</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-right">Amount</th>
                  <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900 text-sm">
                {activeTab === 'current' ? (
                  paginatedItems.length > 0 ? (
                    paginatedItems.map((item, idx) => {
                      const serialNum = (currentPage - 1) * itemsPerPage + idx + 1;
                      return (
                        <tr key={item.id} className="hover:bg-zinc-900/20 transition-colors">
                          <td className="px-5 py-4 font-mono text-zinc-500 font-semibold">{serialNum}</td>
                          <td className="px-5 py-4 font-mono text-zinc-300">
                            {item.expiryDate ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs font-semibold">
                                {item.expiryDate}
                              </span>
                            ) : (
                              <span className="text-zinc-500 text-xs font-mono">
                                No Expiry
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 font-semibold text-white">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden flex-shrink-0">
                                {item.image ? (
                                  <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                ) : (
                                  <Package className="w-4 h-4 text-zinc-600" />
                                )}
                              </div>
                              <span className="text-sm font-semibold">{item.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs font-semibold">
                              {item.category}
                            </span>
                          </td>
                          <td className="px-5 py-4 font-bold text-zinc-200">{item.unit}</td>
                          
                          {/* Unit Rate Column */}
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-yellow-400 font-mono font-bold text-xs tracking-wide">
                              {item.unitRateDisplay || '-'}
                            </span>
                          </td>

                          {/* Price Trend Column */}
                          <td className="px-5 py-4 text-center">
                            {item.priceTrend === 'increased' ? (
                              <div
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/50 border border-rose-800/60 text-rose-400 text-xs font-bold font-mono shadow-sm"
                                title={`Price increased by ₹${item.priceDiff?.toFixed(2)} (${item.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                              >
                                <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                                <span>+₹{item.priceDiff?.toFixed(2)}</span>
                                {item.pricePercentChange !== null && item.pricePercentChange !== undefined && (
                                  <span className="text-[10px] text-rose-300 font-normal">
                                    ({item.pricePercentChange >= 0 ? `+${item.pricePercentChange.toFixed(1)}%` : `${item.pricePercentChange.toFixed(1)}%`})
                                  </span>
                                )}
                              </div>
                            ) : item.priceTrend === 'decreased' ? (
                              <div
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-800/60 text-emerald-400 text-xs font-bold font-mono shadow-sm"
                                title={`Price decreased by ₹${Math.abs(item.priceDiff || 0).toFixed(2)} (${item.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                              >
                                <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                                <span>-₹{Math.abs(item.priceDiff || 0).toFixed(2)}</span>
                                {item.pricePercentChange !== null && item.pricePercentChange !== undefined && (
                                  <span className="text-[10px] text-emerald-300 font-normal">
                                    ({item.pricePercentChange.toFixed(1)}%)
                                  </span>
                                )}
                              </div>
                            ) : item.priceTrend === 'unchanged' ? (
                              <div
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-medium"
                                title="Price unchanged from previous purchase"
                              >
                                <Minus className="w-3 h-3" />
                                <span>No change</span>
                              </div>
                            ) : (
                              <span
                                className="text-zinc-500 text-xs font-mono px-2 py-0.5 bg-zinc-900/40 rounded border border-zinc-800/40"
                                title="First purchase / No previous history"
                              >
                                1st Purchase
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-right font-mono font-bold text-white text-base">
                            ₹{item.amount.toFixed(2)}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <div className="inline-flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item);
                                  setEditItemName(item.name);
                                  setEditItemImage(item.image || '');
                                  setEditItemImageFile(null);
                                  setIsEditModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 hover:border-zinc-700 rounded-xl text-xs font-bold transition cursor-pointer"
                                title="Edit Item Name and Image"
                              >
                                <Pencil className="w-3.5 h-3.5 text-yellow-400" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setHistoryItem(item);
                                  setHistoryDateFilter('all');
                                  setHistoryFromDate('');
                                  setHistoryToDate('');
                                  setIsHistoryModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-yellow-400 border border-zinc-800 hover:border-yellow-400/50 rounded-xl text-xs font-bold transition cursor-pointer"
                              >
                                <History className="w-4 h-4" />
                                <span>History</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-zinc-400 font-mono text-sm">
                        No inventory items match your search or filters.
                      </td>
                    </tr>
                  )
                ) : (
                  paginatedTransactions.length > 0 ? (
                    paginatedTransactions.map((tx, idx) => {
                      const serialNum = (currentPage - 1) * itemsPerPage + idx + 1;
                      return (
                        <tr key={tx.id} className="hover:bg-zinc-900/20 transition-colors">
                          <td className="px-5 py-4 font-mono text-zinc-500 font-semibold">{serialNum}</td>
                          <td className="px-5 py-4 font-mono text-zinc-400">{tx.date}</td>
                          <td className="px-5 py-4 font-semibold text-white">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden flex-shrink-0">
                                {tx.image ? (
                                  <img src={tx.image} alt={tx.itemName} className="w-full h-full object-cover" />
                                ) : (
                                  <Package className="w-4 h-4 text-zinc-600" />
                                )}
                              </div>
                              <span className="text-sm font-semibold">{tx.itemName || 'Unknown Item'}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs font-semibold">
                              {tx.categoryName || 'Unknown Category'}
                            </span>
                          </td>
                          <td className="px-5 py-4 font-bold text-zinc-200">
                            {tx.unitValue} {tx.unitType}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono font-medium text-xs">
                              {(() => {
                                const t = (tx.unitType || '').toLowerCase().trim();
                                if (tx.unitValue <= 0 || tx.amount <= 0) return '-';
                                if (t === 'gm' || t === 'gram' || t === 'grams') {
                                  return `₹${(tx.amount / (tx.unitValue / 1000)).toFixed(2)}/kg`;
                                }
                                if (t === 'kg' || t === 'kilogram' || t === 'kgs') {
                                  return `₹${(tx.amount / tx.unitValue).toFixed(2)}/kg`;
                                }
                                if (t === 'ml' || t === 'millilitre' || t === 'milliliter') {
                                  return `₹${(tx.amount / (tx.unitValue / 1000)).toFixed(2)}/litre`;
                                }
                                if (t === 'litre' || t === 'liter' || t === 'l') {
                                  return `₹${(tx.amount / tx.unitValue).toFixed(2)}/litre`;
                                }
                                if (t === 'piece' || t === 'peice' || t === 'pc' || t === 'pcs') {
                                  return `₹${(tx.amount / tx.unitValue).toFixed(2)}/piece`;
                                }
                                return `₹${(tx.amount / tx.unitValue).toFixed(2)}/${t}`;
                              })()}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center text-zinc-600 font-mono text-xs">
                            -
                          </td>
                          <td className="px-5 py-4 text-right font-mono font-bold text-white text-base">
                            ₹{tx.amount.toFixed(2)}
                          </td>
                          <td className="px-5 py-4 text-center text-zinc-600 font-mono text-xs">
                            -
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-zinc-400 font-mono text-sm">
                        No transaction records found for this type.
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Controls */}
        {totalItemsCount > 0 && !isTabLoading && (
          <div className="bg-zinc-900/20 px-6 py-4 border-t border-zinc-900 flex items-center justify-between text-sm text-zinc-400">
            <div>
              Showing <span className="font-bold text-white">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
              <span className="font-bold text-white">
                {Math.min(currentPage * itemsPerPage, totalItemsCount)}
              </span>{' '}
              of <span className="font-bold text-white">{totalItemsCount}</span> items
            </div>
            
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-lg transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1 focus:outline-none text-xs font-semibold"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <span className="text-zinc-300 font-mono text-sm">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-lg transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1 focus:outline-none text-xs font-semibold"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. ADD INVENTORY MODAL OVERLAY */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-900 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                   <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-yellow-400" />
                Add New Inventory Item
              </h3>
              <button 
                onClick={() => {
                  setIsAddModalOpen(false);
                  setIsAddingCustomCategory(false);
                  setIsAddingCustomItem(false);
                  setFormHasExpiry(false);
                  setFormExpiryDate('');
                }}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddInventory} className="space-y-4 pt-2">
              
              {/* Custom Date Checkbox */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="add-custom-date"
                    checked={formUseCustomDate}
                    onChange={(e) => setFormUseCustomDate(e.target.checked)}
                    className="w-4 h-4 rounded bg-zinc-900 border-zinc-800 text-yellow-400 focus:ring-yellow-400/50 cursor-pointer focus:ring-1"
                  />
                  <label htmlFor="add-custom-date" className="text-sm font-semibold text-zinc-400 uppercase tracking-wider cursor-pointer select-none">
                    Custom Date
                  </label>
                </div>
                {formUseCustomDate && (
                  <div className="animate-fade-in">
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                      Select Date
                    </label>
                    <input
                      type="date"
                      value={formCustomDate}
                      onChange={(e) => setFormCustomDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400 font-mono"
                    />
                  </div>
                )}
              </div>

              {/* Category Select / Custom Input */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Category
                </label>
                {!isAddingCustomCategory ? (
                    <div className="relative">
                      <select
                        value={formCategory}
                        onChange={(e) => {
                          if (e.target.value === 'ADD_NEW') {
                            setIsAddingCustomCategory(true);
                            setCustomCategoryInput('');
                          } else {
                            setFormCategory(e.target.value);
                          }
                        }}
                        className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400/50 cursor-pointer appearance-none"
                      >
                        <option value="" disabled>-- Select Category --</option>
                        {categoriesList.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="ADD_NEW" className="text-yellow-400 font-semibold bg-zinc-950">
                          + Add New Category...
                        </option>
                      </select>
                      <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                    </div>
                  ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New Category Name"
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      className="flex-1 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-yellow-400"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = customCategoryInput.trim();
                        if (trimmed) {
                          handleAddCategoryBackend(trimmed);
                        } else {
                          triggerToast("Category name cannot be empty!");
                        }
                      }}
                      className="px-3.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingCustomCategory(false);
                        setFormCategory('');
                      }}
                      className="px-3.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-xl text-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Item Name Dropdown / Custom Input */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Item Name
                </label>
                {!isAddingCustomItem ? (
                  <div className="relative">
                    <select
                      value={formItemName}
                      disabled={!formCategory}
                      onChange={(e) => {
                        if (e.target.value === 'ADD_NEW') {
                          setIsAddingCustomItem(true);
                          setCustomItemInput('');
                        } else {
                          setFormItemName(e.target.value);
                        }
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400/50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed appearance-none"
                    >
                      <option value="" disabled>-- Select Item --</option>
                      {currentCategoryItems.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                      <option value="ADD_NEW" className="text-yellow-400 font-semibold bg-zinc-950">
                        + Add New Item...
                      </option>
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New Item Name"
                      value={customItemInput}
                      onChange={(e) => setCustomItemInput(e.target.value)}
                      className="flex-1 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-yellow-400"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = customItemInput.trim();
                        if (trimmed) {
                          handleAddItemBackend(trimmed);
                        } else {
                          triggerToast("Item name cannot be empty!");
                        }
                      }}
                      className="px-3.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingCustomItem(false);
                        setFormItemName('');
                      }}
                      className="px-3.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-xl text-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Selected Item Info: Unit Rate & Image */}
              {formCategory && formItemName && !isAddingCustomItem && (
                <div className="flex items-center gap-3 p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl animate-fade-in">
                  <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden flex-shrink-0">
                    {(formImage || targetAddItem?.image) ? (
                      <img src={formImage || targetAddItem?.image} alt={formItemName} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-5 h-5 text-zinc-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-400">Unit Rate:</span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-yellow-400 font-mono font-bold text-xs tracking-wide">
                        {targetAddItem?.unitRateDisplay && targetAddItem.unitRateDisplay !== '-' 
                          ? targetAddItem.unitRateDisplay 
                          : 'No previous purchases'}
                      </span>
                    </div>
                    {targetAddItem && (
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] text-zinc-500">Current Stock:</span>
                        <span className="text-xs font-semibold text-zinc-300 font-mono">{targetAddItem.unit}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Unit size (textbox + dropdown) */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Unit Size
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. 500"
                    className="w-1/2 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400"
                    value={formUnitValue}
                    onChange={(e) => setFormUnitValue(e.target.value)}
                  />
                  <select
                    value={formUnitType}
                    onChange={(e) => setFormUnitType(e.target.value)}
                    className="w-1/2 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400 cursor-pointer"
                  >
                    <option value="gm">gm</option>
                    <option value="kg">kg</option>
                    <option value="litre">litre</option>
                    <option value="piece">piece</option>
                  </select>
                </div>
              </div>

              {/* Purchase Amount */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                    Purchase Amount (₹)
                  </label>
                  {newPurchaseTrendInfo && (
                    <div className="animate-fade-in">
                      {newPurchaseTrendInfo.isFirstPurchase ? (
                        <span
                          className="text-zinc-500 text-xs font-mono px-2 py-0.5 bg-zinc-900/40 rounded border border-zinc-800/40"
                          title="First purchase / No previous history"
                        >
                          1st Purchase
                        </span>
                      ) : newPurchaseTrendInfo.priceTrend === 'increased' ? (
                        <div
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/50 border border-rose-800/60 text-rose-400 text-xs font-bold font-mono shadow-sm"
                          title={`Price increased by ₹${newPurchaseTrendInfo.priceDiff?.toFixed(2)} (${newPurchaseTrendInfo.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                        >
                          <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>+₹{newPurchaseTrendInfo.priceDiff?.toFixed(2)}</span>
                          {newPurchaseTrendInfo.pricePercentChange !== null && (
                            <span className="text-[10px] text-rose-300 font-normal">
                              ({newPurchaseTrendInfo.pricePercentChange >= 0 ? `+${newPurchaseTrendInfo.pricePercentChange.toFixed(1)}%` : `${newPurchaseTrendInfo.pricePercentChange.toFixed(1)}%`})
                            </span>
                          )}
                        </div>
                      ) : newPurchaseTrendInfo.priceTrend === 'decreased' ? (
                        <div
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-800/60 text-emerald-400 text-xs font-bold font-mono shadow-sm"
                          title={`Price decreased by ₹${Math.abs(newPurchaseTrendInfo.priceDiff || 0).toFixed(2)} (${newPurchaseTrendInfo.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                        >
                          <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>-₹{Math.abs(newPurchaseTrendInfo.priceDiff || 0).toFixed(2)}</span>
                          {newPurchaseTrendInfo.pricePercentChange !== null && (
                            <span className="text-[10px] text-emerald-300 font-normal">
                              ({newPurchaseTrendInfo.pricePercentChange.toFixed(1)}%)
                            </span>
                          )}
                        </div>
                      ) : (
                        <div
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-medium"
                          title="Price unchanged from previous purchase"
                        >
                          <Minus className="w-3 h-3" />
                          <span>No change</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 125.50"
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                />

                {/* Live price comparison breakdown card */}
                {newPurchaseTrendInfo && (
                  <div className={`mt-2.5 px-3.5 py-2.5 rounded-xl border text-xs space-y-1.5 animate-fade-in ${
                    newPurchaseTrendInfo.isFirstPurchase
                      ? 'bg-zinc-900/60 border-zinc-800'
                      : newPurchaseTrendInfo.priceTrend === 'increased'
                        ? 'bg-rose-950/30 border-rose-800/50'
                        : newPurchaseTrendInfo.priceTrend === 'decreased'
                          ? 'bg-emerald-950/30 border-emerald-800/50'
                          : 'bg-zinc-900/60 border-zinc-800'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 font-medium">New Unit Rate:</span>
                      <span className="font-mono font-bold text-white text-xs">
                        {newPurchaseTrendInfo.displayRate}
                      </span>
                    </div>

                    {!newPurchaseTrendInfo.isFirstPurchase && newPurchaseTrendInfo.prevRate !== null && (
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-800/60 text-[11px]">
                        <span className="text-zinc-400">Previous Unit Rate:</span>
                        <span className="font-mono text-zinc-300">
                          ₹{newPurchaseTrendInfo.prevRate.toFixed(2)}/{newPurchaseTrendInfo.stdUnit}
                        </span>
                      </div>
                    )}

                    {!newPurchaseTrendInfo.isFirstPurchase && newPurchaseTrendInfo.priceDiff !== null && (
                      <div className="flex items-center justify-between pt-0.5 text-xs font-semibold">
                        <span className="text-zinc-400 font-normal">Price Comparison:</span>
                        {newPurchaseTrendInfo.priceTrend === 'increased' && (
                          <span className="text-rose-400 font-bold font-mono inline-flex items-center gap-1">
                            <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                            Increased by +₹{newPurchaseTrendInfo.priceDiff.toFixed(2)}/{newPurchaseTrendInfo.stdUnit} ({newPurchaseTrendInfo.pricePercentChange! >= 0 ? `+${newPurchaseTrendInfo.pricePercentChange!.toFixed(1)}%` : `${newPurchaseTrendInfo.pricePercentChange!.toFixed(1)}%`})
                          </span>
                        )}
                        {newPurchaseTrendInfo.priceTrend === 'decreased' && (
                          <span className="text-emerald-400 font-bold font-mono inline-flex items-center gap-1">
                            <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                            Decreased by -₹{Math.abs(newPurchaseTrendInfo.priceDiff).toFixed(2)}/{newPurchaseTrendInfo.stdUnit} ({newPurchaseTrendInfo.pricePercentChange!.toFixed(1)}%)
                          </span>
                        )}
                        {newPurchaseTrendInfo.priceTrend === 'unchanged' && (
                          <span className="text-zinc-400 font-medium inline-flex items-center gap-1">
                            <Minus className="w-3 h-3" />
                            Same price as previous purchase
                          </span>
                        )}
                      </div>
                    )}

                    {newPurchaseTrendInfo.isFirstPurchase && (
                      <p className="text-[11px] text-zinc-500 pt-0.5">
                        First purchase for this item — establishes initial unit rate.
                      </p>
                    )}
                  </div>
                )}

                {formAmount && (!formUnitValue || parseFloat(formUnitValue) <= 0) && (
                  <p className="mt-1.5 text-[11px] text-zinc-500 leading-snug">
                    Enter unit size above to calculate unit rate and compare price trend.
                  </p>
                )}
              </div>

              {/* Product Expiry Date Checkbox & Date Picker */}
              <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formHasExpiry}
                    onChange={(e) => {
                      setFormHasExpiry(e.target.checked);
                      if (!e.target.checked) {
                        setFormExpiryDate('');
                      }
                    }}
                    className="w-4 h-4 rounded border-zinc-700 bg-zinc-800 text-yellow-400 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-yellow-400"
                  />
                  <span className="text-xs font-semibold text-zinc-300">
                    Does this product have an expiry date?
                  </span>
                </label>

                {formHasExpiry && (
                  <div className="pt-1 animate-fade-in space-y-1">
                    <label className="block text-[11px] font-medium text-zinc-400">
                      Pick Expiry Date <span className="text-yellow-400">*</span>
                    </label>
                    <input
                      type="date"
                      value={formExpiryDate}
                      onChange={(e) => setFormExpiryDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3.5 py-2 text-xs focus:outline-none font-medium cursor-pointer"
                      required={formHasExpiry}
                    />
                  </div>
                )}
              </div>

              {/* Upload Image */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Item Image
                </label>
                <div className="flex items-center gap-4">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageChange(e, 'add')}
                    className="hidden"
                    id="add-image-upload"
                  />
                  <label
                    htmlFor="add-image-upload"
                    className="cursor-pointer bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 transition"
                  >
                    Upload Image
                  </label>
                  {formImage && (
                    <div className="relative w-12 h-12 border border-zinc-800 rounded-lg overflow-hidden flex-shrink-0 bg-zinc-900">
                      <img src={formImage} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setFormImage('')}
                        className="absolute top-0 right-0 bg-red-600 hover:bg-red-700 text-white p-0.5 rounded-bl transition focus:outline-none"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsAddingCustomCategory(false);
                    setIsAddingCustomItem(false);
                    setFormHasExpiry(false);
                    setFormExpiryDate('');
                  }}
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white font-medium rounded-xl text-sm transition-colors focus:outline-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition-colors focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-1.5 justify-center">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </span>
                  ) : (
                    <span>Add Item</span>
                  )}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* 6. SOLD INVENTORY MODAL OVERLAY */}
      {isSoldModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-900 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            
            <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-yellow-400" />
                Sold Inventory Item
              </h3>
              <button 
                onClick={() => {
                  setIsSoldModalOpen(false);
                }}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSoldInventory} className="space-y-4 pt-2">
              
              {/* Custom Date Checkbox */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="sold-custom-date"
                    checked={soldUseCustomDate}
                    onChange={(e) => setSoldUseCustomDate(e.target.checked)}
                    className="w-4 h-4 rounded bg-zinc-900 border-zinc-800 text-yellow-400 focus:ring-yellow-400/50 cursor-pointer focus:ring-1"
                  />
                  <label htmlFor="sold-custom-date" className="text-sm font-semibold text-zinc-400 uppercase tracking-wider cursor-pointer select-none">
                    Custom Date
                  </label>
                </div>
                {soldUseCustomDate && (
                  <div className="animate-fade-in">
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                      Select Date
                    </label>
                    <input
                      type="date"
                      value={soldCustomDate}
                      onChange={(e) => setSoldCustomDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400 font-mono"
                    />
                  </div>
                )}
              </div>

              {/* Transaction Type Options Checkboxes */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Transaction Type
                </label>
                <div className="flex flex-wrap gap-4 bg-zinc-900/40 p-3 border border-zinc-900 rounded-xl">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={soldType === 'sold'}
                      onChange={() => handleSelectSoldType('sold')}
                      className="w-4 h-4 rounded bg-zinc-900 border-zinc-800 text-yellow-400 focus:ring-yellow-400/50 cursor-pointer focus:ring-1"
                    />
                    <span className="text-sm font-medium text-zinc-300">Sold</span>
                  </label>
                  
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={soldType === 'expired'}
                      onChange={() => handleSelectSoldType('expired')}
                      className="w-4 h-4 rounded bg-zinc-900 border-zinc-800 text-yellow-400 focus:ring-yellow-400/50 cursor-pointer focus:ring-1"
                    />
                    <span className="text-sm font-medium text-zinc-300">Expired</span>
                  </label>
                  
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={soldType === 'family eaten'}
                      onChange={() => handleSelectSoldType('family eaten')}
                      className="w-4 h-4 rounded bg-zinc-900 border-zinc-800 text-yellow-400 focus:ring-yellow-400/50 cursor-pointer focus:ring-1"
                    />
                    <span className="text-sm font-medium text-zinc-300">Family Eaten</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={soldType === 'wastage'}
                      onChange={() => handleSelectSoldType('wastage')}
                      className="w-4 h-4 rounded bg-zinc-900 border-zinc-800 text-yellow-400 focus:ring-yellow-400/50 cursor-pointer focus:ring-1"
                    />
                    <span className="text-sm font-medium text-zinc-300">Wastage</span>
                  </label>
                </div>
              </div>

              {/* Category Select */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Category
                  </label>
                  <div className="relative">
                    <select
                      value={soldCategory}
                      onChange={(e) => setSoldCategory(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400/50 cursor-pointer appearance-none"
                    >
                      <option value="" disabled>-- Select Category --</option>
                      {categoriesList.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                  </div>
                </div>

                {/* Item Name Dropdown */}
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Item Name
                  </label>
                  <div className="relative">
                    <select
                      value={soldItemName}
                      disabled={!soldCategory}
                      onChange={(e) => setSoldItemName(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400/50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed appearance-none"
                    >
                      <option value="" disabled>-- Select Item --</option>
                      {currentSoldCategoryItems.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                  </div>
                </div>

                {/* Selected Item Info: Unit Rate & Image */}
                {soldCategory && soldItemName && targetItem && (
                  <div className="flex items-center gap-3 p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl animate-fade-in">
                    <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden flex-shrink-0">
                      {(soldImage || targetItem.image) ? (
                        <img src={soldImage || targetItem.image} alt={soldItemName} className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-5 h-5 text-zinc-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-400">Unit Rate:</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-yellow-400 font-mono font-bold text-xs tracking-wide">
                          {targetItem.unitRateDisplay && targetItem.unitRateDisplay !== '-' ? targetItem.unitRateDisplay : '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] text-zinc-500">Current Stock:</span>
                        <span className="text-xs font-semibold text-emerald-400 font-mono">{targetItem.unit}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-fade-in">
                  {soldType === 'wastage' ? (
                    <>
                      {/* Left: Current Stock in Kitchen (User Inputs Physical Stock) */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-xs font-bold text-amber-400 uppercase tracking-wider">
                            Current Stock in Kitchen
                          </label>
                          <span className="text-[10px] font-semibold text-zinc-400 tracking-normal font-mono">
                            Sys: {soldCurrentStock || '0'} {soldUnitType}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder={soldCurrentStock ? `e.g. ${Math.max(0, Math.round(((parseFloat(soldCurrentStock) || 0) * 0.8) * 10) / 10)}` : 'e.g. 200'}
                            className="w-1/2 bg-zinc-900 border border-amber-500/60 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 font-medium"
                            value={soldKitchenStock}
                            onChange={(e) => handleKitchenStockChange(e.target.value)}
                          />
                          <select
                            value={soldUnitType}
                            disabled
                            className="w-1/2 bg-zinc-900/50 border border-zinc-800/80 text-zinc-400 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none cursor-not-allowed"
                          >
                            <option value="gm">gm</option>
                            <option value="kg">kg</option>
                            <option value="litre">litre</option>
                            <option value="piece">piece</option>
                          </select>
                        </div>
                      </div>

                      {/* Right: Wastage Quantity (Auto-calculated from Kitchen Stock) */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                          Wastage Quantity
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Auto-calculated"
                            className="w-1/2 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400"
                            value={soldUnitValue}
                            onChange={(e) => handleWastageQuantityChange(e.target.value)}
                          />
                          <select
                            value={soldUnitType}
                            disabled
                            className="w-1/2 bg-zinc-900/50 border border-zinc-800/80 text-zinc-400 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none cursor-not-allowed"
                          >
                            <option value="gm">gm</option>
                            <option value="kg">kg</option>
                            <option value="litre">litre</option>
                            <option value="piece">piece</option>
                          </select>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Left: Unit Size */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                          Unit Size
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="e.g. 500"
                            className="w-1/2 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400"
                            value={soldUnitValue}
                            onChange={(e) => setSoldUnitValue(e.target.value)}
                          />
                          <select
                            value={soldUnitType}
                            onChange={(e) => setSoldUnitType(e.target.value)}
                            className="w-1/2 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400 cursor-pointer"
                          >
                            <option value="gm">gm</option>
                            <option value="kg">kg</option>
                            <option value="litre">litre</option>
                            <option value="piece">piece</option>
                          </select>
                        </div>
                      </div>

                      {/* Right: Current Stock Quantity */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                          Current Stock ({targetItem ? targetItem.unit : '0'})
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            readOnly
                            className="w-1/2 bg-zinc-900/50 border border-zinc-800/80 text-zinc-400 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none cursor-not-allowed"
                            value={soldCurrentStock}
                          />
                          <select
                            value={soldUnitType}
                            disabled
                            className="w-1/2 bg-zinc-900/50 border border-zinc-800/80 text-zinc-400 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none cursor-not-allowed"
                          >
                            <option value="gm">gm</option>
                            <option value="kg">kg</option>
                            <option value="litre">litre</option>
                            <option value="piece">piece</option>
                          </select>
                        </div>
                      </div>
                    </>
                  )}
                </div>


                {/* Upload Image (Only for Sold) */}
                {soldType === 'sold' && (
                  <div className="animate-fade-in">
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                      Transaction Receipt / Image
                    </label>
                    <div className="flex items-center gap-4">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageChange(e, 'sold')}
                        className="hidden"
                        id="sold-image-upload"
                      />
                      <label
                        htmlFor="sold-image-upload"
                        className="cursor-pointer bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 transition"
                      >
                        Upload Image
                      </label>
                      {soldImage && (
                        <div className="relative w-12 h-12 border border-zinc-800 rounded-lg overflow-hidden flex-shrink-0 bg-zinc-900">
                          <img src={soldImage} alt="Preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setSoldImage('')}
                            className="absolute top-0 right-0 bg-red-650 hover:bg-red-700 text-white p-0.5 rounded-bl transition focus:outline-none"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 justify-end pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsSoldModalOpen(false);
                  }}
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white font-medium rounded-xl text-sm transition-colors focus:outline-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition-colors focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-1.5 justify-center">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </span>
                  ) : (
                    <span>Update</span>
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* 8. EDIT INVENTORY ITEM MODAL OVERLAY */}
      {isEditModalOpen && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-900 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            
            <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Pencil className="w-5 h-5 text-yellow-400" />
                Edit Inventory Item
              </h3>
              <button 
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingItem(null);
                }}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateItem} className="space-y-4 pt-2">
              {/* Category (Read-only) */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Category
                </label>
                <input
                  type="text"
                  readOnly
                  value={editingItem.category}
                  className="w-full bg-zinc-900/50 border border-zinc-800/80 text-zinc-400 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none cursor-not-allowed"
                />
              </div>

              {/* Item Name */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Item Name
                </label>
                <input
                  type="text"
                  value={editItemName}
                  onChange={(e) => setEditItemName(e.target.value)}
                  placeholder="Enter item name"
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400"
                  required
                />
              </div>

              {/* Item Image */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Item Image
                </label>
                <div className="flex items-center gap-4">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setEditItemImageFile(file);
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setEditItemImage(reader.result as string);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    className="hidden"
                    id="edit-image-upload"
                  />
                  <label
                    htmlFor="edit-image-upload"
                    className="cursor-pointer bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 transition"
                  >
                    Upload Image
                  </label>
                  {editItemImage && (
                    <div className="relative w-14 h-14 border border-zinc-800 rounded-xl overflow-hidden flex-shrink-0 bg-zinc-900">
                      <img src={editItemImage} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setEditItemImage('');
                          setEditItemImageFile(null);
                        }}
                        className="absolute top-0 right-0 bg-red-600 hover:bg-red-700 text-white p-0.5 rounded-bl transition focus:outline-none"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 justify-end pt-4 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingItem(null);
                  }}
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white font-medium rounded-xl text-sm transition-colors focus:outline-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingItem}
                  className="px-4 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition-colors focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUpdatingItem ? (
                    <span className="flex items-center gap-1.5 justify-center">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating...</span>
                    </span>
                  ) : (
                    <span>Update Item</span>
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* 7. SALES HISTORY MODAL OVERLAY */}
      {isHistoryModalOpen && historyItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-4xl bg-zinc-950 border border-zinc-900 rounded-2xl p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-yellow-400" />
                  History: <span className="text-yellow-400 font-semibold">{historyItem.name}</span>
                </h3>
              </div>
              <button 
                onClick={() => setIsHistoryModalOpen(false)}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Selector */}
            <div className="flex border-b border-zinc-900 gap-2">
              <button
                type="button"
                onClick={() => setHistoryTab('incoming')}
                className={`px-4 py-2 text-sm font-bold uppercase tracking-wider transition-all border-b-2 focus:outline-none cursor-pointer ${
                  historyTab === 'incoming'
                    ? 'border-yellow-400 text-yellow-400 font-bold'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Incoming
              </button>
              <button
                type="button"
                onClick={() => setHistoryTab('sales')}
                className={`px-4 py-2 text-sm font-bold uppercase tracking-wider transition-all border-b-2 focus:outline-none cursor-pointer ${
                  historyTab === 'sales'
                    ? 'border-yellow-400 text-yellow-400 font-bold'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Sales
              </button>
            </div>

            {/* Timeframe Filter Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-zinc-900/30 p-4 border border-zinc-900 rounded-xl">
              <div className="flex-1 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                  Filter Timeframe
                </span>
                <select
                  value={historyDateFilter}
                  onChange={(e) => setHistoryDateFilter(e.target.value)}
                  className="bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-yellow-400 cursor-pointer"
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="year">This Year</option>
                  <option value="custom">Custom Range</option>
                </select>

                {historyDateFilter === 'custom' && (
                  <div className="flex flex-wrap items-center gap-2 animate-fade-in pl-0 sm:pl-4">
                    <span className="text-xs text-zinc-400 font-semibold">From</span>
                    <input
                      type="date"
                      value={historyFromDate}
                      onChange={(e) => setHistoryFromDate(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 text-white rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400 font-mono"
                    />
                    <span className="text-xs text-zinc-400 font-semibold">To</span>
                    <input
                      type="date"
                      value={historyToDate}
                      onChange={(e) => setHistoryToDate(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 text-white rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400 font-mono"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Aggregated stats cards */}
            {historyTab === 'incoming' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Stat Card 1: Total volume received */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Total Volume Received</span>
                  <span className="text-3xl font-black text-yellow-400 mt-1">{totalIncomingVolume} {historyUnitLabel}</span>
                  <span className="text-xs text-zinc-500 mt-1">Sum of incoming unit volume</span>
                </div>

                {/* Stat Card 2: Total purchase amount */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Total Purchase Cost</span>
                  <span className="text-3xl font-black text-white mt-1">₹{totalIncomingAmount.toFixed(2)}</span>
                  <span className="text-xs text-zinc-500 mt-1">Total cost of stock additions</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Outgoing Card 1: Sold */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Sold</span>
                  <div className="mt-2 space-y-1">
                    <div className="text-sm font-semibold text-zinc-400">
                      Volume: <span className="text-yellow-400 font-bold">{totalVolumeSold} {historyUnitLabel}</span>
                    </div>
                    <div className="text-sm font-semibold text-zinc-400">
                      Revenue: <span className="text-white font-bold">₹{totalAmountSold.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Outgoing Card 2: Expired */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Expired</span>
                  <div className="mt-2 space-y-1">
                    <div className="text-sm font-semibold text-zinc-400">
                      Volume: <span className="text-yellow-400 font-bold">{totalVolumeExpired} {historyUnitLabel}</span>
                    </div>
                    <div className="text-sm font-semibold text-zinc-400">
                      Amount Gone: <span className="text-white font-bold">₹{totalAmountExpired.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Outgoing Card 3: Wastage */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Wastage</span>
                  <div className="mt-2 space-y-1">
                    <div className="text-sm font-semibold text-zinc-400">
                      Volume: <span className="text-yellow-400 font-bold">{totalVolumeWasted} {historyUnitLabel}</span>
                    </div>
                    <div className="text-sm font-semibold text-zinc-400">
                      Amount Gone: <span className="text-white font-bold">₹{totalAmountWasted.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Outgoing Card 4: Family Eaten */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Family Eaten</span>
                  <div className="mt-2 space-y-1">
                    <div className="text-sm font-semibold text-zinc-400">
                      Volume: <span className="text-yellow-400 font-bold">{totalVolumeEaten} {historyUnitLabel}</span>
                    </div>
                    <div className="text-sm font-semibold text-zinc-400">
                      Amount Gone: <span className="text-white font-bold">₹{totalAmountEaten.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Log Table */}
            <div className="bg-zinc-950 border border-zinc-900 rounded-xl overflow-hidden shadow-lg">
              <div className="max-h-64 overflow-y-auto overflow-x-auto">
                <table className="min-w-full divide-y divide-zinc-900 text-left text-sm">
                  <thead className="bg-zinc-900/50">
                    {historyTab === 'incoming' ? (
                      <tr>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[16%] text-xs">Date Added</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[10%] text-xs">Image</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[16%] text-xs">Transaction Type</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[16%] text-xs">Unit Size</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider text-center w-[14%] text-xs">Unit Rate</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider text-center w-[14%] text-xs">Expiry Date</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider text-right w-[14%] text-xs">Amount (₹)</th>
                      </tr>
                    ) : (
                      <tr>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[20%] text-xs">Date</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[15%] text-xs">Image</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[25%] text-xs">Transaction Type</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider w-[20%] text-xs">Qty</th>
                        <th className="px-4 py-3.5 text-zinc-300 font-bold uppercase tracking-wider text-right w-[20%] text-xs">Revenue (₹)</th>
                      </tr>
                    )}
                  </thead>
                  <tbody className="divide-y divide-zinc-900 text-zinc-300 text-sm">
                    {historyTab === 'incoming' ? (
                      activeFilteredIncoming.length > 0 ? (
                        activeFilteredIncoming.map((incoming) => (
                          <tr key={incoming.id} className="hover:bg-zinc-900/40">
                            <td className="px-4 py-3 font-mono w-[16%]">{incoming.date}</td>
                            <td className="px-4 py-3 w-[10%]">
                              {historyItem.image ? (
                                <img src={historyItem.image} alt={historyItem.name} className="w-8 h-8 rounded object-cover border border-zinc-800" />
                              ) : (
                                <div className="w-8 h-8 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 w-[16%]">
                              <span className="px-2.5 py-1 rounded-full text-xs font-semibold border bg-zinc-900/40 border-zinc-800 text-zinc-300 animate-fade-in">
                                Incoming
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono w-[16%]">{incoming.unitValue} {incoming.unitType}</td>
                            <td className="px-4 py-3 text-center font-mono font-bold text-yellow-400 text-xs w-[14%]">
                              {(() => {
                                const t = (incoming.unitType || '').toLowerCase().trim();
                                if (incoming.unitValue <= 0 || incoming.amount <= 0) return '-';
                                if (t === 'gm' || t === 'gram' || t === 'grams') {
                                  return `₹${(incoming.amount / (incoming.unitValue / 1000)).toFixed(2)}/kg`;
                                }
                                if (t === 'kg' || t === 'kilogram' || t === 'kgs') {
                                  return `₹${(incoming.amount / incoming.unitValue).toFixed(2)}/kg`;
                                }
                                if (t === 'ml' || t === 'millilitre' || t === 'milliliter') {
                                  return `₹${(incoming.amount / (incoming.unitValue / 1000)).toFixed(2)}/litre`;
                                }
                                if (t === 'litre' || t === 'liter' || t === 'l') {
                                  return `₹${(incoming.amount / incoming.unitValue).toFixed(2)}/litre`;
                                }
                                if (t === 'piece' || t === 'peice' || t === 'pc' || t === 'pcs') {
                                  return `₹${(incoming.amount / incoming.unitValue).toFixed(2)}/piece`;
                                }
                                return `₹${(incoming.amount / incoming.unitValue).toFixed(2)}/${t}`;
                              })()}
                            </td>
                            <td className="px-4 py-3 text-center font-mono text-xs w-[14%]">
                              {incoming.expiryDate ? (
                                <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-200">
                                  {incoming.expiryDate}
                                </span>
                              ) : (
                                <span className="text-zinc-500 font-mono">
                                  No Expiry
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-white w-[14%]">₹{incoming.amount.toFixed(2)}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-zinc-400 text-sm">
                            No stock additions logged in the selected range.
                          </td>
                        </tr>
                      )
                    ) : (
                      activeFilteredSales.length > 0 ? (
                        activeFilteredSales.map((sale) => {
                          return (
                            <tr key={sale.id} className="hover:bg-zinc-900/40">
                              <td className="px-4 py-3 font-mono w-[20%]">{sale.date}</td>
                              <td className="px-4 py-3 w-[15%]">
                                {sale.image ? (
                                  <a href={sale.image} target="_blank" rel="noreferrer" className="inline-block hover:opacity-80">
                                    <img src={sale.image} alt="Receipt Preview" className="w-8 h-8 rounded object-cover border border-zinc-800" />
                                  </a>
                                ) : (
                                  <div className="w-8 h-8 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500" title="No Receipt Image">
                                    <Package className="w-4 h-4" />
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 w-[25%]">
                                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                  sale.type === 'expired' 
                                    ? 'bg-red-950/40 border-red-900/50 text-red-400' 
                                    : sale.type === 'family eaten'
                                    ? 'bg-blue-950/40 border-blue-900/50 text-blue-400'
                                    : sale.type === 'wastage'
                                    ? 'bg-amber-950/40 border-amber-900/50 text-amber-400'
                                    : 'bg-emerald-950/40 border-emerald-900/50 text-emerald-400'
                                }`}>
                                  {sale.type === 'expired'
                                    ? 'Expired'
                                    : sale.type === 'family eaten'
                                    ? 'Family Eaten'
                                    : sale.type === 'wastage'
                                    ? 'Wastage'
                                    : 'Sold'}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono w-[20%]">{sale.unitValue} {sale.unitType}</td>
                              <td className="px-4 py-3 text-right font-mono font-bold text-white w-[20%]">₹{sale.amount.toFixed(2)}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-4 py-12 text-center text-zinc-400 text-sm">
                            No sales transactions logged in the selected range.
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Close Button */}
            <div className="flex justify-end border-t border-zinc-900 pt-4">
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-sm font-semibold focus:outline-none transition cursor-pointer"
              >
                Close History
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ================= FILTER INVENTORY MODAL ================= */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-6">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-wide">Filter Inventory</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Filter items by category and purchase/sale date</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1.5 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Options */}
            <div className="space-y-5">
              
              {/* Category Filter */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Category
                </label>
                <div className="relative">
                  <select
                    value={tempCategoryFilter}
                    onChange={(e) => setTempCategoryFilter(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-3.5 pr-10 py-2.5 text-sm font-semibold focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400/50 cursor-pointer appearance-none"
                  >
                    <option value="All">All Categories</option>
                    {uniqueCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                </div>
              </div>

              {/* Date Range Filter */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-yellow-400" />
                    <span>Date Range</span>
                  </label>
                  
                  {/* Quick Presets */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleApplyDatePreset('today')}
                      className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white transition cursor-pointer"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyDatePreset('week')}
                      className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white transition cursor-pointer"
                    >
                      7 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyDatePreset('month')}
                      className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white transition cursor-pointer"
                    >
                      This Month
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">From Date</span>
                    <input
                      type="date"
                      value={tempFromDate}
                      onChange={(e) => setTempFromDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400/50 cursor-pointer font-medium"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">To Date</span>
                    <input
                      type="date"
                      value={tempToDate}
                      onChange={(e) => setTempToDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400/50 cursor-pointer font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Price Trend Filter */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Price Trend (Vs Previous Purchase)</span>
                  {tempPriceTrendFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setTempPriceTrendFilter('ALL')}
                      className="text-[10px] text-yellow-400 hover:underline font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTempPriceTrendFilter('ALL')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      tempPriceTrendFilter === 'ALL'
                        ? 'bg-yellow-400/15 border-yellow-400 text-yellow-400 shadow-sm'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    <span>All Items</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTempPriceTrendFilter('INCREASED')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      tempPriceTrendFilter === 'INCREASED'
                        ? 'bg-rose-950/50 border-rose-600 text-rose-400 shadow-sm'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800'
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-rose-400" />
                    <span>Price Increased</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTempPriceTrendFilter('DECREASED')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      tempPriceTrendFilter === 'DECREASED'
                        ? 'bg-emerald-950/50 border-emerald-600 text-emerald-400 shadow-sm'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800'
                    }`}
                  >
                    <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Price Decreased</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTempPriceTrendFilter('UNCHANGED')}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      tempPriceTrendFilter === 'UNCHANGED'
                        ? 'bg-zinc-800 border-zinc-600 text-zinc-200 shadow-sm'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>No Change</span>
                  </button>
                </div>
              </div>

            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-900">
              <button
                type="button"
                onClick={handleResetModalFilters}
                className="px-3.5 py-2 text-zinc-400 hover:text-white text-xs font-bold rounded-xl hover:bg-zinc-900 transition focus:outline-none cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFilterModalOpen(false)}
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-semibold rounded-xl text-sm transition focus:outline-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyModalFilters}
                  className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition focus:outline-none cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98]"
                >
                  Apply Filters
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
