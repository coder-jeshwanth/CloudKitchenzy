import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Users,
  UserPlus,
  TrendingUp,
  Coins,
  Package,
  CheckCircle2,
  Clock,
  Search,
  ArrowRight,
  ArrowLeft,
  X,
  Upload,
  RefreshCw,
  Eye,
  CheckSquare,
  Square,
  MinusSquare,
  ShieldCheck,
  Layers,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  Calendar,
  Receipt,
  ShoppingBag,
  Box,
  Utensils,
  History,
  Edit3,
  Wallet,
  IndianRupee,
  Lock
} from 'lucide-react';
import {
  BASE_URL,
  fetchAllFoodItems,
  fetchInvestFoodItems,
  fetchMenuCategories,
  fetchCategoriesAndItems,
  fetchAllIncomingInventory,
  fetchPackagingAll,
  fetchAllPackagingPurchases,
  fetchOrdersAll,
  fetchInvestOrders,
  fetchPlanOrders,
  fetchDeliveryApps,
  addIncomingInventory,
  addPackaging,
  fetchRecipes,
  addCategory,
  addItem,
  fetchInvestPartners,
  createInvestPartner,
  deleteInvestPartner,
  fetchInvestmentPlans,
  createInvestmentPlan,
  updateInvestmentPlan,
  deleteInvestmentPlan,
  fetchInvestStockOwnership,
  createInvestStockOwnership,
  fetchPayoutsAll,
  fetchInvestPartnerPayments,
  createInvestPartnerPayment,
  deleteInvestPartnerPayment
} from '../apiConfig';

// ==========================================
// TYPE DEFINITIONS
// ==========================================

export interface Partner {
  id: string;
  name: string;
  photo?: string;
  phone?: string;
  email?: string;
  notes?: string;
  createdAt: string;
}

export interface AggregatedIngredient {
  inventoryItemId: number;
  itemName: string;
  categoryName?: string;
  volumePerPlate: number;
  unit: string;
  costPerUnit: number;
  stdUnit: string;
  costPerPlate: number;
  totalRequiredVolume: number;
  totalEstimatedCost: number;
  inventoryCategoryId?: number;
}

export interface AggregatedPackaging {
  packagingItemId: number;
  name: string;
  quantityPerPlate: number;
  unitType: string;
  pricePerPiece: number;
  costPerPlate: number;
  totalRequiredQuantity: number;
  totalEstimatedCost: number;
}

export interface SelectedInvestInventoryItem {
  inventoryItemId: number;
  itemName: string;
  categoryName?: string;
  categoryId?: number;
  volume: number;
  unit: string;
  costPerUnit: number;
  stdUnit: string;
  investedAmount: number;
  source: 'existing' | 'newly_added';
}

export interface SelectedInvestPackagingItem {
  packagingItemId: number;
  name: string;
  quantity: number;
  unitType: string;
  pricePerPiece: number;
  investedAmount: number;
  source: 'existing' | 'newly_added' | 'carried_forward';
}

export interface CapturedOrderItemDetail {
  foodItemId: number;
  foodItemName: string;
  variantName?: string;
  quantity: number;
  grossAmount: number;
  commissionAmount: number;
  kitchenRevenue: number;
}

export interface CapturedOrderDetail {
  orderId: number;
  orderNumber: string;
  platformName: string;
  commissionRate: number;
  createdAt: string;
  orderTotalAmount: number;
  fullOrderKitchenRevenue: number;
  otherItemsCount: number;
  matchedItems: CapturedOrderItemDetail[];
  matchedItemGross: number;
  matchedItemCommission: number;
  matchedKitchenRevenue: number;
  matchedPlates: number;
  runningKitchenRevenue: number;
  runningStatus: 'recovering' | 'profit';
}

export interface InvestmentPlan {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerPhoto?: string;
  planTitle: string;
  investmentMode?: 'food_item' | 'inventory_packaging';
  selectedCategoryIds: number[];
  selectedFoodItemIds: number[];
  selectedVariantKeys?: string[];
  selectedVariantNames?: string[];
  selectedItemNames: string[];
  targetPlates: number;
  totalInvestment: number;
  projectedRevenue: number;
  targetProfit: number;
  roiPercentage: number;
  estimatedDays: number;
  dailySalesVelocity: number;
  ingredients: AggregatedIngredient[];
  packagings: AggregatedPackaging[];
  stockFunded: boolean;
  stockFundedAt?: string;
  inventoryAlreadyInDb?: boolean;
  inventoryAddedDate?: string;
  packagingAlreadyInDb?: boolean;
  packagingAddedDate?: string;
  status: 'ACTIVE' | 'COMPLETED' | 'PAUSED' | 'ONGOING';
  amountReceived?: number;
  extraAmount?: number;
  remainingPackaging?: string;
  completedAt?: string;
  ownershipRecords?: StockOwnershipRecord[];
  createdAt: string;
}

export interface StockOwnershipRecord {
  id: string;
  partnerId: string;
  partnerName: string;
  planId?: string;
  itemType: 'inventory' | 'packaging';
  itemId: number;
  itemName: string;
  quantity: number;
  unit: string;
  amount: number;
  timestamp: string;
}

export interface PartnerPaymentRecord {
  id: string;
  planId: string;
  partnerId: string;
  partnerName: string;
  orderId?: number;
  orderNumber?: string;
  payoutId?: number;
  orderInvestmentAmount?: number;
  amountPaid: number;
  notes?: string;
  paidAt: string;
}

interface PlatformPayoutRecord {
  id: number;
  platform: string;
  amount: number;
  payoutDate: string;
  periodFrom?: string;
  periodTo?: string;
  notes?: string;
}

interface InvestMoreProps {
  triggerToast?: (message: string) => void;
}

// ==========================================
// STORAGE SERVICE KEYS & HELPERS
// ==========================================
const STORAGE_KEYS = {
  PARTNERS: 'hungryyard_invest_partners',
  PLANS: 'hungryyard_invest_plans',
  OWNERSHIP: 'hungryyard_stock_ownership',
  PARTNER_PAYMENTS: 'hungryyard_invest_partner_payments'
};

const getStoredPartners = (): Partner[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PARTNERS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

const saveStoredPartners = (list: Partner[]) => {
  try {
    localStorage.setItem(STORAGE_KEYS.PARTNERS, JSON.stringify(list));
  } catch (e) {
    console.error('Failed to save partners:', e);
  }
};

const getStoredPlans = (): InvestmentPlan[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PLANS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

const saveStoredPlans = (list: InvestmentPlan[]) => {
  try {
    localStorage.setItem(STORAGE_KEYS.PLANS, JSON.stringify(list));
  } catch (e) {
    console.error('Failed to save plans:', e);
  }
};

const getStoredOwnership = (): StockOwnershipRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OWNERSHIP);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

const saveStoredOwnership = (list: StockOwnershipRecord[]) => {
  try {
    localStorage.setItem(STORAGE_KEYS.OWNERSHIP, JSON.stringify(list));
  } catch (e) {
    console.error('Failed to save stock ownership:', e);
  }
};

const getStoredPartnerPayments = (): PartnerPaymentRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PARTNER_PAYMENTS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

const saveStoredPartnerPayments = (list: PartnerPaymentRecord[]) => {
  try {
    localStorage.setItem(STORAGE_KEYS.PARTNER_PAYMENTS, JSON.stringify(list));
  } catch (e) {
    console.error('Failed to save partner payments:', e);
  }
};

// Parse linked Order IDs from platform payout notes e.g. "Weekly settlement [OrderIDs: 101,102]"
const parsePayoutOrderIds = (rawNotes?: string): number[] => {
  if (!rawNotes) return [];
  const match = rawNotes.match(/\[OrderIDs:\s*([0-9,\s]+)\]/i);
  if (!match) return [];
  return match[1]
    .split(',')
    .map(s => parseInt(s.trim(), 10))
    .filter(n => !isNaN(n));
};

// Standard unit conversions
const normalizeUnit = (u?: string): string => {
  if (!u) return 'Kg';
  const clean = u.trim().toLowerCase();
  if (clean === 'gm' || clean === 'g' || clean === 'grams' || clean === 'gram') return 'gm';
  if (clean === 'kg' || clean === 'kgs' || clean === 'kilogram') return 'Kg';
  if (clean === 'ml' || clean === 'millilitre' || clean === 'milliliter') return 'ml';
  if (clean === 'litre' || clean === 'liter' || clean === 'l' || clean === 'litres' || clean === 'liters') return 'Litre';
  if (clean === 'piece' || clean === 'peice' || clean === 'pc' || clean === 'pcs' || clean === 'box' || clean === 'count') return 'Piece';
  return u;
};

const calculateStandardUnitRate = (unitVal: number, unitType: string, txAmount: number) => {
  const t = (unitType || '').toLowerCase().trim();
  if (unitVal <= 0 || txAmount <= 0) {
    return { rate: 0, stdUnit: t || 'unit' };
  }
  if (t === 'gm' || t === 'gram' || t === 'grams') {
    const kgVal = unitVal / 1000;
    return { rate: txAmount / kgVal, stdUnit: 'kg' };
  }
  if (t === 'kg' || t === 'kilogram' || t === 'kgs') {
    return { rate: txAmount / unitVal, stdUnit: 'kg' };
  }
  if (t === 'ml' || t === 'millilitre' || t === 'milliliter') {
    const litreVal = unitVal / 1000;
    return { rate: txAmount / litreVal, stdUnit: 'litre' };
  }
  if (t === 'litre' || t === 'liter' || t === 'l' || t === 'litres' || t === 'liters') {
    return { rate: txAmount / unitVal, stdUnit: 'litre' };
  }
  if (t === 'piece' || t === 'peice' || t === 'pc' || t === 'pcs' || t === 'packet' || t === 'pkt' || t === 'box' || t === 'count' || t === 'unit') {
    const label = (t === 'peice' || t === 'pc' || t === 'pcs') ? 'piece' : t;
    return { rate: txAmount / unitVal, stdUnit: label };
  }
  return { rate: txAmount / unitVal, stdUnit: t || 'unit' };
};

const calculateVolumeCost = (volume: number | '', unit: string, rate: number, stdUnit: string): number => {
  const dUnit = (stdUnit || 'kg').toLowerCase().trim();
  const sUnit = (unit || 'kg').toLowerCase().trim();
  const rawVolume = typeof volume === 'number' ? volume : parseFloat(volume as any);
  let effectiveVolume = isNaN(rawVolume) ? 0 : rawVolume;

  if ((sUnit === 'gm' || sUnit === 'g') && (dUnit === 'kg' || dUnit === 'kilogram' || dUnit === 'kgs')) {
    effectiveVolume = effectiveVolume / 1000;
  } else if ((sUnit === 'kg' || sUnit === 'kilogram' || sUnit === 'kgs') && (dUnit === 'gm' || dUnit === 'g')) {
    effectiveVolume = effectiveVolume * 1000;
  } else if (sUnit === 'ml' && (dUnit === 'litre' || dUnit === 'liter' || dUnit === 'l' || dUnit === 'litres')) {
    effectiveVolume = effectiveVolume / 1000;
  } else if ((sUnit === 'litre' || sUnit === 'liter' || sUnit === 'l' || sUnit === 'litres') && dUnit === 'ml') {
    effectiveVolume = effectiveVolume * 1000;
  } else if ((sUnit === 'gm' || sUnit === 'g') && (dUnit === 'piece' || dUnit === 'pc' || dUnit === 'pcs' || dUnit === 'packet' || dUnit === 'pkt')) {
    effectiveVolume = effectiveVolume / 100;
  } else if ((sUnit === 'kg' || sUnit === 'kgs') && (dUnit === 'piece' || dUnit === 'pc' || dUnit === 'pcs' || dUnit === 'packet' || dUnit === 'pkt')) {
    effectiveVolume = effectiveVolume * 10;
  }
  return Math.round(effectiveVolume * rate * 100) / 100;
};

// Unit volume conversion helper
const convertVolume = (volume: number, fromUnit: string, toUnit: string): number => {
  if (!volume || isNaN(volume)) return 0;
  const f = (fromUnit || '').toLowerCase().trim();
  const t = (toUnit || '').toLowerCase().trim();
  if (f === t || !f || !t) return volume;

  // Weight: gm <-> kg
  if ((f === 'gm' || f === 'g' || f === 'gram' || f === 'grams') && (t === 'kg' || t === 'kilogram' || t === 'kgs')) {
    return volume / 1000;
  }
  if ((f === 'kg' || f === 'kilogram' || f === 'kgs') && (t === 'gm' || t === 'g' || t === 'gram' || t === 'grams')) {
    return volume * 1000;
  }

  // Volume: ml <-> litre
  if ((f === 'ml' || f === 'millilitre' || f === 'milliliter') && (t === 'litre' || t === 'liter' || t === 'l' || t === 'litres' || t === 'liters')) {
    return volume / 1000;
  }
  if ((f === 'litre' || f === 'liter' || f === 'l' || f === 'litres' || f === 'liters') && (t === 'ml' || t === 'millilitre' || t === 'milliliter')) {
    return volume * 1000;
  }

  return volume;
};

// Variant key helper
const getVariantKey = (foodItemId: number, variantId?: number | string, variantName?: string) => {
  return `${foodItemId}_${variantId || variantName || 'default'}`;
};

// Check if a food item belongs to a specific category
const itemMatchesCategory = (item: any, catId: number): boolean => {
  if (Array.isArray(item.categoryIds) && item.categoryIds.some((cid: any) => Number(cid) === Number(catId))) return true;
  if (item.categoryId !== undefined && item.categoryId !== null && Number(item.categoryId) === Number(catId)) return true;
  if (Array.isArray(item.categories) && item.categories.some((c: any) => Number(c.id || c) === Number(catId))) return true;
  return false;
};

// Variant price helper
const getVariantPrice = (variant: any, item: any): number => {
  if (variant.channelPrices && Array.isArray(variant.channelPrices) && variant.channelPrices.length > 0) {
    const p = variant.channelPrices[0]?.price;
    const num = typeof p === 'number' ? p : parseFloat(p);
    if (!isNaN(num) && num > 0) return num;
  }
  if (typeof variant.price === 'number' && variant.price > 0) return variant.price;
  const vParsed = parseFloat(variant.price);
  if (!isNaN(vParsed) && vParsed > 0) return vParsed;

  if (typeof item.price === 'number' && item.price > 0) return item.price;
  const itemParsed = parseFloat(item.price);
  if (!isNaN(itemParsed) && itemParsed > 0) return itemParsed;

  if (item.channelPrices && Array.isArray(item.channelPrices) && item.channelPrices.length > 0) {
    const cp = item.channelPrices[0]?.price;
    const cpNum = typeof cp === 'number' ? cp : parseFloat(cp);
    if (!isNaN(cpNum) && cpNum > 0) return cpNum;
  }
  return 120;
};

// ==========================================
// MAIN COMPONENT
// ==========================================
export const InvestMore: React.FC<InvestMoreProps> = ({ triggerToast: parentTriggerToast }) => {
  // Local Toast Helper
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const triggerToast = (msg: string) => {
    if (parentTriggerToast) {
      parentTriggerToast(msg);
    } else {
      setToastMessage(msg);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  // Active View Tabs
  const [activeTab, setActiveTab] = useState<'partners' | 'plans'>('partners');
  const [selectedPartnerFilter, setSelectedPartnerFilter] = useState<string>('all');
  const [selectedPlatformFilter, setSelectedPlatformFilter] = useState<string>('all');
  const [openStocksPlans, setOpenStocksPlans] = useState<Record<string, boolean>>({});

  // Core Data States
  const [partners, setPartners] = useState<Partner[]>([]);
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [ownershipRecords, setOwnershipRecords] = useState<StockOwnershipRecord[]>([]);
  const [payouts, setPayouts] = useState<PlatformPayoutRecord[]>([]);
  const [partnerPayments, setPartnerPayments] = useState<PartnerPaymentRecord[]>([]);

  // Menu, Inventory, Packaging & Orders Data
  const [categories, setCategories] = useState<any[]>([]);
  const [foodItems, setFoodItems] = useState<any[]>([]);
  const [inventoryOptions, setInventoryOptions] = useState<any[]>([]);
  const [rawDbCategories, setRawDbCategories] = useState<any[]>([]);
  const [packagingOptions, setPackagingOptions] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [deliveryApps, setDeliveryApps] = useState<any[]>([]);
  const [availableRecipes, setAvailableRecipes] = useState<any[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);

  // Modals
  const [isAddPartnerModalOpen, setIsAddPartnerModalOpen] = useState<boolean>(false);
  const [isInvestModalOpen, setIsInvestModalOpen] = useState<boolean>(false);
  const [selectedPartnerForInvest, setSelectedPartnerForInvest] = useState<Partner | null>(null);
  const [viewingPlanDetails, setViewingPlanDetails] = useState<InvestmentPlan | null>(null);
  const [viewingPlanOrders, setViewingPlanOrders] = useState<InvestmentPlan | null>(null);
  const [detailModalPlatformFilter, setDetailModalPlatformFilter] = useState<string>('all');
  const [planOrdersByPlanId, setPlanOrdersByPlanId] = useState<Record<string, any[]>>({});

  // Pay to Partner Modal State
  const [payingPartnerPlan, setPayingPartnerPlan] = useState<InvestmentPlan | null>(null);
  const [paySelectedOrderId, setPaySelectedOrderId] = useState<number | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [payNotesInput, setPayNotesInput] = useState<string>('');
  const [payDateInput, setPayDateInput] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [showPayHistoryView, setShowPayHistoryView] = useState<boolean>(false);
  const [isSubmittingPartnerPayment, setIsSubmittingPartnerPayment] = useState<boolean>(false);

  // Status Change Confirmation Modal State
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    plan: InvestmentPlan;
    targetStatus: 'ONGOING' | 'COMPLETED';
  } | null>(null);
  const [isUpdatingPlanStatus, setIsUpdatingPlanStatus] = useState<boolean>(false);

  // Partner Transaction History Modal State
  const [viewingPartnerHistory, setViewingPartnerHistory] = useState<Partner | null>(null);
  const [partnerHistoryFilter, setPartnerHistoryFilter] = useState<'ALL' | 'RECEIVED' | 'PAID' | 'EXTRA_RECEIVED'>('ALL');

  // Edit Plan Modal State
  const [editingPlan, setEditingPlan] = useState<InvestmentPlan | null>(null);
  const [editPlanTitle, setEditPlanTitle] = useState<string>('');
  const [editPlanStatus, setEditPlanStatus] = useState<'ACTIVE' | 'COMPLETED' | 'PAUSED' | 'ONGOING'>('ONGOING');
  const [editPlanTotalInvestment, setEditPlanTotalInvestment] = useState<number>(0);
  const [editPlanAmountReceived, setEditPlanAmountReceived] = useState<number>(0);
  const [editPlanEstimatedDays, setEditPlanEstimatedDays] = useState<number>(1);
  const [isSubmittingPlanEdit, setIsSubmittingPlanEdit] = useState<boolean>(false);

  // Add Inventory Modal State (Matching Inventory.tsx)
  const [isAddInventoryModalOpen, setIsAddInventoryModalOpen] = useState<boolean>(false);
  const [invFormCategory, setInvFormCategory] = useState<string>('');
  const [invIsAddingCustomCategory, setInvIsAddingCustomCategory] = useState<boolean>(false);
  const [invCustomCategoryInput, setInvCustomCategoryInput] = useState<string>('');
  const [invFormItemName, setInvFormItemName] = useState<string>('');
  const [invIsAddingCustomItem, setInvIsAddingCustomItem] = useState<boolean>(false);
  const [invCustomItemInput, setInvCustomItemInput] = useState<string>('');
  const [invFormUseCustomDate, setInvFormUseCustomDate] = useState<boolean>(false);
  const [invFormCustomDate, setInvFormCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [invFormUnitValue, setInvFormUnitValue] = useState<string>('');
  const [invFormUnitType, setInvFormUnitType] = useState<string>('kg');
  const [invFormAmount, setInvFormAmount] = useState<string>('');
  const [invFormHasExpiry, setInvFormHasExpiry] = useState<boolean>(false);
  const [invFormExpiryDate, setInvFormExpiryDate] = useState<string>('');
  const [invFormImage, setInvFormImage] = useState<string>('');
  const [invFormImageFile, setInvFormImageFile] = useState<File | null>(null);
  const [isSubmittingInventory, setIsSubmittingInventory] = useState<boolean>(false);

  // Add Packaging Modal State (Matching Packaging.tsx)
  const [isAddPackagingModalOpen, setIsAddPackagingModalOpen] = useState<boolean>(false);
  const [pkgFormContainer, setPkgFormContainer] = useState<string>('');
  const [pkgIsAddingCustomContainer, setPkgIsAddingCustomContainer] = useState<boolean>(false);
  const [pkgCustomContainerInput, setPkgCustomContainerInput] = useState<string>('');
  const [pkgFormUseCustomDate, setPkgFormUseCustomDate] = useState<boolean>(false);
  const [pkgFormCustomDate, setPkgFormCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [pkgFormUnitSize, setPkgFormUnitSize] = useState<string>('');
  const [pkgFormUnitType, setPkgFormUnitType] = useState<string>('Piece');
  const [pkgFormTotalPrice, setPkgFormTotalPrice] = useState<string>('');
  const [pkgFormImageFile, setPkgFormImageFile] = useState<File | null>(null);
  const [pkgFormImagePreview, setPkgFormImagePreview] = useState<string>('');
  const [isSubmittingPackaging, setIsSubmittingPackaging] = useState<boolean>(false);

  // Add Partner Form State
  const [newPartnerName, setNewPartnerName] = useState<string>('');
  const [newPartnerPhoto, setNewPartnerPhoto] = useState<string>('');
  const [newPartnerPhone, setNewPartnerPhone] = useState<string>('');
  const [newPartnerEmail, setNewPartnerEmail] = useState<string>('');
  const [newPartnerNotes, setNewPartnerNotes] = useState<string>('');
  const partnerPhotoInputRef = useRef<HTMLInputElement>(null);

  // Invest Wizard / Form State
  const [investStep, setInvestStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [investMode, setInvestMode] = useState<'food_item' | 'inventory_packaging'>('inventory_packaging');
  const [investPartnerId, setInvestPartnerId] = useState<string>('');
  const [investSelectedCategoryIds, setInvestSelectedCategoryIds] = useState<number[]>([]);
  const [investSelectedFoodItemIds, setInvestSelectedFoodItemIds] = useState<number[]>([]);
  const [investSelectedVariantKeys, setInvestSelectedVariantKeys] = useState<string[]>([]);
  const [expandedVariantItemIds, setExpandedVariantItemIds] = useState<number[]>([]);
  const [investSearchTerm, setInvestSearchTerm] = useState<string>('');
  const [investTargetPlates, setInvestTargetPlates] = useState<number>(20);
  const [planTotalAmountInput, setPlanTotalAmountInput] = useState<number>(0);
  const [planAmountReceivedInput, setPlanAmountReceivedInput] = useState<number>(0);

  // Inventory & Packaging Selection Wizard State
  const [invSelectTab, setInvSelectTab] = useState<'existing' | 'add'>('existing');
  const [invOptionSearch, setInvOptionSearch] = useState<string>('');
  const [selectedInvestInventories, setSelectedInvestInventories] = useState<SelectedInvestInventoryItem[]>([]);
  const [pkgSelectTab, setPkgSelectTab] = useState<'existing' | 'add'>('existing');
  const [pkgOptionSearch, setPkgOptionSearch] = useState<string>('');
  const [selectedInvestPackagings, setSelectedInvestPackagings] = useState<SelectedInvestPackagingItem[]>([]);
  const [recordExistingStockInDbOnFinish, setRecordExistingStockInDbOnFinish] = useState<boolean>(false);

  const [isSubmittingInvestment, setIsSubmittingInvestment] = useState<boolean>(false);

  // Search & Filters in Main Views
  const [partnerSearchQuery, setPartnerSearchQuery] = useState<string>('');
  const [planSearchQuery, setPlanSearchQuery] = useState<string>('');

  const loadAllPlanOrders = useCallback(async (currentPlans: InvestmentPlan[]) => {
    if (!Array.isArray(currentPlans) || currentPlans.length === 0) return;
    try {
      const results = await Promise.all(
        currentPlans.map(async p => {
          try {
            const ords = await fetchPlanOrders(p.id);
            return { planId: String(p.id), orders: Array.isArray(ords) ? ords : [] };
          } catch {
            return { planId: String(p.id), orders: [] };
          }
        })
      );
      setPlanOrdersByPlanId(prev => {
        const next = { ...prev };
        results.forEach(r => {
          next[r.planId] = r.orders;
        });
        return next;
      });
    } catch (e) {
      console.warn('Error loading all plan orders:', e);
    }
  }, []);

  // ==========================================
  // INITIAL DATA LOADING (WAIT FOR FULL REAL DATA BEFORE RENDERING)
  // ==========================================
  const loadCoreData = async () => {
    setIsLoadingData(true);
    try {
      // Fetch all Remote API Data first so no stale/partial percentages ever flash
      const [
        cats,
        items,
        invCatsData,
        incomingTxs,
        pkgs,
        ,
        ordersData,
        recipesData,
        appsData,
        remotePartners,
        remotePlans,
        remoteOwnership,
        payoutsData,
        remotePartnerPayments
      ] = await Promise.all([
        fetchMenuCategories().catch(() => []),
        fetchInvestFoodItems().catch(() => fetchAllFoodItems().catch(() => [])),
        fetchCategoriesAndItems().catch(() => []),
        fetchAllIncomingInventory().catch(() => []),
        fetchPackagingAll().catch(() => []),
        fetchAllPackagingPurchases().catch(() => []),
        fetchInvestOrders().catch(() => fetchOrdersAll('ALL').catch(() => [])),
        fetchRecipes().catch(() => []),
        fetchDeliveryApps().catch(() => []),
        fetchInvestPartners().catch(() => null),
        fetchInvestmentPlans().catch(() => null),
        fetchInvestStockOwnership().catch(() => null),
        fetchPayoutsAll('ALL', 'ALL', '').catch(() => []),
        fetchInvestPartnerPayments().catch(() => null)
      ]);

      // Resolve Partners (Backend primary, localStorage fallback only if request failed)
      let resolvedPartners: Partner[] = [];
      if (Array.isArray(remotePartners)) {
        resolvedPartners = remotePartners.map(p => ({
          id: String(p.id),
          name: p.name,
          photo: p.photo || undefined,
          phone: p.phone || undefined,
          email: p.email || undefined,
          notes: p.notes || undefined,
          createdAt: p.createdAt || new Date().toISOString()
        }));
        saveStoredPartners(resolvedPartners);
      } else {
        resolvedPartners = getStoredPartners();
      }

      // Resolve Investment Plans (Backend primary, localStorage fallback only if request failed)
      let resolvedPlans: InvestmentPlan[] = [];
      if (Array.isArray(remotePlans)) {
        resolvedPlans = remotePlans.map(p => {
          const totInv = Number(p.totalInvestment) || 0;
          const amtRecv = (p.amountReceived !== undefined && p.amountReceived !== null)
            ? Number(p.amountReceived)
            : ((p.amount_received !== undefined && p.amount_received !== null) ? Number(p.amount_received) : undefined);
          const extAmt = (p.extraAmount !== undefined && p.extraAmount !== null)
            ? Number(p.extraAmount)
            : ((p.extra_amount !== undefined && p.extra_amount !== null) ? Number(p.extra_amount) : undefined);

          const finalExtra = extAmt !== undefined ? extAmt : (amtRecv !== undefined ? Math.max(0, amtRecv - totInv) : 0);
          const finalAmtRecv = amtRecv !== undefined ? amtRecv : (totInv + finalExtra);

          return {
            id: String(p.id),
            partnerId: String(p.partnerId),
            partnerName: p.partnerName,
            partnerPhoto: p.partnerPhoto || undefined,
            planTitle: p.planTitle,
            investmentMode: (p.investmentMode as any) || 'food_item',
            selectedCategoryIds: Array.isArray(p.selectedCategoryIds) ? p.selectedCategoryIds.map(Number) : [],
            selectedFoodItemIds: Array.isArray(p.selectedFoodItemIds) ? p.selectedFoodItemIds.map(Number) : [],
            selectedVariantKeys: Array.isArray(p.selectedVariantKeys) ? p.selectedVariantKeys : [],
            selectedVariantNames: Array.isArray(p.selectedVariantNames) ? p.selectedVariantNames : [],
            selectedItemNames: Array.isArray(p.selectedItemNames) ? p.selectedItemNames : [],
            targetPlates: Number(p.targetPlates) || 1,
            totalInvestment: totInv,
            amountReceived: finalAmtRecv,
            extraAmount: finalExtra,
            remainingPackaging: p.remainingPackaging || p.remaining_packaging || undefined,
            projectedRevenue: Number(p.projectedRevenue) || 0,
            targetProfit: Number(p.targetProfit) || 0,
            roiPercentage: Number(p.roiPercentage) || 0,
            estimatedDays: Number(p.estimatedDays) || 1,
            dailySalesVelocity: Number(p.dailySalesVelocity) || 1,
            ingredients: Array.isArray(p.ingredients) ? p.ingredients : [],
            packagings: Array.isArray(p.packagings) ? p.packagings : [],
            stockFunded: p.stockFunded !== false,
            stockFundedAt: p.stockFundedAt || undefined,
            inventoryAlreadyInDb: p.inventoryAlreadyInDb,
            inventoryAddedDate: p.inventoryAddedDate || undefined,
            packagingAlreadyInDb: p.packagingAlreadyInDb,
            packagingAddedDate: p.packagingAddedDate || undefined,
            status: p.status || 'ACTIVE',
            completedAt: p.completedAt || p.completed_at || undefined,
            createdAt: p.createdAt || new Date().toISOString()
          };
        });
        saveStoredPlans(resolvedPlans);
      } else {
        resolvedPlans = getStoredPlans();
      }

      // Resolve Stock Ownership
      let resolvedOwnership: StockOwnershipRecord[] = [];
      if (Array.isArray(remoteOwnership)) {
        resolvedOwnership = remoteOwnership.map(o => ({
          id: String(o.id),
          partnerId: String(o.partnerId),
          partnerName: o.partnerName,
          planId: o.planId ? String(o.planId) : undefined,
          itemType: o.itemType,
          itemId: Number(o.itemId),
          itemName: o.itemName,
          quantity: Number(o.quantity) || 0,
          unit: o.unit || '',
          amount: Number(o.amount) || 0,
          timestamp: o.timestamp || o.createdAt || new Date().toISOString()
        }));
        saveStoredOwnership(resolvedOwnership);
      } else {
        resolvedOwnership = getStoredOwnership();
      }

      // Resolve Partner Payments
      let resolvedPayments: PartnerPaymentRecord[] = [];
      if (Array.isArray(remotePartnerPayments)) {
        resolvedPayments = remotePartnerPayments.map(pm => ({
          id: String(pm.id),
          planId: String(pm.planId),
          partnerId: String(pm.partnerId),
          partnerName: pm.partnerName || '',
          orderId: pm.orderId !== undefined && pm.orderId !== null ? Number(pm.orderId) : undefined,
          orderNumber: pm.orderNumber || undefined,
          payoutId: pm.payoutId !== undefined && pm.payoutId !== null ? Number(pm.payoutId) : undefined,
          orderInvestmentAmount: pm.orderInvestmentAmount !== undefined && pm.orderInvestmentAmount !== null ? Number(pm.orderInvestmentAmount) : undefined,
          amountPaid: Number(pm.amountPaid) || 0,
          notes: pm.notes || undefined,
          paidAt: pm.paidAt || pm.createdAt || new Date().toISOString()
        }));
        saveStoredPartnerPayments(resolvedPayments);
      } else {
        resolvedPayments = getStoredPartnerPayments();
      }

      // Build Flat Inventory lookup with latest cost per unit
      const flatInventory: any[] = [];
      if (Array.isArray(invCatsData)) {
        invCatsData.forEach((cat: any) => {
          if (cat.items && Array.isArray(cat.items)) {
            cat.items.forEach((item: any) => {
              const txs = (incomingTxs || []).filter((tx: any) => Number(tx.itemId) === Number(item.id));
              let costPerUnit = 40;
              let unitType = 'Kg';

              if (txs.length > 0) {
                const sorted = [...txs].sort((a: any, b: any) => (Number(b.id) || 0) - (Number(a.id) || 0));
                const latest = sorted[0];
                const rateInfo = calculateStandardUnitRate(Number(latest.unitSize) || 1, latest.unitType, Number(latest.amount) || 0);
                costPerUnit = rateInfo.rate > 0 ? rateInfo.rate : ((Number(latest.amount) || 0) / (Number(latest.unitSize) || 1));
                unitType = rateInfo.stdUnit || latest.unitType || 'Kg';
              }

              flatInventory.push({
                id: item.id,
                name: item.name,
                categoryName: cat.name,
                categoryId: cat.id,
                unit: unitType,
                costPerUnit
              });
            });
          }
        });
      }

      // Packaging lookup
      const flatPackagings = (pkgs || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        unitSize: p.unitSize || 1,
        unitType: p.unitType || 'Piece',
        pricePerPiece: p.pricePerPiece || 0,
        currentStock: p.currentStock || 0
      }));

      // Wait for all plan-specific orders BEFORE revealing UI so real percentages render immediately
      await loadAllPlanOrders(resolvedPlans);

      // Commit complete dataset together
      setPartners(resolvedPartners);
      setPlans(resolvedPlans);
      setOwnershipRecords(resolvedOwnership);
      setPartnerPayments(resolvedPayments);
      setPayouts(Array.isArray(payoutsData) ? payoutsData : []);
      setCategories(Array.isArray(cats) ? cats : []);
      setFoodItems(Array.isArray(items) ? items : []);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setDeliveryApps(Array.isArray(appsData) ? appsData : []);
      setRawDbCategories(Array.isArray(invCatsData) ? invCatsData : []);
      setAvailableRecipes(Array.isArray(recipesData) ? recipesData : []);
      setInventoryOptions(flatInventory);
      setPackagingOptions(flatPackagings);
    } catch (err) {
      console.error('Failed to load invest data', err);
      triggerToast('Failed to load menu & inventory data');
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    loadCoreData();
  }, []);

  // Sync plan orders when plans change after initial load
  useEffect(() => {
    if (!isLoadingData && plans.length > 0) {
      loadAllPlanOrders(plans);
    }
  }, [plans.length, isLoadingData, loadAllPlanOrders]);

  // Live sync orders for active plan modal (details, edit, orders, or pay-to-partner view)
  const activeModalPlanId = viewingPlanOrders?.id || viewingPlanDetails?.id || editingPlan?.id || payingPartnerPlan?.id;
  useEffect(() => {
    if (!activeModalPlanId) return;
    fetchPlanOrders(activeModalPlanId)
      .then(planOrders => {
        if (Array.isArray(planOrders)) {
          setPlanOrdersByPlanId(prev => ({
            ...prev,
            [String(activeModalPlanId)]: planOrders
          }));
          if (planOrders.length > 0) {
            setOrders(prev => {
              const existingIds = new Set(prev.map(o => String(o.id)));
              const newOrders = planOrders.filter(o => !existingIds.has(String(o.id)));
              if (newOrders.length > 0) {
                return [...prev, ...newOrders];
              }
              return prev;
            });
          }
        }
      })
      .catch(() => {});
  }, [activeModalPlanId]);

  // Parse ISO / Space-separated timestamps safely
  const parseDateMs = (dateStr?: string | null): number => {
    if (!dateStr) return NaN;
    if (typeof dateStr !== 'string') {
      try {
        return new Date(dateStr as any).getTime();
      } catch {
        return NaN;
      }
    }
    const normalized = dateStr.includes(' ') && !dateStr.includes('T')
      ? dateStr.replace(' ', 'T')
      : dateStr;
    return new Date(normalized).getTime();
  };

  // ==========================================
  // ORDER CAPTURE & FOOD-ITEM KITCHEN REVENUE (POST-COMMISSION)
  // ==========================================
  const planOrderStats = useMemo(() => {
    const map: Record<string, {
      capturedOrders: CapturedOrderDetail[];
      totalKitchenRevenue: number;
      totalMatchedGross: number;
      totalMatchedCommission: number;
      totalMatchedPlates: number;
      remainingToRecover: number;
      profitAmount: number;
      isInProfit: boolean;
      loaderPercent: number;
    }> = {};

    const platformCommissionMap = new Map<string, number>();
    deliveryApps.forEach((app: any) => {
      const nameKey = String(app.name || app.appName || '').trim().toUpperCase();
      if (nameKey) {
        const rate = Number(app.commission ?? app.overallPercentage ?? app.overallPercentrage ?? 0) || 0;
        platformCommissionMap.set(nameKey, rate);
      }
    });

    const getOrderCommissionRate = (orderMode?: string): number => {
      const modeKey = String(orderMode || 'WALKIN').trim().toUpperCase();
      if (platformCommissionMap.has(modeKey)) return platformCommissionMap.get(modeKey) || 0;
      for (const [k, v] of platformCommissionMap.entries()) {
        if (k.includes(modeKey) || modeKey.includes(k)) return v;
      }
      return 0;
    };

    const foodItemCategoryMap = new Map<number, number[]>();
    foodItems.forEach((fi: any) => {
      if (fi.id !== undefined) {
        const catIds: number[] = [];
        if (Array.isArray(fi.categoryIds)) {
          fi.categoryIds.forEach((cid: any) => catIds.push(Number(cid)));
        }
        if (fi.categoryId !== undefined && fi.categoryId !== null) {
          catIds.push(Number(fi.categoryId));
        }
        if (Array.isArray(fi.categories)) {
          fi.categories.forEach((c: any) => catIds.push(Number(c.id || c)));
        }
        foodItemCategoryMap.set(Number(fi.id), catIds);
      }
    });

    plans.forEach(plan => {
      const planCreatedMs = parseDateMs(plan.createdAt);
      const planCompletedMs = plan.completedAt ? parseDateMs(plan.completedAt) : NaN;
      const selectedCatSet = new Set((plan.selectedCategoryIds || []).map(Number));
      const selectedItemSet = new Set((plan.selectedFoodItemIds || []).map(Number));
      const selectedNamesSet = new Set((plan.selectedItemNames || []).map(n => String(n).trim().toLowerCase()));
      const variantKeys = plan.selectedVariantKeys || [];
      const variantNames = plan.selectedVariantNames || [];

      // Track funded inventory slots to stop capturing orders once stock is exhausted
      let hasFundedInventories = false;
      const fundedInvMap = new Map<number, { remaining: number; unit: string }>();
      const fundedInvNameMap = new Map<string, { remaining: number; unit: string }>();

      if (Array.isArray(plan.ingredients) && plan.ingredients.length > 0) {
        plan.ingredients.forEach((ing: any) => {
          const funded = Number(ing.totalRequiredVolume) || Number((ing as any).volume) || 0;
          const unit = normalizeUnit(ing.unit || 'Kg');
          if (funded > 0) {
            hasFundedInventories = true;
            if (ing.inventoryItemId) {
              fundedInvMap.set(Number(ing.inventoryItemId), { remaining: funded, unit });
            }
            if (ing.itemName) {
              fundedInvNameMap.set(String(ing.itemName).trim().toLowerCase(), { remaining: funded, unit });
            }
          }
        });
      } else if (Array.isArray(plan.ownershipRecords)) {
        const invRecords = plan.ownershipRecords.filter((r: any) => r.itemType === 'inventory');
        invRecords.forEach((r: any) => {
          const funded = Number(r.quantity) || 0;
          const unit = normalizeUnit(r.unit || 'Kg');
          if (funded > 0) {
            hasFundedInventories = true;
            if (r.itemId) {
              fundedInvMap.set(Number(r.itemId), { remaining: funded, unit });
            }
            if (r.itemName) {
              fundedInvNameMap.set(String(r.itemName).trim().toLowerCase(), { remaining: funded, unit });
            }
          }
        });
      }

      // Track funded packaging slots if no inventories were funded
      let hasFundedPackagings = false;
      const fundedPkgMap = new Map<number, number>();
      const fundedPkgNameMap = new Map<string, number>();

      if (!hasFundedInventories) {
        if (Array.isArray(plan.packagings) && plan.packagings.length > 0) {
          plan.packagings.forEach((pkg: any) => {
            const funded = Number(pkg.totalRequiredQuantity) || Number((pkg as any).quantity) || 0;
            if (funded > 0) {
              hasFundedPackagings = true;
              if (pkg.packagingItemId) {
                fundedPkgMap.set(Number(pkg.packagingItemId), funded);
              }
              if (pkg.name) {
                fundedPkgNameMap.set(String(pkg.name).trim().toLowerCase(), funded);
              }
            }
          });
        } else if (Array.isArray(plan.ownershipRecords)) {
          const pkgRecords = plan.ownershipRecords.filter((r: any) => r.itemType === 'packaging');
          pkgRecords.forEach((r: any) => {
            const funded = Number(r.quantity) || 0;
            if (funded > 0) {
              hasFundedPackagings = true;
              if (r.itemId) {
                fundedPkgMap.set(Number(r.itemId), funded);
              }
              if (r.itemName) {
                fundedPkgNameMap.set(String(r.itemName).trim().toLowerCase(), funded);
              }
            }
          });
        }
      }

      const planSpecificOrders = planOrdersByPlanId[String(plan.id)];
      const isUsingPlanSpecificOrders = Array.isArray(planSpecificOrders) && planSpecificOrders.length > 0;
      const targetOrderPool = isUsingPlanSpecificOrders ? planSpecificOrders : orders;

      const rawCaptured: CapturedOrderDetail[] = [];
      let isStockFinished = false;

      // Chronological processing of live orders
      const sortedOrders = [...targetOrderPool]
        .filter(order => {
          const statusUpper = String(order.status || '').toUpperCase();
          return statusUpper !== 'CANCELLED' && statusUpper !== 'VOID' && Array.isArray(order.items) && order.items.length > 0;
        })
        .sort((a, b) => {
          const diff = (parseDateMs(a.createdAt) || 0) - (parseDateMs(b.createdAt) || 0);
          return diff !== 0 ? diff : (Number(a.id) || 0) - (Number(b.id) || 0);
        });

      sortedOrders.forEach(order => {
        const orderMs = parseDateMs(order.createdAt);
        if (!isUsingPlanSpecificOrders) {
          const planCreatedDayMs = !isNaN(planCreatedMs) ? new Date(new Date(planCreatedMs).setHours(0, 0, 0, 0)).getTime() : NaN;
          if (!isNaN(orderMs) && !isNaN(planCreatedDayMs) && orderMs < planCreatedDayMs) return;
        }
        // Completed plan: do not capture orders placed after completion timestamp
        if (plan.status === 'COMPLETED' && !isNaN(planCompletedMs) && orderMs > planCompletedMs) return;
        // Stock exhausted: no live orders should go inside this investment
        if (isStockFinished) return;

        const commRate = getOrderCommissionRate(order.orderMode);
        const itemsSum = order.items.reduce(
          (acc: number, it: any) => acc + (Number(it.totalPrice ?? (Number(it.unitPrice || 0) * (Number(it.quantity) || 1))) || 0),
          0
        );
        const rawSubtotal = Number(order.subtotal) || itemsSum;
        const orderTotal = Number(order.totalAmount) || rawSubtotal;
        const discountRatio = rawSubtotal > 0 ? orderTotal / rawSubtotal : 1;

        const matchedItems: CapturedOrderItemDetail[] = [];
        let matchedItemGross = 0;
        let matchedItemCommission = 0;
        let matchedKitchenRevenue = 0;
        let matchedPlates = 0;

        order.items.forEach((oi: any) => {
          const rawFiId = Number(oi.foodItemId);
          const oiName = String(oi.foodItemName || (oi as any).name || '').trim().toLowerCase();
          const matchedFoodByName = oiName
            ? foodItems.find((f: any) => {
                const fn = String(f.name || '').trim().toLowerCase();
                return fn === oiName || oiName.startsWith(fn) || fn.startsWith(oiName);
              })
            : null;
          const fiId = !isNaN(rawFiId) && rawFiId > 0 ? rawFiId : (matchedFoodByName ? Number(matchedFoodByName.id) : 0);
          const fiCatIds = foodItemCategoryMap.get(fiId) || [];

          const oiVarName = oi.variantName ? String(oi.variantName).trim().toLowerCase() : '';
          const fullOiNameWithVar = oiVarName ? `${oiName} (${oiVarName})` : oiName;

          const isNameMatch = Boolean(
            oiName && (
              selectedNamesSet.has(oiName) ||
              selectedNamesSet.has(fullOiNameWithVar) ||
              Array.from(selectedNamesSet).some(sn =>
                sn === oiName ||
                sn === fullOiNameWithVar ||
                sn.startsWith(oiName + ' ') ||
                sn.startsWith(oiName + '(') ||
                oiName.startsWith(sn + ' ') ||
                oiName.startsWith(sn + '(') ||
                sn.includes(oiName) ||
                oiName.includes(sn)
              ) ||
              (plan.planTitle && plan.planTitle.toLowerCase().includes(oiName))
            )
          );

          const isItemSelected =
            (fiId > 0 && selectedItemSet.has(fiId)) ||
            isNameMatch ||
            (matchedFoodByName && selectedItemSet.has(Number(matchedFoodByName.id))) ||
            (selectedItemSet.size === 0 && fiCatIds.some(cid => selectedCatSet.has(cid))) ||
            (isUsingPlanSpecificOrders && (order.items.length === 1 || isNameMatch || (fiId > 0 && selectedItemSet.has(fiId))));

          if (!isItemSelected) return;

          let isVariantMatch = true;
          const itemVariantKeyPrefix = `${fiId}_`;
          const hasSpecificVariantKeysForItem = variantKeys.some(k => String(k).startsWith(itemVariantKeyPrefix));
          if (hasSpecificVariantKeysForItem) {
            const oiVarId = oi.variantId ? `${fiId}_${oi.variantId}` : '';
            const matchedById = oiVarId ? variantKeys.includes(oiVarId) : false;
            const matchedByName = oiVarName
              ? variantNames.some(vn => String(vn).trim().toLowerCase() === oiVarName)
              : false;
            isVariantMatch = matchedById || matchedByName || (!oiVarId && !oiVarName);
          } else if (variantNames.length > 0 && oiVarName) {
            isVariantMatch = variantNames.some(vn => String(vn).trim().toLowerCase() === oiVarName);
          }
          if (isUsingPlanSpecificOrders && !isVariantMatch && (order.items.length === 1 || !oiVarName)) {
            isVariantMatch = true;
          }

          if (!isVariantMatch) return;

          const qty = Number(oi.quantity) || 1;
          const rawItemPrice = Number(oi.totalPrice ?? (Number(oi.unitPrice || 0) * qty)) || 0;
          const scaledGross = rawItemPrice * discountRatio;
          const itemComm = (scaledGross * commRate) / 100;
          const itemKitchenRev = Math.max(0, scaledGross - itemComm);

          matchedItems.push({
            foodItemId: fiId,
            foodItemName: oi.foodItemName || oi.name || matchedFoodByName?.name || 'Food Item',
            variantName: oi.variantName,
            quantity: qty,
            grossAmount: scaledGross,
            commissionAmount: itemComm,
            kitchenRevenue: itemKitchenRev
          });

          matchedItemGross += scaledGross;
          matchedItemCommission += itemComm;
          matchedKitchenRevenue += itemKitchenRev;
          matchedPlates += qty;
        });

        if (matchedItems.length === 0) return;

        // Deduct from funded inventory or packaging tracking to detect exhaustion
        if (hasFundedInventories) {
          matchedItems.forEach(oi => {
            const fiId = Number(oi.foodItemId);
            const qty = Number(oi.quantity) || 1;
            const foodItem = foodItems.find((f: any) => Number(f.id) === fiId);
            if (!foodItem) return;

            let itemIngs: any[] = [];
            let itemRecs: any[] = [];
            const hasVariants = Boolean(foodItem.variants && Array.isArray(foodItem.variants) && foodItem.variants.length > 0);
            if (hasVariants) {
              const oiVarName = String(oi.variantName || '').trim().toLowerCase();
              let matchedVariant = oiVarName
                ? foodItem.variants.find((v: any) => String(v.variantName || v.name || '').trim().toLowerCase() === oiVarName)
                : null;
              if (!matchedVariant && foodItem.variants.length === 1) matchedVariant = foodItem.variants[0];

              if (matchedVariant) {
                itemIngs = (matchedVariant.ingredients && matchedVariant.ingredients.length > 0)
                  ? matchedVariant.ingredients
                  : (matchedVariant.linkedIngredients || []);
                itemRecs = (matchedVariant.linkedRecipes && matchedVariant.linkedRecipes.length > 0)
                  ? matchedVariant.linkedRecipes
                  : (matchedVariant.recipes || []);
              } else {
                itemIngs = foodItem.linkedIngredients || [];
                itemRecs = foodItem.linkedRecipes || [];
              }
            } else {
              itemIngs = foodItem.linkedIngredients || [];
              itemRecs = foodItem.linkedRecipes || [];
            }

            // Direct ingredients deduction
            itemIngs.forEach((ing: any) => {
              const iId = Number(ing.inventoryItemId || ing.inventory_item_id || ing.itemId || ing.id);
              const iName = String(ing.itemName || ing.name || '').trim().toLowerCase();
              const rawUnit = normalizeUnit(ing.unitType || ing.unit || 'Kg');
              let rawVol = (ing.unitSize !== undefined && ing.unitSize !== null && ing.unitSize !== '')
                ? Number(ing.unitSize)
                : (typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume) || 0));
              if (rawVol <= 0 && rawUnit.toLowerCase() === 'piece') rawVol = 1;
              const usedVol = qty * rawVol;

              const slot = (iId && fundedInvMap.get(iId)) || (iName && fundedInvNameMap.get(iName));
              if (slot) {
                const converted = convertVolume(usedVol, rawUnit, slot.unit);
                slot.remaining = Math.max(0, slot.remaining - converted);
              }
            });

            // Recipe ingredients deduction
            itemRecs.forEach((r: any) => {
              const recId = Number(r.recipeId || r.id);
              const portionUnits = typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits) || 1);
              const recipeDef = availableRecipes.find((ar: any) => Number(ar.id) === recId);
              if (recipeDef && Array.isArray(recipeDef.ingredients)) {
                const yieldVol = (recipeDef.yieldVolume && recipeDef.yieldVolume > 0) ? recipeDef.yieldVolume : 1;
                const portionRatio = portionUnits / yieldVol;
                recipeDef.ingredients.forEach((ring: any) => {
                  const rInvId = Number(ring.inventoryItemId || ring.id);
                  const rInvName = String(ring.ingredientName || ring.name || '').trim().toLowerCase();
                  const rUnit = normalizeUnit(ring.unit || 'Kg');
                  let rVol = (Number(ring.consumedUnits) || 0) * portionRatio;
                  if (rVol <= 0 && rUnit.toLowerCase() === 'piece') rVol = 1;
                  const usedVol = qty * rVol;

                  const slot = (rInvId && fundedInvMap.get(rInvId)) || (rInvName && fundedInvNameMap.get(rInvName));
                  if (slot) {
                    const converted = convertVolume(usedVol, rUnit, slot.unit);
                    slot.remaining = Math.max(0, slot.remaining - converted);
                  }
                });
              }
            });
          });

          // Check if all funded inventory items are exhausted
          if (fundedInvMap.size > 0 || fundedInvNameMap.size > 0) {
            let totalRem = 0;
            fundedInvMap.forEach(slot => { totalRem += slot.remaining; });
            fundedInvNameMap.forEach(slot => { totalRem += slot.remaining; });
            if (totalRem <= 0.001) {
              isStockFinished = true;
            }
          }
        } else if (hasFundedPackagings) {
          matchedItems.forEach(oi => {
            const fiId = Number(oi.foodItemId);
            const qty = Number(oi.quantity) || 1;
            const foodItem = foodItems.find((f: any) => Number(f.id) === fiId);
            if (!foodItem) return;

            let itemPkgs: any[] = [];
            const hasVariants = Boolean(foodItem.variants && Array.isArray(foodItem.variants) && foodItem.variants.length > 0);
            if (hasVariants) {
              const oiVarName = String(oi.variantName || '').trim().toLowerCase();
              let matchedVariant = oiVarName
                ? foodItem.variants.find((v: any) => String(v.variantName || v.name || '').trim().toLowerCase() === oiVarName)
                : null;
              if (!matchedVariant && foodItem.variants.length === 1) matchedVariant = foodItem.variants[0];

              if (matchedVariant) {
                itemPkgs = (matchedVariant.packagings && matchedVariant.packagings.length > 0)
                  ? matchedVariant.packagings
                  : (matchedVariant.linkedPackagings || []);
                if (itemPkgs.length === 0 && (matchedVariant.packagingItemId || matchedVariant.packagingItemName)) {
                  itemPkgs = [{
                    packagingItemId: matchedVariant.packagingItemId,
                    packagingItemName: matchedVariant.packagingItemName,
                    quantity: 1,
                    unitType: 'Piece'
                  }];
                }
              } else {
                itemPkgs = foodItem.linkedPackagings || [];
              }
            } else {
              itemPkgs = foodItem.linkedPackagings || [];
            }

            itemPkgs.forEach((pkg: any) => {
              const pId = Number(pkg.packagingItemId || pkg.id);
              const pName = String(pkg.packagingItemName || pkg.name || '').trim().toLowerCase();
              const pQty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity) || 1);
              const used = qty * pQty;

              if (pId && fundedPkgMap.has(pId)) {
                fundedPkgMap.set(pId, Math.max(0, (fundedPkgMap.get(pId) || 0) - used));
              }
              if (pName && fundedPkgNameMap.has(pName)) {
                fundedPkgNameMap.set(pName, Math.max(0, (fundedPkgNameMap.get(pName) || 0) - used));
              }
            });
          });

          if (fundedPkgMap.size > 0 || fundedPkgNameMap.size > 0) {
            let totalPkgRem = 0;
            fundedPkgMap.forEach(rem => { totalPkgRem += rem; });
            fundedPkgNameMap.forEach(rem => { totalPkgRem += rem; });
            if (totalPkgRem <= 0.001) {
              isStockFinished = true;
            }
          }
        }

        const fullOrderComm = (orderTotal * commRate) / 100;
        const fullOrderKitchenRevenue = Math.max(0, orderTotal - fullOrderComm);

        rawCaptured.push({
          orderId: Number(order.id) || 0,
          orderNumber: order.orderNumber || `#${order.id || 'ORD'}`,
          platformName: order.orderMode || 'WALKIN',
          commissionRate: commRate,
          createdAt: order.createdAt || '',
          orderTotalAmount: orderTotal,
          fullOrderKitchenRevenue,
          otherItemsCount: Math.max(0, order.items.length - matchedItems.length),
          matchedItems,
          matchedItemGross,
          matchedItemCommission,
          matchedKitchenRevenue,
          matchedPlates,
          runningKitchenRevenue: 0,
          runningStatus: 'recovering'
        });
      });

      const totalInvestment = Number(plan.totalInvestment) || 0;
      let running = 0;
      let totalMatchedGross = 0;
      let totalMatchedCommission = 0;
      let totalMatchedPlates = 0;

      const capturedOrders = rawCaptured.map(entry => {
        running += entry.matchedKitchenRevenue;
        totalMatchedGross += entry.matchedItemGross;
        totalMatchedCommission += entry.matchedItemCommission;
        totalMatchedPlates += entry.matchedPlates;
        return {
          ...entry,
          runningKitchenRevenue: running,
          runningStatus: (running > totalInvestment ? 'profit' : 'recovering') as 'recovering' | 'profit'
        };
      });

      const isCompleted = plan.status === 'COMPLETED';
      const totalKitchenRevenue = isCompleted ? Math.max(totalInvestment, running) : running;
      const remainingToRecover = isCompleted ? 0 : Math.max(0, totalInvestment - totalKitchenRevenue);
      const profitAmount = isCompleted
        ? (plan.targetProfit > 0 ? plan.targetProfit : Math.max(0, totalKitchenRevenue - totalInvestment))
        : Math.max(0, totalKitchenRevenue - totalInvestment);
      const isInProfit = isCompleted ? true : totalKitchenRevenue > totalInvestment;
      const loaderPercent = isCompleted
        ? 100
        : (totalInvestment > 0
          ? Math.min(100, Math.round((totalKitchenRevenue / totalInvestment) * 100))
          : (totalKitchenRevenue > 0 ? 100 : 0));

      map[plan.id] = {
        capturedOrders,
        totalKitchenRevenue,
        totalMatchedGross: isCompleted ? Math.max(totalInvestment, totalMatchedGross) : totalMatchedGross,
        totalMatchedCommission,
        totalMatchedPlates,
        remainingToRecover,
        profitAmount,
        isInProfit,
        loaderPercent
      };
    });

    return map;
  }, [plans, orders, planOrdersByPlanId, deliveryApps, foodItems, availableRecipes]);

  // ==========================================
  // ORDER -> RECEIVED PLATFORM PAYOUT MATCHING & PARTNER SETTLEMENT STATS
  // ==========================================
  const orderSettledByPayoutMap = useMemo(() => {
    const map = new Map<number, PlatformPayoutRecord>();
    if (!Array.isArray(payouts) || payouts.length === 0) return map;

    // Combine all known orders (global + plan-specific)
    const allOrdersById = new Map<number, any>();
    orders.forEach((o: any) => {
      const id = Number(o?.id);
      if (!isNaN(id) && id > 0) allOrdersById.set(id, o);
    });
    Object.values(planOrdersByPlanId).forEach(list => {
      if (Array.isArray(list)) {
        list.forEach((o: any) => {
          const id = Number(o?.id);
          if (!isNaN(id) && id > 0 && !allOrdersById.has(id)) {
            allOrdersById.set(id, o);
          }
        });
      }
    });
    const allKnownOrders = Array.from(allOrdersById.values());

    const extractDateStr = (val?: string) => {
      if (!val) return '';
      return String(val).split('T')[0].split(' ')[0].trim();
    };

    payouts.forEach(p => {
      const linkedIds = parsePayoutOrderIds(p.notes);
      if (linkedIds.length > 0) {
        linkedIds.forEach(oid => {
          if (!map.has(oid)) map.set(oid, p);
        });
        return;
      }

      const targetPlatform = String(p.platform || '').trim().toLowerCase();
      const pFrom = extractDateStr(p.periodFrom);
      const pTo = extractDateStr(p.periodTo);
      const payoutDay = extractDateStr(p.payoutDate);

      allKnownOrders.forEach(o => {
        const oid = Number(o?.id);
        if (isNaN(oid) || oid <= 0 || map.has(oid)) return;
        const oMode = String(o?.orderMode || '').trim().toLowerCase();
        if (!targetPlatform || oMode !== targetPlatform) return;

        const oDate = extractDateStr(o?.createdAt);
        if (!oDate) return;

        if (pFrom || pTo) {
          if (pFrom && oDate < pFrom) return;
          if (pTo && oDate > pTo) return;
          map.set(oid, p);
        } else if (payoutDay && oDate === payoutDay) {
          map.set(oid, p);
        }
      });
    });

    return map;
  }, [payouts, orders, planOrdersByPlanId]);

  const planPartnerPayoutStats = useMemo(() => {
    const result: Record<string, {
      receivedOrders: Array<CapturedOrderDetail & {
        payoutRecord: PlatformPayoutRecord;
        paidForOrder: number;
        remainingForOrder: number;
      }>;
      pendingOrders: CapturedOrderDetail[];
      receivedOrderPayout: number;
      pendingOrderPayout: number;
      payments: PartnerPaymentRecord[];
      totalPaidToPartner: number;
      remainingToPayPartner: number;
    }> = {};

    plans.forEach(plan => {
      const captured = planOrderStats[plan.id]?.capturedOrders || [];
      const planPayments = partnerPayments
        .filter(pm => String(pm.planId) === String(plan.id))
        .sort((a, b) => (parseDateMs(b.paidAt) || 0) - (parseDateMs(a.paidAt) || 0));

      const rawReceived: Array<CapturedOrderDetail & { payoutRecord: PlatformPayoutRecord }> = [];
      const pendingOrders: CapturedOrderDetail[] = [];

      captured.forEach(ord => {
        const payoutRec = orderSettledByPayoutMap.get(Number(ord.orderId));
        if (payoutRec) {
          rawReceived.push({ ...ord, payoutRecord: payoutRec });
        } else {
          pendingOrders.push(ord);
        }
      });

      const receivedOrderPayout = Math.round(
        rawReceived.reduce((sum, o) => sum + (Number(o.matchedKitchenRevenue) || 0), 0) * 100
      ) / 100;
      const pendingOrderPayout = Math.round(
        pendingOrders.reduce((sum, o) => sum + (Number(o.matchedKitchenRevenue) || 0), 0) * 100
      ) / 100;
      const totalPaidToPartner = Math.round(
        planPayments.reduce((sum, pm) => sum + (Number(pm.amountPaid) || 0), 0) * 100
      ) / 100;
      const remainingToPayPartner = Math.max(
        0,
        Math.round((receivedOrderPayout - totalPaidToPartner) * 100) / 100
      );

      // Compute per-order paid & remaining (explicit orderId payments first, then FIFO for general plan payments)
      const explicitPaidByOrder = new Map<number, number>();
      let unallocatedPaid = 0;
      planPayments.forEach(pm => {
        const amt = Number(pm.amountPaid) || 0;
        if (pm.orderId && rawReceived.some(r => Number(r.orderId) === Number(pm.orderId))) {
          const oid = Number(pm.orderId);
          explicitPaidByOrder.set(oid, (explicitPaidByOrder.get(oid) || 0) + amt);
        } else {
          unallocatedPaid += amt;
        }
      });

      const receivedOrders = rawReceived.map(ord => {
        const orderRev = Math.round((Number(ord.matchedKitchenRevenue) || 0) * 100) / 100;
        const explicitPaid = explicitPaidByOrder.get(Number(ord.orderId)) || 0;
        let paidForOrder = explicitPaid;
        const afterExplicitRem = Math.max(0, orderRev - explicitPaid);
        if (unallocatedPaid > 0 && afterExplicitRem > 0) {
          const applied = Math.min(unallocatedPaid, afterExplicitRem);
          paidForOrder += applied;
          unallocatedPaid = Math.max(0, unallocatedPaid - applied);
        }
        paidForOrder = Math.round(paidForOrder * 100) / 100;
        const remainingForOrder = Math.max(0, Math.round((orderRev - paidForOrder) * 100) / 100);
        return {
          ...ord,
          paidForOrder,
          remainingForOrder
        };
      });

      result[plan.id] = {
        receivedOrders,
        pendingOrders,
        receivedOrderPayout,
        pendingOrderPayout,
        payments: planPayments,
        totalPaidToPartner,
        remainingToPayPartner
      };
    });

    return result;
  }, [plans, planOrderStats, orderSettledByPayoutMap, partnerPayments]);

  // Helper: Resolve ONLY the food item name(s) for a plan (without variant names or stock suffix)
  const getPlanFoodOnlyName = useCallback((plan: InvestmentPlan): string => {
    const names: string[] = [];
    const seen = new Set<string>();

    const addName = (raw?: string, stripParens = false) => {
      if (!raw) return;
      let cleaned = String(raw).trim();
      if (stripParens) {
        cleaned = cleaned
          .replace(/\s*\([^)]*\)/g, '')
          .replace(/\s*\+\s*\d+\s*more$/i, '')
          .trim();
      }
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        names.push(cleaned);
      }
    };

    // 1. Prefer exact food item names from foodItems lookup by ID (pure food name, no variant)
    if (Array.isArray(plan.selectedFoodItemIds) && plan.selectedFoodItemIds.length > 0 && foodItems.length > 0) {
      plan.selectedFoodItemIds.forEach(fid => {
        const found = foodItems.find((fi: any) => Number(fi.id) === Number(fid));
        if (found?.name) addName(found.name, false);
      });
    }

    // 2. Fallback to selectedItemNames with "(Variant)" stripped and deduplicated
    if (names.length === 0 && Array.isArray(plan.selectedItemNames) && plan.selectedItemNames.length > 0) {
      plan.selectedItemNames.forEach(n => addName(n, true));
    }

    // 3. Final fallback to planTitle with "(Variant)" / "(₹... Stock)" / "+ N more" stripped
    if (names.length === 0 && plan.planTitle) {
      addName(plan.planTitle, true);
    }

    return names.length > 0 ? names.join(', ') : (plan.planTitle || 'Investment Plan');
  }, [foodItems]);

  // Helper: Resolve food item image URL for a plan (from foodItems lookup)
  const getPlanFoodImageUrl = useCallback((plan: InvestmentPlan): string => {
    const resolveImg = (raw?: string | null): string => {
      if (!raw || !raw.trim()) return '';
      const trimmed = raw.trim();
      if (
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('data:') ||
        trimmed.startsWith('blob:')
      ) {
        return trimmed;
      }
      const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
      return `${BASE_URL}${cleanPath}`;
    };

    // 1. Match by selectedFoodItemIds
    if (Array.isArray(plan.selectedFoodItemIds) && plan.selectedFoodItemIds.length > 0 && foodItems.length > 0) {
      for (const fid of plan.selectedFoodItemIds) {
        const found = foodItems.find((fi: any) => Number(fi.id) === Number(fid));
        const url = resolveImg(found?.imageUrl);
        if (url) return url;
      }
    }

    // 2. Match by selectedItemNames (stripping "(Variant)")
    if (Array.isArray(plan.selectedItemNames) && plan.selectedItemNames.length > 0 && foodItems.length > 0) {
      for (const rawName of plan.selectedItemNames) {
        const baseName = String(rawName || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
        if (!baseName) continue;
        const found = foodItems.find((fi: any) => {
          const fn = String(fi.name || '').trim().toLowerCase();
          return fn === baseName || baseName.startsWith(fn) || fn.startsWith(baseName);
        });
        const url = resolveImg(found?.imageUrl);
        if (url) return url;
      }
    }

    // 3. Fallback match by cleaned planTitle
    if (plan.planTitle && foodItems.length > 0) {
      const baseTitle = plan.planTitle
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/\s*\+\s*\d+\s*more$/i, '')
        .trim()
        .toLowerCase();
      if (baseTitle) {
        const found = foodItems.find((fi: any) => {
          const fn = String(fi.name || '').trim().toLowerCase();
          return fn === baseTitle || baseTitle.includes(fn) || fn.includes(baseTitle);
        });
        const url = resolveImg(found?.imageUrl);
        if (url) return url;
      }
    }

    return '';
  }, [foodItems]);

  // ==========================================
  // REALIZED PROFIT ENGINE (BASED ON ORDERS)
  // ==========================================
  const planProfitStats = useMemo(() => {
    const stats: Record<string, { platesSold: number; realizedProfit: number; percentReached: number }> = {};

    plans.forEach(plan => {
      const orderInfo = planOrderStats[plan.id];
      const platesSold = orderInfo?.totalMatchedPlates || 0;
      const realizedProfit = orderInfo?.totalKitchenRevenue || 0;

      const targetPlates = plan.targetPlates > 0 ? plan.targetPlates : 1;
      const targetProfit = plan.targetProfit > 0 ? plan.targetProfit : 1;
      const effectivePlates = Math.min(platesSold, targetPlates);
      const effectiveProfit = Math.min(Math.round(realizedProfit), targetProfit);
      const percentReached = Math.min(100, Math.round((effectiveProfit / targetProfit) * 100));

      stats[plan.id] = {
        platesSold: effectivePlates,
        realizedProfit: effectiveProfit,
        percentReached
      };
    });

    return stats;
  }, [plans, planOrderStats]);

  // Aggregate stats per partner
  const partnerOverallStats = useMemo(() => {
    const map: Record<
      string,
      {
        totalInvested: number;
        targetProfit: number;
        realizedProfit: number;
        percentReached: number;
        activePlansCount: number;
        totalExtraReceived: number;
        totalAmountReceived: number;
      }
    > = {};

    partners.forEach(partner => {
      const partnerPlans = plans.filter(p => p.partnerId === partner.id);
      const totalInvested = partnerPlans.reduce((sum, p) => sum + p.totalInvestment, 0);
      const targetProfit = partnerPlans.reduce((sum, p) => sum + p.targetProfit, 0);
      const realizedProfit = partnerPlans.reduce((sum, p) => {
        const stat = planProfitStats[p.id];
        return sum + (stat ? stat.realizedProfit : 0);
      }, 0);

      const totalAmountReceived = partnerPlans.reduce((sum, p) => {
        const extra = (p.extraAmount !== undefined && p.extraAmount > 0)
          ? p.extraAmount
          : Math.max(0, (p.amountReceived ?? 0) - p.totalInvestment);
        return sum + (p.amountReceived !== undefined ? p.amountReceived : (p.totalInvestment + extra));
      }, 0);

      const totalExtraReceived = partnerPlans.reduce((sum, p) => {
        const extra = (p.extraAmount !== undefined && p.extraAmount > 0)
          ? p.extraAmount
          : Math.max(0, (p.amountReceived ?? 0) - p.totalInvestment);
        return sum + extra;
      }, 0);

      const percentReached = targetProfit > 0
        ? Math.min(100, Math.round((realizedProfit / targetProfit) * 100))
        : (partnerPlans.length > 0 ? 100 : 0);

      map[partner.id] = {
        totalInvested,
        targetProfit,
        realizedProfit,
        percentReached,
        activePlansCount: partnerPlans.filter(p => p.status === 'ACTIVE' || p.status === 'ONGOING').length,
        totalExtraReceived,
        totalAmountReceived
      };
    });

    return map;
  }, [partners, plans, planProfitStats]);

  // Distinct platforms extracted from live orders and registered delivery apps
  const distinctPlatforms = useMemo(() => {
    const platformSet = new Set<string>();
    orders.forEach((o: any) => {
      const p = o.orderMode || o.platformName || o.source;
      if (p) platformSet.add(String(p).trim().toUpperCase());
    });
    deliveryApps.forEach((da: any) => {
      const n = da.name || da.appName;
      if (n) platformSet.add(String(n).trim().toUpperCase());
    });
    return Array.from(platformSet).sort();
  }, [orders, deliveryApps]);

  // Stats filtered by selected partner dropdown in Total Partners card
  const filteredPlansForStats = useMemo(() => {
    if (!selectedPartnerFilter || selectedPartnerFilter === 'all') return plans;
    return plans.filter(p => String(p.partnerId) === String(selectedPartnerFilter));
  }, [plans, selectedPartnerFilter]);

  const statsTotalCapitalInvested = useMemo(() => {
    return filteredPlansForStats.reduce((s, p) => s + (Number(p.totalInvestment) || 0), 0);
  }, [filteredPlansForStats]);

  const statsTargetProfit = useMemo(() => {
    return filteredPlansForStats.reduce((s, p) => s + (Number(p.targetProfit) || 0), 0);
  }, [filteredPlansForStats]);

  const statsRealizedProfit = useMemo(() => {
    return filteredPlansForStats.reduce((s, p) => {
      const orderInfo = planOrderStats[p.id];
      if (!orderInfo) return s;
      if (!selectedPlatformFilter || selectedPlatformFilter === 'all') {
        const st = planProfitStats[p.id];
        return s + (st ? st.realizedProfit : 0);
      }
      const platformOrders = orderInfo.capturedOrders.filter(
        o => String(o.platformName).toUpperCase() === selectedPlatformFilter.toUpperCase()
      );
      const platKitchenRev = platformOrders.reduce((sum, o) => sum + (o.matchedKitchenRevenue || 0), 0);
      return s + Math.min(Math.round(platKitchenRev), p.targetProfit > 0 ? p.targetProfit : platKitchenRev);
    }, 0);
  }, [filteredPlansForStats, planProfitStats, planOrderStats, selectedPlatformFilter]);

  const statsTotalPayout = useMemo(() => {
    return filteredPlansForStats.reduce((s, p) => {
      const orderInfo = planOrderStats[p.id];
      if (!orderInfo) return s;
      if (!selectedPlatformFilter || selectedPlatformFilter === 'all') {
        return s + orderInfo.totalKitchenRevenue;
      }
      const platformOrders = orderInfo.capturedOrders.filter(
        o => String(o.platformName).toUpperCase() === selectedPlatformFilter.toUpperCase()
      );
      return s + platformOrders.reduce((sum, o) => sum + (o.matchedKitchenRevenue || 0), 0);
    }, 0);
  }, [filteredPlansForStats, planOrderStats, selectedPlatformFilter]);

  // Helper to extract menu-linked consumption of packaging & inventory from captured orders
  const calculatePlanConsumedStocks = useCallback(
    (capturedOrders: CapturedOrderDetail[]) => {
      const pkgUsedById = new Map<number, number>();
      const pkgUsedByName = new Map<string, number>();

      const invUsedById = new Map<number, { volume: number; unit: string }>();
      const invUsedByName = new Map<string, { volume: number; unit: string }>();

      capturedOrders.forEach(order => {
        (order.matchedItems || []).forEach(oi => {
          const rawFiId = Number(oi.foodItemId);
          const oiName = String(oi.foodItemName || (oi as any).name || '').trim().toLowerCase();
          const matchedFoodByName = oiName
            ? foodItems.find((f: any) => {
                const fn = String(f.name || '').trim().toLowerCase();
                return fn === oiName || oiName.startsWith(fn) || fn.startsWith(oiName);
              })
            : null;
          const fiId = !isNaN(rawFiId) && rawFiId > 0 ? rawFiId : (matchedFoodByName ? Number(matchedFoodByName.id) : 0);
          const qty = Number(oi.quantity) || 1;
          if ((!fiId && !matchedFoodByName) || qty <= 0) return;

          const foodItem = (fiId > 0 ? foodItems.find((f: any) => Number(f.id) === fiId) : null) || matchedFoodByName;
          if (!foodItem) return;

          // Extract linked packaging, ingredients, and recipes
          let itemPkgs: any[] = [];
          let itemIngs: any[] = [];
          let itemRecs: any[] = [];

          const hasVariants = Boolean(foodItem.variants && Array.isArray(foodItem.variants) && foodItem.variants.length > 0);
          if (hasVariants) {
            const oiVarName = String(oi.variantName || '').trim().toLowerCase();
            let matchedVariant: any = null;
            if (oiVarName) {
              matchedVariant = foodItem.variants.find((v: any) =>
                String(v.variantName || v.name || '').trim().toLowerCase() === oiVarName
              );
            }
            if (!matchedVariant && foodItem.variants.length === 1) {
              matchedVariant = foodItem.variants[0];
            }

            if (matchedVariant) {
              itemPkgs = (matchedVariant.packagings && matchedVariant.packagings.length > 0)
                ? matchedVariant.packagings
                : (matchedVariant.linkedPackagings || []);
              if (itemPkgs.length === 0 && (matchedVariant.packagingItemId || matchedVariant.packagingItemName)) {
                itemPkgs = [{
                  packagingItemId: matchedVariant.packagingItemId,
                  packagingItemName: matchedVariant.packagingItemName,
                  quantity: 1,
                  unitType: 'Piece'
                }];
              }
              itemIngs = (matchedVariant.ingredients && matchedVariant.ingredients.length > 0)
                ? matchedVariant.ingredients
                : (matchedVariant.linkedIngredients || []);
              itemRecs = (matchedVariant.linkedRecipes && matchedVariant.linkedRecipes.length > 0)
                ? matchedVariant.linkedRecipes
                : (matchedVariant.recipes || []);
            } else {
              itemPkgs = foodItem.linkedPackagings || [];
              itemIngs = foodItem.linkedIngredients || [];
              itemRecs = foodItem.linkedRecipes || [];
            }
          } else {
            itemPkgs = foodItem.linkedPackagings || [];
            itemIngs = foodItem.linkedIngredients || [];
            itemRecs = foodItem.linkedRecipes || [];
          }

          // 1. Packaging
          itemPkgs.forEach((pkg: any) => {
            const pId = Number(pkg.packagingItemId || pkg.id);
            const pName = String(pkg.packagingItemName || pkg.name || '').trim().toLowerCase();
            const pQtyPerDish = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity) || 1);
            const used = qty * pQtyPerDish;

            if (pId) {
              pkgUsedById.set(pId, (pkgUsedById.get(pId) || 0) + used);
            }
            if (pName) {
              pkgUsedByName.set(pName, (pkgUsedByName.get(pName) || 0) + used);
            }
          });

          // 2. Direct Ingredients
          itemIngs.forEach((ing: any) => {
            const iId = Number(ing.inventoryItemId || ing.inventory_item_id || ing.itemId || ing.id);
            const iName = String(ing.itemName || ing.name || '').trim().toLowerCase();
            const rawUnit = normalizeUnit(ing.unitType || ing.unit || 'Kg');

            let rawVol = (ing.unitSize !== undefined && ing.unitSize !== null && ing.unitSize !== '')
              ? Number(ing.unitSize)
              : (typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume) || 0));

            if (rawVol <= 0 && rawUnit.toLowerCase() === 'piece') {
              rawVol = 1;
            }

            const used = qty * rawVol;

            if (iId) {
              const current = invUsedById.get(iId);
              if (!current) {
                invUsedById.set(iId, { volume: used, unit: rawUnit });
              } else {
                const converted = convertVolume(used, rawUnit, current.unit);
                invUsedById.set(iId, { volume: current.volume + converted, unit: current.unit });
              }
            }
            if (iName) {
              const current = invUsedByName.get(iName);
              if (!current) {
                invUsedByName.set(iName, { volume: used, unit: rawUnit });
              } else {
                const converted = convertVolume(used, rawUnit, current.unit);
                invUsedByName.set(iName, { volume: current.volume + converted, unit: current.unit });
              }
            }
          });

          // 3. Recipe Ingredients
          itemRecs.forEach((r: any) => {
            const recId = Number(r.recipeId || r.id);
            const portionUnits = typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits) || 1);
            const recipeDef = availableRecipes.find((ar: any) => Number(ar.id) === recId);
            if (recipeDef && Array.isArray(recipeDef.ingredients)) {
              const yieldVol = (recipeDef.yieldVolume && recipeDef.yieldVolume > 0) ? recipeDef.yieldVolume : 1;
              const portionRatio = portionUnits / yieldVol;

              recipeDef.ingredients.forEach((ring: any) => {
                const rInvId = Number(ring.inventoryItemId || ring.id);
                const rInvName = String(ring.ingredientName || ring.name || '').trim().toLowerCase();
                const rUnit = normalizeUnit(ring.unit || 'Kg');
                let rVol = (Number(ring.consumedUnits) || 0) * portionRatio;
                if (rVol <= 0 && rUnit.toLowerCase() === 'piece') {
                  rVol = 1;
                }

                const used = qty * rVol;

                if (rInvId) {
                  const current = invUsedById.get(rInvId);
                  if (!current) {
                    invUsedById.set(rInvId, { volume: used, unit: rUnit });
                  } else {
                    const converted = convertVolume(used, rUnit, current.unit);
                    invUsedById.set(rInvId, { volume: current.volume + converted, unit: current.unit });
                  }
                }
                if (rInvName) {
                  const current = invUsedByName.get(rInvName);
                  if (!current) {
                    invUsedByName.set(rInvName, { volume: used, unit: rUnit });
                  } else {
                    const converted = convertVolume(used, rUnit, current.unit);
                    invUsedByName.set(rInvName, { volume: current.volume + converted, unit: current.unit });
                  }
                }
              });
            }
          });
        });
      });

      return { pkgUsedById, pkgUsedByName, invUsedById, invUsedByName };
    },
    [foodItems, availableRecipes]
  );

  // Auto-calculate packaging consumption and remaining units from live orders matching menu links
  const getPlanPackagingBreakdown = useCallback((plan: InvestmentPlan) => {
    const orderInfo = planOrderStats[plan.id];
    const capturedOrders = orderInfo ? (orderInfo.capturedOrders || []) : [];

    const { pkgUsedById, pkgUsedByName } = calculatePlanConsumedStocks(capturedOrders);

    if (Array.isArray(plan.packagings) && plan.packagings.length > 0) {
      return plan.packagings.map((pkg: any, idx: number) => {
        const pId = Number(pkg.packagingItemId);
        const pName = String(pkg.name || '').trim().toLowerCase();
        const funded = Number(pkg.totalRequiredQuantity) || Number((pkg as any).quantity) || 0;

        let consumed = 0;
        if (pId && pkgUsedById.has(pId)) {
          consumed = pkgUsedById.get(pId)!;
        } else if (pName && pkgUsedByName.has(pName)) {
          consumed = pkgUsedByName.get(pName)!;
        } else if (pName) {
          for (const [key, val] of pkgUsedByName.entries()) {
            if (key === pName || key.includes(pName) || pName.includes(key)) {
              consumed = val;
              break;
            }
          }
        }

        consumed = Math.min(funded, Math.round(consumed));
        const remaining = Math.max(0, funded - consumed);
        return {
          id: pkg.packagingItemId || `${plan.id}-pkg-${idx}`,
          packagingItemId: pkg.packagingItemId,
          name: pkg.name || 'Packaging Item',
          unit: pkg.unitType || 'Pcs',
          fundedQuantity: funded,
          consumedQuantity: consumed,
          remainingQuantity: remaining,
          pricePerPiece: Number(pkg.pricePerPiece) || 0,
          totalEstimatedCost: Number(pkg.totalEstimatedCost) || 0
        };
      });
    }

    if (Array.isArray(plan.ownershipRecords)) {
      const pkgRecords = plan.ownershipRecords.filter((r: any) => r.itemType === 'packaging');
      if (pkgRecords.length > 0) {
        return pkgRecords.map((r: any, idx: number) => {
          const pId = Number(r.itemId);
          const pName = String(r.itemName || '').trim().toLowerCase();
          const funded = Number(r.quantity) || 0;

          let consumed = 0;
          if (pId && pkgUsedById.has(pId)) {
            consumed = pkgUsedById.get(pId)!;
          } else if (pName && pkgUsedByName.has(pName)) {
            consumed = pkgUsedByName.get(pName)!;
          } else if (pName) {
            for (const [key, val] of pkgUsedByName.entries()) {
              if (key === pName || key.includes(pName) || pName.includes(key)) {
                consumed = val;
                break;
              }
            }
          }

          consumed = Math.min(funded, Math.round(consumed));
          const remaining = Math.max(0, funded - consumed);
          return {
            id: r.itemId || `${plan.id}-ownpkg-${idx}`,
            packagingItemId: r.itemId,
            name: r.itemName,
            unit: r.unit || 'Pcs',
            fundedQuantity: funded,
            consumedQuantity: consumed,
            remainingQuantity: remaining,
            pricePerPiece: funded > 0 ? (Number(r.amount) || 0) / funded : 0,
            totalEstimatedCost: Number(r.amount) || 0
          };
        });
      }
    }

    return [];
  }, [planOrderStats, calculatePlanConsumedStocks]);

  // Auto-calculate inventory consumption and remaining volume from live orders matching menu links
  const getPlanInventoryBreakdown = useCallback((plan: InvestmentPlan) => {
    const orderInfo = planOrderStats[plan.id];
    const capturedOrders = orderInfo ? (orderInfo.capturedOrders || []) : [];

    const { invUsedById, invUsedByName } = calculatePlanConsumedStocks(capturedOrders);

    if (Array.isArray(plan.ingredients) && plan.ingredients.length > 0) {
      return plan.ingredients.map((ing: any, idx: number) => {
        const iId = Number(ing.inventoryItemId);
        const iName = String(ing.itemName || '').trim().toLowerCase();
        const funded = Number(ing.totalRequiredVolume) || Number((ing as any).volume) || 0;
        const ingUnit = normalizeUnit(ing.unit || 'Kg');

        let consumed = 0;
        let usedObj = (iId && invUsedById.get(iId)) || (iName && invUsedByName.get(iName));
        if (!usedObj && iName) {
          for (const [key, val] of invUsedByName.entries()) {
            if (key === iName || key.includes(iName) || iName.includes(key)) {
              usedObj = val;
              break;
            }
          }
        }
        if (usedObj) {
          consumed = convertVolume(usedObj.volume, usedObj.unit, ingUnit);
        }

        consumed = Math.min(funded, Math.round(consumed * 100) / 100);
        const remaining = Math.max(0, Math.round((funded - consumed) * 100) / 100);

        return {
          id: ing.inventoryItemId || `${plan.id}-ing-${idx}`,
          inventoryItemId: ing.inventoryItemId,
          name: ing.itemName || 'Inventory Item',
          categoryName: ing.categoryName,
          unit: ing.unit || 'Kg',
          fundedVolume: funded,
          consumedVolume: consumed,
          remainingVolume: remaining,
          costPerUnit: Number(ing.costPerUnit) || 0,
          totalEstimatedCost: Number(ing.totalEstimatedCost) || 0
        };
      });
    }

    if (Array.isArray(plan.ownershipRecords)) {
      const invRecords = plan.ownershipRecords.filter((r: any) => r.itemType === 'inventory');
      if (invRecords.length > 0) {
        return invRecords.map((r: any, idx: number) => {
          const iId = Number(r.itemId);
          const iName = String(r.itemName || '').trim().toLowerCase();
          const funded = Number(r.quantity) || 0;
          const rUnit = normalizeUnit(r.unit || 'Kg');

          let consumed = 0;
          let usedObj = (iId && invUsedById.get(iId)) || (iName && invUsedByName.get(iName));
          if (!usedObj && iName) {
            for (const [key, val] of invUsedByName.entries()) {
              if (key === iName || key.includes(iName) || iName.includes(key)) {
                usedObj = val;
                break;
              }
            }
          }
          if (usedObj) {
            consumed = convertVolume(usedObj.volume, usedObj.unit, rUnit);
          }

          consumed = Math.min(funded, Math.round(consumed * 100) / 100);
          const remaining = Math.max(0, Math.round((funded - consumed) * 100) / 100);

          return {
            id: r.itemId || `${plan.id}-owning-${idx}`,
            inventoryItemId: r.itemId,
            name: r.itemName,
            unit: r.unit || 'Kg',
            fundedVolume: funded,
            consumedVolume: consumed,
            remainingVolume: remaining,
            costPerUnit: funded > 0 ? (Number(r.amount) || 0) / funded : 0,
            totalEstimatedCost: Number(r.amount) || 0
          };
        });
      }
    }

    return [];
  }, [planOrderStats, calculatePlanConsumedStocks]);

  // Daily velocity estimation
  const calculateDailyVelocity = (targetFoodItemIds: number[]): { velocityPerDay: number; estimatedDays: number } => {
    if (targetFoodItemIds.length === 0 || orders.length === 0) {
      return { velocityPerDay: 5, estimatedDays: Math.ceil(investTargetPlates / 5) };
    }

    let totalSold = 0;
    const orderDates: number[] = [];

    orders.forEach(o => {
      if (o.status === 'CANCELLED' || o.status === 'VOID') return;
      const t = new Date(o.createdAt).getTime();
      if (!isNaN(t)) orderDates.push(t);

      if (Array.isArray(o.items)) {
        o.items.forEach((oi: any) => {
          if (targetFoodItemIds.includes(Number(oi.foodItemId))) {
            totalSold += Number(oi.quantity) || 1;
          }
        });
      }
    });

    let daySpan = 30;
    if (orderDates.length >= 2) {
      const minDate = Math.min(...orderDates);
      const maxDate = Math.max(...orderDates);
      const diffDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
      if (diffDays > 0) daySpan = Math.max(diffDays, 1);
    }

    let velocity = totalSold > 0 ? (totalSold / daySpan) : 0;
    if (velocity <= 0) {
      const allPlates = orders.reduce((sum, o) => sum + (o.items?.length || 1), 0);
      const totalDishCount = Math.max(foodItems.length, 1);
      const kitchenAvg = allPlates / (daySpan * totalDishCount);
      velocity = Math.max(0.5, Math.round(kitchenAvg * 10) / 10);
    }

    const estimatedDays = Math.max(1, Math.ceil(investTargetPlates / velocity));
    return {
      velocityPerDay: Math.round(velocity * 10) / 10,
      estimatedDays
    };
  };

  // ==========================================
  // DYNAMIC INGREDIENT & PACKAGING AGGREGATION
  // Supports dishes with variants or individual variants
  // ==========================================
  const currentAggregation = useMemo(() => {
    interface EffectiveTarget {
      foodItemId: number;
      foodItemName: string;
      variantId?: number;
      variantName?: string;
      displayName: string;
      sellingPrice: number;
      ingredients: any[];
      recipes: any[];
      packagings: any[];
    }

    const effectiveTargets: EffectiveTarget[] = [];

    foodItems.forEach(item => {
      if (!investSelectedFoodItemIds.includes(item.id)) return;

      const hasVariants = Boolean(item.variants && Array.isArray(item.variants) && item.variants.length > 0);

      if (hasVariants) {
        const itemVariants = item.variants as any[];
        const selectedForThisItem = itemVariants.filter(v => {
          const vKey = getVariantKey(item.id, v.id, v.variantName);
          return investSelectedVariantKeys.includes(vKey);
        });

        // If user selected parent item but no specific variant keys, take all variants
        const targets = selectedForThisItem.length > 0 ? selectedForThisItem : itemVariants;

        targets.forEach(v => {
          const vPrice = getVariantPrice(v, item);
          const vIngs = (v.ingredients && v.ingredients.length > 0) ? v.ingredients : (v.linkedIngredients || []);
          const vRecs = (v.linkedRecipes && v.linkedRecipes.length > 0) ? v.linkedRecipes : (v.recipes || []);
          let vPkgs = (v.packagings && v.packagings.length > 0) ? v.packagings : (v.linkedPackagings || []);
          if (vPkgs.length === 0 && (v.packagingItemId || v.packagingItemName)) {
            vPkgs = [{
              packagingItemId: v.packagingItemId,
              packagingItemName: v.packagingItemName,
              quantity: 1,
              unitType: 'Piece',
              pricePerPiece: v.packagingCost || 0,
              cost: v.packagingCost || 0
            }];
          }

          effectiveTargets.push({
            foodItemId: item.id,
            foodItemName: item.name,
            variantId: v.id,
            variantName: v.variantName,
            displayName: `${item.name} (${v.variantName})`,
            sellingPrice: vPrice,
            ingredients: vIngs,
            recipes: vRecs,
            packagings: vPkgs
          });
        });
      } else {
        // Non-variant item
        const itemPrice = typeof item.price === 'number'
          ? item.price
          : (parseFloat(item.price) || (item.channelPrices?.[0]?.price || 120));

        effectiveTargets.push({
          foodItemId: item.id,
          foodItemName: item.name,
          displayName: item.name,
          sellingPrice: itemPrice,
          ingredients: item.linkedIngredients || [],
          recipes: item.linkedRecipes || [],
          packagings: item.linkedPackagings || []
        });
      }
    });

    // Aggregate required materials
    const ingMap: Record<number, AggregatedIngredient> = {};
    const pkgMap: Record<number, AggregatedPackaging> = {};
    let totalRevenue = 0;

    effectiveTargets.forEach(target => {
      totalRevenue += target.sellingPrice * investTargetPlates;

      // 1. Ingredients
      target.ingredients.forEach(ing => {
        const invItemId = Number(ing.inventoryItemId || ing.inventory_item_id || ing.itemId || ing.id);
        if (!invItemId) return;

        const invOpt = inventoryOptions.find(o => Number(o.id) === invItemId);
        const invName = ing.itemName || ing.name || invOpt?.name || `Item #${invItemId}`;
        const rawUnit = ing.unitType || ing.unit || invOpt?.unit || 'Kg';
        const unit = normalizeUnit(rawUnit);

        let rawVol = (ing.unitSize !== undefined && ing.unitSize !== null && ing.unitSize !== '')
          ? Number(ing.unitSize)
          : (typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume) || 0));

        if (rawVol <= 0 && (unit.toLowerCase() === 'piece' || invOpt?.unit?.toLowerCase() === 'piece')) {
          rawVol = 1;
        }

        const stdRate = (invOpt && invOpt.costPerUnit > 0)
          ? invOpt.costPerUnit
          : (ing.amount && rawVol > 0 ? (Number(ing.amount) / rawVol) : 50);
        const stdUnit = invOpt?.unit || unit || 'Kg';
        const costForThisDish = calculateVolumeCost(rawVol, unit, stdRate, stdUnit);

        const reqVol = Math.round(rawVol * investTargetPlates * 100) / 100;
        const estCost = Math.round(costForThisDish * investTargetPlates * 100) / 100;

        if (!ingMap[invItemId]) {
          ingMap[invItemId] = {
            inventoryItemId: invItemId,
            itemName: invName,
            categoryName: invOpt?.categoryName,
            inventoryCategoryId: invOpt?.categoryId,
            volumePerPlate: rawVol,
            unit,
            costPerUnit: stdRate,
            stdUnit,
            costPerPlate: costForThisDish,
            totalRequiredVolume: reqVol,
            totalEstimatedCost: estCost
          };
        } else {
          ingMap[invItemId].volumePerPlate += rawVol;
          ingMap[invItemId].costPerPlate += costForThisDish;
          ingMap[invItemId].totalRequiredVolume = Math.round((ingMap[invItemId].totalRequiredVolume + reqVol) * 100) / 100;
          ingMap[invItemId].totalEstimatedCost = Math.round((ingMap[invItemId].totalEstimatedCost + estCost) * 100) / 100;
        }
      });

      // 2. Recipes
      target.recipes.forEach(r => {
        const recId = Number(r.recipeId || r.id);
        const recipeDef = availableRecipes.find(ar => Number(ar.id) === recId);
        if (recipeDef && Array.isArray(recipeDef.ingredients)) {
          const portionUnits = typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits) || 1);
          const recipeYield = (recipeDef.yieldVolume && recipeDef.yieldVolume > 0) ? recipeDef.yieldVolume : 1;
          const portionRatio = portionUnits / recipeYield;

          recipeDef.ingredients.forEach((ring: any) => {
            const invItemId = Number(ring.inventoryItemId || ring.id);
            if (!invItemId) return;

            const invOpt = inventoryOptions.find(o => Number(o.id) === invItemId);
            const invName = ring.ingredientName || ring.name || invOpt?.name || `Item #${invItemId}`;
            const rUnit = normalizeUnit(ring.unit || invOpt?.unit || 'Kg');
            let rVol = (Number(ring.consumedUnits) || 0) * portionRatio;
            if (rVol <= 0 && (rUnit.toLowerCase() === 'piece' || invOpt?.unit?.toLowerCase() === 'piece')) {
              rVol = 1;
            }
            const stdRate = (invOpt && invOpt.costPerUnit > 0) ? invOpt.costPerUnit : (Number(ring.costPerUnit) || 50);
            const stdUnit = invOpt?.unit || rUnit || 'Kg';
            const costForThisDish = calculateVolumeCost(rVol, rUnit, stdRate, stdUnit);

            const reqVol = Math.round(rVol * investTargetPlates * 100) / 100;
            const estCost = Math.round(costForThisDish * investTargetPlates * 100) / 100;

            if (!ingMap[invItemId]) {
              ingMap[invItemId] = {
                inventoryItemId: invItemId,
                itemName: invName,
                categoryName: invOpt?.categoryName,
                inventoryCategoryId: invOpt?.categoryId,
                volumePerPlate: Math.round(rVol * 1000) / 1000,
                unit: rUnit,
                costPerUnit: stdRate,
                stdUnit,
                costPerPlate: costForThisDish,
                totalRequiredVolume: reqVol,
                totalEstimatedCost: estCost
              };
            } else {
              ingMap[invItemId].volumePerPlate += rVol;
              ingMap[invItemId].costPerPlate += costForThisDish;
              ingMap[invItemId].totalRequiredVolume = Math.round((ingMap[invItemId].totalRequiredVolume + reqVol) * 100) / 100;
              ingMap[invItemId].totalEstimatedCost = Math.round((ingMap[invItemId].totalEstimatedCost + estCost) * 100) / 100;
            }
          });
        }
      });

      // 3. Packaging
      target.packagings.forEach(pkg => {
        const pkgItemId = Number(pkg.packagingItemId || pkg.id);
        if (!pkgItemId) return;

        const pkgOpt = packagingOptions.find(p => Number(p.id) === pkgItemId);
        const pkgName = pkgOpt?.name || pkg.packagingItemName || pkg.name || `Box #${pkgItemId}`;
        const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity) || 1);
        const rate = (pkgOpt && pkgOpt.pricePerPiece > 0)
          ? pkgOpt.pricePerPiece
          : (pkg.pricePerPiece || (typeof pkg.cost === 'number' && qty > 0 ? (pkg.cost / qty) : 5));
        const costForThisDish = Math.round(qty * rate * 100) / 100;

        const reqQty = Math.round(qty * investTargetPlates * 100) / 100;
        const estCost = Math.round(costForThisDish * investTargetPlates * 100) / 100;

        if (!pkgMap[pkgItemId]) {
          pkgMap[pkgItemId] = {
            packagingItemId: pkgItemId,
            name: pkgName,
            quantityPerPlate: qty,
            unitType: pkgOpt?.unitType || pkg.unitType || 'Piece',
            pricePerPiece: rate,
            costPerPlate: costForThisDish,
            totalRequiredQuantity: reqQty,
            totalEstimatedCost: estCost
          };
        } else {
          pkgMap[pkgItemId].quantityPerPlate += qty;
          pkgMap[pkgItemId].costPerPlate += costForThisDish;
          pkgMap[pkgItemId].totalRequiredQuantity = Math.round((pkgMap[pkgItemId].totalRequiredQuantity + reqQty) * 100) / 100;
          pkgMap[pkgItemId].totalEstimatedCost = Math.round((pkgMap[pkgItemId].totalEstimatedCost + estCost) * 100) / 100;
        }
      });
    });

    const ingredientsList = Object.values(ingMap);
    const packagingList = Object.values(pkgMap);

    const ingTotalCost = ingredientsList.reduce((sum, i) => sum + (Number(i.totalEstimatedCost) || 0), 0);
    const pkgTotalCost = packagingList.reduce((sum, p) => sum + (Number(p.totalEstimatedCost) || 0), 0);
    let totalInvestment = Math.round((ingTotalCost + pkgTotalCost) * 100) / 100;

    // Fallback if dishes have no ingredients or recipes linked in DB yet
    if (totalInvestment <= 0 && effectiveTargets.length > 0 && totalRevenue > 0) {
      totalInvestment = Math.round(totalRevenue * 0.35);
    }

    const projectedRevenue = Math.round(totalRevenue);
    const targetProfit = Math.max(0, Math.round(projectedRevenue - totalInvestment));
    const roiPercentage = totalInvestment > 0 ? Math.round((targetProfit / totalInvestment) * 100) : 0;

    const velocityInfo = calculateDailyVelocity(investSelectedFoodItemIds);

    return {
      effectiveTargets,
      selectedItems: effectiveTargets,
      ingredientsList,
      packagingList,
      totalInvestment,
      projectedRevenue,
      targetProfit,
      roiPercentage,
      velocityPerDay: velocityInfo.velocityPerDay,
      estimatedDays: velocityInfo.estimatedDays
    };
  }, [
    investSelectedFoodItemIds,
    investSelectedVariantKeys,
    foodItems,
    inventoryOptions,
    packagingOptions,
    availableRecipes,
    investTargetPlates,
    orders
  ]);

  // ==========================================
  // HANDLERS: PARTNER MANAGEMENT
  // ==========================================
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        triggerToast('Photo file size exceeds 2MB limit');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewPartnerPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartnerName.trim()) {
      triggerToast('Please enter the partner name');
      return;
    }

    try {
      const payload = {
        name: newPartnerName.trim(),
        photo: newPartnerPhoto.trim() || undefined,
        phone: newPartnerPhone.trim() || undefined,
        email: newPartnerEmail.trim() || undefined,
        notes: newPartnerNotes.trim() || undefined
      };

      const res = await createInvestPartner(payload);
      const newPartner: Partner = {
        id: String(res.id || `partner-${Date.now()}`),
        name: res.name || newPartnerName.trim(),
        photo: res.photo || newPartnerPhoto.trim() || undefined,
        phone: res.phone || newPartnerPhone.trim() || undefined,
        email: res.email || newPartnerEmail.trim() || undefined,
        notes: res.notes || newPartnerNotes.trim() || undefined,
        createdAt: res.createdAt || new Date().toISOString()
      };

      const updated = [newPartner, ...partners];
      setPartners(updated);
      saveStoredPartners(updated);
      triggerToast(`Partner ${newPartner.name} created successfully`);
    } catch (err: any) {
      console.warn('Backend create partner failed, falling back to local save:', err);
      const newPartner: Partner = {
        id: `partner-${Date.now()}`,
        name: newPartnerName.trim(),
        photo: newPartnerPhoto.trim() || undefined,
        phone: newPartnerPhone.trim() || undefined,
        email: newPartnerEmail.trim() || undefined,
        notes: newPartnerNotes.trim() || undefined,
        createdAt: new Date().toISOString()
      };
      const updated = [newPartner, ...partners];
      setPartners(updated);
      saveStoredPartners(updated);
      triggerToast(`Partner ${newPartner.name} saved`);
    } finally {
      setNewPartnerName('');
      setNewPartnerPhoto('');
      setNewPartnerPhone('');
      setNewPartnerEmail('');
      setNewPartnerNotes('');
      setIsAddPartnerModalOpen(false);
    }
  };

  const handleDeletePartner = async (partnerId: string, partnerName: string) => {
    if (!window.confirm(`Are you sure you want to delete partner "${partnerName}"? Their past investment plans will also be archived.`)) {
      return;
    }

    try {
      const numericId = Number(partnerId);
      if (!isNaN(numericId) && numericId > 0) {
        await deleteInvestPartner(numericId).catch(e => console.warn('Backend delete partner warn:', e));
      }
    } catch (err) {
      console.warn('Backend delete partner error:', err);
    }

    const updatedPartners = partners.filter(p => p.id !== partnerId);
    setPartners(updatedPartners);
    saveStoredPartners(updatedPartners);

    const updatedPlans = plans.filter(p => p.partnerId !== partnerId);
    setPlans(updatedPlans);
    saveStoredPlans(updatedPlans);

    const updatedOwnership = ownershipRecords.filter(o => o.partnerId !== partnerId);
    setOwnershipRecords(updatedOwnership);
    saveStoredOwnership(updatedOwnership);

    triggerToast(`Partner ${partnerName} deleted`);
  };

  // ==========================================
  // HANDLERS: CATEGORY, FOOD ITEM & VARIANT SELECTION
  // ==========================================
  const handleToggleCategory = (catId: number) => {
    const catItems = foodItems.filter(item => itemMatchesCategory(item, catId));
    const catItemIds = catItems.map(item => item.id);
    const allCatItemsSelected = catItemIds.length > 0 && catItemIds.every(id => investSelectedFoodItemIds.includes(id));

    if (allCatItemsSelected) {
      // Deselect all items & their variants in this category
      const catVariantKeys: string[] = [];
      catItems.forEach(item => {
        (item.variants || []).forEach((v: any) => {
          catVariantKeys.push(getVariantKey(item.id, v.id, v.variantName));
        });
      });

      setInvestSelectedFoodItemIds(prev => prev.filter(id => !catItemIds.includes(id)));
      setInvestSelectedVariantKeys(prev => prev.filter(k => !catVariantKeys.includes(k)));
      setInvestSelectedCategoryIds(prev => prev.filter(id => id !== catId));
    } else {
      // Select all items & their variants in this category
      const newVariantKeys: string[] = [];
      catItems.forEach(item => {
        (item.variants || []).forEach((v: any) => {
          newVariantKeys.push(getVariantKey(item.id, v.id, v.variantName));
        });
      });

      setInvestSelectedFoodItemIds(prev => Array.from(new Set([...prev, ...catItemIds])));
      setInvestSelectedVariantKeys(prev => Array.from(new Set([...prev, ...newVariantKeys])));
      setInvestSelectedCategoryIds(prev => Array.from(new Set([...prev, catId])));
    }
  };

  const handleToggleFoodItem = (itemId: number, catId?: number) => {
    const item = foodItems.find(i => Number(i.id) === Number(itemId));
    const hasVariants = Boolean(item?.variants && Array.isArray(item.variants) && item.variants.length > 0);

    if (hasVariants && item) {
      const allKeys = (item.variants as any[]).map(v => getVariantKey(itemId, v.id, v.variantName));
      const allSelected = allKeys.length > 0 && allKeys.every(k => investSelectedVariantKeys.includes(k));

      if (allSelected) {
        // Deselect item and all its variants
        setInvestSelectedFoodItemIds(prev => prev.filter(id => id !== itemId));
        setInvestSelectedVariantKeys(prev => prev.filter(k => !allKeys.includes(k)));
      } else {
        // Select item and all its variants, auto-expand
        setInvestSelectedFoodItemIds(prev => Array.from(new Set([...prev, itemId])));
        setInvestSelectedVariantKeys(prev => Array.from(new Set([...prev, ...allKeys])));
        setExpandedVariantItemIds(prev => Array.from(new Set([...prev, itemId])));
      }
    } else {
      // Non-variant item
      setInvestSelectedFoodItemIds(prev => {
        return prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId];
      });
    }

    if (catId) {
      setTimeout(() => {
        setInvestSelectedCategoryIds(prev => {
          const catItemIds = foodItems.filter(i => itemMatchesCategory(i, catId)).map(i => i.id);
          const allCatSelected = catItemIds.length > 0 && catItemIds.every(id =>
            (id === itemId ? !investSelectedFoodItemIds.includes(itemId) : investSelectedFoodItemIds.includes(id))
          );
          return allCatSelected ? Array.from(new Set([...prev, catId])) : prev.filter(id => id !== catId);
        });
      }, 0);
    }
  };

  const handleToggleVariant = (itemId: number, variant: any, catId?: number) => {
    const vKey = getVariantKey(itemId, variant.id, variant.variantName);
    const isSelected = investSelectedVariantKeys.includes(vKey);

    setInvestSelectedVariantKeys(prev => {
      const nextKeys = isSelected ? prev.filter(k => k !== vKey) : [...prev, vKey];

      const item = foodItems.find(i => Number(i.id) === Number(itemId));
      const itemKeys = (item?.variants || []).map((v: any) => getVariantKey(itemId, v.id, v.variantName));
      const hasRemaining = itemKeys.some((k: string) => nextKeys.includes(k));

      if (hasRemaining) {
        setInvestSelectedFoodItemIds(p => Array.from(new Set([...p, itemId])));
      } else {
        setInvestSelectedFoodItemIds(p => p.filter(id => id !== itemId));
      }

      return nextKeys;
    });

    if (catId) {
      setTimeout(() => {
        setInvestSelectedCategoryIds(prev => {
          const catItemIds = foodItems.filter(i => itemMatchesCategory(i, catId)).map(i => i.id);
          const allCatSelected = catItemIds.length > 0 && catItemIds.every(id => investSelectedFoodItemIds.includes(id));
          return allCatSelected ? Array.from(new Set([...prev, catId])) : prev.filter(id => id !== catId);
        });
      }, 0);
    }
  };

  const toggleExpandVariant = (itemId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedVariantItemIds(prev =>
      prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]
    );
  };

  // ==========================================
  // MODAL HELPERS & HANDLERS: ADD INVENTORY & PACKAGING
  // ==========================================
  const dbCategoriesList = useMemo(() => {
    return rawDbCategories.map((c: any) => c.name).filter(Boolean);
  }, [rawDbCategories]);

  const currentCategoryDbItems = useMemo(() => {
    const cat = rawDbCategories.find((c: any) => c.name === invFormCategory);
    return cat && Array.isArray(cat.items) ? cat.items.map((i: any) => i.name) : [];
  }, [rawDbCategories, invFormCategory]);

  const handleAddCategoryInModal = async () => {
    const trimmed = invCustomCategoryInput.trim();
    if (!trimmed) {
      triggerToast('Category name cannot be empty');
      return;
    }
    try {
      await addCategory(trimmed);
      await loadCoreData();
      setInvFormCategory(trimmed);
      setInvIsAddingCustomCategory(false);
      setInvCustomCategoryInput('');
      triggerToast(`Category "${trimmed}" created!`);
    } catch (err: any) {
      triggerToast(err?.message || 'Failed to add category');
    }
  };

  const handleAddItemInModal = async () => {
    const trimmed = invCustomItemInput.trim();
    if (!trimmed) {
      triggerToast('Item name cannot be empty');
      return;
    }
    const cat = rawDbCategories.find((c: any) => c.name === invFormCategory);
    if (!cat) {
      triggerToast('Please select category first');
      return;
    }
    try {
      await addItem(cat.id, trimmed);
      await loadCoreData();
      setInvFormItemName(trimmed);
      setInvIsAddingCustomItem(false);
      setInvCustomItemInput('');
      triggerToast(`Item "${trimmed}" created!`);
    } catch (err: any) {
      triggerToast(err?.message || 'Failed to add item');
    }
  };

  const handleInvImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setInvFormImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setInvFormImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddInventorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invFormCategory) {
      triggerToast('Please select or add a category');
      return;
    }
    if (!invFormItemName) {
      triggerToast('Please select or add an item name');
      return;
    }
    if (!invFormUnitValue || parseFloat(invFormUnitValue) <= 0) {
      triggerToast('Please enter a valid unit size');
      return;
    }
    if (!invFormAmount || parseFloat(invFormAmount) <= 0) {
      triggerToast('Please enter purchase amount');
      return;
    }

    setIsSubmittingInventory(true);
    try {
      const cat = rawDbCategories.find((c: any) => c.name === invFormCategory);
      const item = cat?.items?.find((i: any) => i.name === invFormItemName);
      if (!cat || !item) {
        triggerToast('Could not resolve category and item IDs');
        setIsSubmittingInventory(false);
        return;
      }

      const payload = {
        is_customDate: invFormUseCustomDate ? 'True' : 'False',
        timestamp: invFormUseCustomDate && invFormCustomDate ? invFormCustomDate : '',
        Inventory_category_id: cat.id,
        Inventory_Item_id: item.id,
        unit_size: parseFloat(invFormUnitValue),
        unit_type: invFormUnitType.toUpperCase(),
        amount: parseFloat(invFormAmount),
        has_expiry: invFormHasExpiry,
        expiry_date: invFormHasExpiry && invFormExpiryDate ? invFormExpiryDate : null,
        supplierName: selectedPartnerForInvest?.name ? `Partner - ${selectedPartnerForInvest.name}` : undefined
      };

      await addIncomingInventory(payload, invFormImageFile);
      triggerToast(`Inventory item "${invFormItemName}" added to stock successfully!`);

      const addedVol = parseFloat(invFormUnitValue) || 0;
      const addedAmt = parseFloat(invFormAmount) || 0;

      // If creating inside Inventory & Packaging wizard, auto-select this newly added inventory item
      if (isInvestModalOpen && investMode === 'inventory_packaging') {
        const rateInfo = calculateStandardUnitRate(addedVol || 1, invFormUnitType, addedAmt);
        const effRate = rateInfo.rate > 0 ? rateInfo.rate : (addedVol > 0 ? addedAmt / addedVol : 0);
        const stdU = rateInfo.stdUnit || invFormUnitType || 'Kg';

        setSelectedInvestInventories(prev => {
          const existingIdx = prev.findIndex(x => Number(x.inventoryItemId) === Number(item.id));
          const entry: SelectedInvestInventoryItem = {
            inventoryItemId: Number(item.id),
            itemName: item.name,
            categoryName: cat.name,
            categoryId: Number(cat.id),
            volume: addedVol,
            unit: invFormUnitType || 'Kg',
            costPerUnit: effRate,
            stdUnit: stdU,
            investedAmount: Math.round(addedAmt * 100) / 100,
            source: 'newly_added'
          };
          if (existingIdx >= 0) {
            const copy = [...prev];
            copy[existingIdx] = {
              ...copy[existingIdx],
              volume: Math.round((copy[existingIdx].volume + addedVol) * 1000) / 1000,
              investedAmount: Math.round((copy[existingIdx].investedAmount + addedAmt) * 100) / 100,
              source: 'newly_added'
            };
            return copy;
          }
          return [...prev, entry];
        });
        setInvSelectTab('existing');
      } else if (selectedPartnerForInvest) {
        // Record immediate ownership if partner selected (outside inventory_packaging wizard, which records on Finish)
        let ownId = `own-manual-${Date.now()}`;
        const timestampIso = invFormUseCustomDate && invFormCustomDate ? new Date(invFormCustomDate).toISOString() : new Date().toISOString();
        try {
          const res = await createInvestStockOwnership({
            partnerId: selectedPartnerForInvest.id,
            partnerName: selectedPartnerForInvest.name,
            itemType: 'inventory',
            itemId: item.id,
            itemName: item.name,
            quantity: addedVol,
            unit: invFormUnitType,
            amount: addedAmt,
            timestamp: timestampIso
          });
          if (res?.id) ownId = String(res.id);
        } catch (e) {
          console.warn('Backend stock ownership error:', e);
        }
        const newOwn: StockOwnershipRecord = {
          id: ownId,
          partnerId: selectedPartnerForInvest.id,
          partnerName: selectedPartnerForInvest.name,
          itemType: 'inventory',
          itemId: item.id,
          itemName: item.name,
          quantity: addedVol,
          unit: invFormUnitType,
          amount: addedAmt,
          timestamp: timestampIso
        };
        const updated = [newOwn, ...ownershipRecords];
        setOwnershipRecords(updated);
        saveStoredOwnership(updated);
      }

      await loadCoreData();

      setIsAddInventoryModalOpen(false);
      setInvFormCategory('');
      setInvFormItemName('');
      setInvFormUnitValue('');
      setInvFormAmount('');
      setInvFormImage('');
      setInvFormImageFile(null);
      setInvFormHasExpiry(false);
      setInvFormExpiryDate('');
    } catch (err: any) {
      console.error('Failed to add inventory:', err);
      triggerToast(err?.message || 'Failed to add inventory');
    } finally {
      setIsSubmittingInventory(false);
    }
  };

  const handlePkgImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPkgFormImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPkgFormImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddPackagingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const containerName = pkgIsAddingCustomContainer ? pkgCustomContainerInput.trim() : pkgFormContainer.trim();
    if (!containerName) {
      triggerToast('Please select or enter a container name');
      return;
    }
    const unitSizeNum = parseFloat(pkgFormUnitSize) || 0;
    if (unitSizeNum <= 0) {
      triggerToast('Please enter valid purchased count');
      return;
    }
    const totalPriceNum = parseFloat(pkgFormTotalPrice) || 0;
    if (totalPriceNum <= 0) {
      triggerToast('Please enter total purchase price');
      return;
    }

    setIsSubmittingPackaging(true);
    try {
      const pricePerPieceNum = totalPriceNum / unitSizeNum;
      const payload = {
        name: containerName,
        unitSize: unitSizeNum,
        unitType: pkgFormUnitType || 'Piece',
        totalPrice: totalPriceNum,
        pricePerPiece: pricePerPieceNum,
        isCustomDate: pkgFormUseCustomDate ? 'true' : 'false',
        timestamp: pkgFormUseCustomDate && pkgFormCustomDate ? pkgFormCustomDate : undefined,
        supplierName: selectedPartnerForInvest?.name ? `Partner - ${selectedPartnerForInvest.name}` : undefined
      };

      await addPackaging(payload, pkgFormImageFile);
      triggerToast(`Packaging container "${containerName}" added to stock successfully!`);

      // Resolve created packaging item ID from backend
      const latestPkgs = await fetchPackagingAll().catch(() => []);
      const matchedPkg = Array.isArray(latestPkgs)
        ? latestPkgs
            .filter((p: any) => String(p.name || '').trim().toLowerCase() === containerName.toLowerCase())
            .sort((a: any, b: any) => (Number(b.id) || 0) - (Number(a.id) || 0))[0]
        : null;
      const resolvedPkgId = Number(matchedPkg?.id) || Date.now();

      if (isInvestModalOpen && investMode === 'inventory_packaging') {
        setSelectedInvestPackagings(prev => {
          const existingIdx = prev.findIndex(x => Number(x.packagingItemId) === resolvedPkgId);
          const entry: SelectedInvestPackagingItem = {
            packagingItemId: resolvedPkgId,
            name: containerName,
            quantity: unitSizeNum,
            unitType: pkgFormUnitType || 'Piece',
            pricePerPiece: Math.round(pricePerPieceNum * 100) / 100,
            investedAmount: Math.round(totalPriceNum * 100) / 100,
            source: 'newly_added'
          };
          if (existingIdx >= 0) {
            const copy = [...prev];
            copy[existingIdx] = {
              ...copy[existingIdx],
              quantity: Math.round((copy[existingIdx].quantity + unitSizeNum) * 100) / 100,
              investedAmount: Math.round((copy[existingIdx].investedAmount + totalPriceNum) * 100) / 100,
              source: 'newly_added'
            };
            return copy;
          }
          return [...prev, entry];
        });
        setPkgSelectTab('existing');
      } else if (selectedPartnerForInvest) {
        let ownId = `own-pkg-manual-${Date.now()}`;
        const timestampIso = pkgFormUseCustomDate && pkgFormCustomDate ? new Date(pkgFormCustomDate).toISOString() : new Date().toISOString();
        try {
          const res = await createInvestStockOwnership({
            partnerId: selectedPartnerForInvest.id,
            partnerName: selectedPartnerForInvest.name,
            itemType: 'packaging',
            itemId: resolvedPkgId,
            itemName: containerName,
            quantity: unitSizeNum,
            unit: pkgFormUnitType,
            amount: totalPriceNum,
            timestamp: timestampIso
          });
          if (res?.id) ownId = String(res.id);
        } catch (e) {
          console.warn('Backend stock ownership error:', e);
        }
        const newOwn: StockOwnershipRecord = {
          id: ownId,
          partnerId: selectedPartnerForInvest.id,
          partnerName: selectedPartnerForInvest.name,
          itemType: 'packaging',
          itemId: resolvedPkgId,
          itemName: containerName,
          quantity: unitSizeNum,
          unit: pkgFormUnitType,
          amount: totalPriceNum,
          timestamp: timestampIso
        };
        const updated = [newOwn, ...ownershipRecords];
        setOwnershipRecords(updated);
        saveStoredOwnership(updated);
      }

      await loadCoreData();

      setIsAddPackagingModalOpen(false);
      setPkgFormContainer('');
      setPkgIsAddingCustomContainer(false);
      setPkgCustomContainerInput('');
      setPkgFormUnitSize('');
      setPkgFormTotalPrice('');
      setPkgFormImageFile(null);
      setPkgFormImagePreview('');
    } catch (err: any) {
      console.error('Failed to add packaging:', err);
      triggerToast(err?.message || 'Failed to add packaging');
    } finally {
      setIsSubmittingPackaging(false);
    }
  };

  // ==========================================
  // HANDLERS: CREATE INVESTMENT PLAN & STOCK INFLOW
  // ==========================================
  const getNormalizedPlanStatus = (status?: string): 'ONGOING' | 'COMPLETED' => {
    const upper = String(status || '').toUpperCase();
    if (upper === 'COMPLETED') return 'COMPLETED';
    return 'ONGOING';
  };

  const getPlanStatusLabel = (status?: string): string => {
    return getNormalizedPlanStatus(status) === 'COMPLETED' ? 'Completed' : 'Ongoing';
  };

  const handleConfirmPlanStatusChange = async () => {
    if (!pendingStatusChange) return;
    const { plan, targetStatus } = pendingStatusChange;
    setIsUpdatingPlanStatus(true);
    try {
      const numericId = Number(plan.id);
      if (!isNaN(numericId) && numericId > 0) {
        await updateInvestmentPlan(numericId, { status: targetStatus }).catch(e => console.warn('Backend update status error:', e));
      }
    } catch (err) {
      console.warn('Backend update plan status error:', err);
    }
    const nowIso = new Date().toISOString();
    const updated = plans.map(p =>
      p.id === plan.id
        ? {
            ...p,
            status: targetStatus as any,
            completedAt: targetStatus === 'COMPLETED' ? (p.completedAt || nowIso) : undefined
          }
        : p
    );
    setPlans(updated);
    saveStoredPlans(updated);
    triggerToast(`Investment plan status changed to ${getPlanStatusLabel(targetStatus)}`);
    setIsUpdatingPlanStatus(false);
    setPendingStatusChange(null);
  };

  const openEditPlanModal = (plan: InvestmentPlan) => {
    const freshPlan = plans.find(p => String(p.id) === String(plan.id)) || plan;
    setEditingPlan(freshPlan);
    setEditPlanTitle(freshPlan.planTitle || '');
    setEditPlanStatus((freshPlan.status as any) || 'ONGOING');
    const totInv = Number(freshPlan.totalInvestment) || 0;
    setEditPlanTotalInvestment(totInv);
    const planExtra = (freshPlan.extraAmount !== undefined && freshPlan.extraAmount !== null && Number(freshPlan.extraAmount) > 0)
      ? Number(freshPlan.extraAmount)
      : Math.max(0, (Number(freshPlan.amountReceived) || 0) - totInv);
    const initialAmtRecv = (freshPlan.amountReceived !== undefined && freshPlan.amountReceived !== null && Number(freshPlan.amountReceived) > 0)
      ? Number(freshPlan.amountReceived)
      : (totInv + planExtra);
    setEditPlanAmountReceived(initialAmtRecv);
    setEditPlanEstimatedDays(freshPlan.estimatedDays || 1);
  };

  const handleSavePlanEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;

    setIsSubmittingPlanEdit(true);
    const extra = Math.max(0, editPlanAmountReceived - editPlanTotalInvestment);

    // Auto-calculate remaining packaging summary string from live orders deduction
    const pkgBreakdown = getPlanPackagingBreakdown(editingPlan);
    const calculatedRemaining = pkgBreakdown.length > 0
      ? pkgBreakdown.map((p: any) => `${p.name}: ${p.remainingQuantity} ${p.unit}`).join(', ')
      : (editingPlan.remainingPackaging || '0 Units');

    try {
      const numericId = Number(editingPlan.id);
      let backendPlan: any = null;
      if (!isNaN(numericId) && numericId > 0) {
        backendPlan = await updateInvestmentPlan(numericId, {
          planTitle: editPlanTitle.trim(),
          status: editPlanStatus,
          totalInvestment: editPlanTotalInvestment,
          amountReceived: editPlanAmountReceived,
          extraAmount: extra,
          targetPlates: editingPlan.targetPlates || 1,
          estimatedDays: editPlanEstimatedDays,
          remainingPackaging: calculatedRemaining
        } as any).catch(err => {
          console.warn('Backend update error, saving locally:', err);
          return null;
        });
      }

      let resolvedAmt = editPlanAmountReceived;
      let resolvedExtra = extra;
      if (backendPlan) {
        if (backendPlan.amountReceived !== undefined && backendPlan.amountReceived !== null) {
          resolvedAmt = Number(backendPlan.amountReceived);
        }
        if (backendPlan.extraAmount !== undefined && backendPlan.extraAmount !== null) {
          resolvedExtra = Number(backendPlan.extraAmount);
        }
      }

      const updated = plans.map(p => {
        if (p.id === editingPlan.id) {
          const updatedPlan = {
            ...p,
            planTitle: editPlanTitle.trim(),
            status: editPlanStatus as any,
            totalInvestment: editPlanTotalInvestment,
            amountReceived: resolvedAmt,
            extraAmount: resolvedExtra,
            remainingPackaging: calculatedRemaining
          };
          if (viewingPlanDetails && String(viewingPlanDetails.id) === String(p.id)) {
            setViewingPlanDetails(updatedPlan);
          }
          return updatedPlan;
        }
        return p;
      });

      setPlans(updated);
      saveStoredPlans(updated);
      triggerToast('Investment plan updated successfully');
      setEditingPlan(null);
    } catch (err: any) {
      console.error('Error updating plan:', err);
      triggerToast('Failed to update plan');
    } finally {
      setIsSubmittingPlanEdit(false);
    }
  };

  // ==========================================
  // PAY TO PARTNER HANDLERS (FROM RECEIVED PAYOUTS)
  // ==========================================
  const openPayToPartnerModal = (plan: InvestmentPlan) => {
    setPayingPartnerPlan(plan);
    setPaySelectedOrderId(null);
    setPayNotesInput('');
    setShowPayHistoryView(false);
    const now = new Date();
    setPayDateInput(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);

    const stats = planPartnerPayoutStats[plan.id];
    const defaultRemaining = stats ? Math.round(stats.remainingToPayPartner * 100) / 100 : 0;
    setPayAmountInput(defaultRemaining > 0 ? String(defaultRemaining) : '');

    // Live refresh payouts & payments so newly received payouts appear immediately
    fetchPayoutsAll('ALL', 'ALL', '')
      .then(data => {
        if (Array.isArray(data)) setPayouts(data);
      })
      .catch(() => {});
    fetchInvestPartnerPayments()
      .then(remote => {
        if (Array.isArray(remote)) {
          const mapped: PartnerPaymentRecord[] = remote.map(pm => ({
            id: String(pm.id),
            planId: String(pm.planId),
            partnerId: String(pm.partnerId),
            partnerName: pm.partnerName || '',
            orderId: pm.orderId !== undefined && pm.orderId !== null ? Number(pm.orderId) : undefined,
            orderNumber: pm.orderNumber || undefined,
            payoutId: pm.payoutId !== undefined && pm.payoutId !== null ? Number(pm.payoutId) : undefined,
            orderInvestmentAmount: pm.orderInvestmentAmount !== undefined && pm.orderInvestmentAmount !== null ? Number(pm.orderInvestmentAmount) : undefined,
            amountPaid: Number(pm.amountPaid) || 0,
            notes: pm.notes || undefined,
            paidAt: pm.paidAt || pm.createdAt || new Date().toISOString()
          }));
          setPartnerPayments(mapped);
          saveStoredPartnerPayments(mapped);
        }
      })
      .catch(() => {});
  };

  const handleSubmitPartnerPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingPartnerPlan) return;

    const amountNum = parseFloat(payAmountInput);
    if (isNaN(amountNum) || amountNum <= 0) {
      triggerToast('Please enter a valid payment amount greater than ₹0');
      return;
    }

    const planStats = planPartnerPayoutStats[payingPartnerPlan.id];
    if (!planStats || planStats.receivedOrders.length === 0 || planStats.receivedOrderPayout <= 0) {
      triggerToast('No payout-received orders available to pay for this plan yet');
      return;
    }

    const selectedOrder = paySelectedOrderId
      ? planStats.receivedOrders.find(o => Number(o.orderId) === Number(paySelectedOrderId))
      : null;

    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const nowIso = payDateInput && payDateInput !== todayLocal
      ? `${payDateInput}T12:00:00`
      : now.toISOString();
    const numericPlanId = Number(payingPartnerPlan.id);
    const numericPartnerId = Number(payingPartnerPlan.partnerId);

    setIsSubmittingPartnerPayment(true);
    try {
      let savedRecord: PartnerPaymentRecord = {
        id: `pay-${Date.now()}`,
        planId: String(payingPartnerPlan.id),
        partnerId: String(payingPartnerPlan.partnerId),
        partnerName: payingPartnerPlan.partnerName,
        orderId: selectedOrder ? Number(selectedOrder.orderId) : undefined,
        orderNumber: selectedOrder ? selectedOrder.orderNumber : undefined,
        payoutId: selectedOrder ? selectedOrder.payoutRecord?.id : undefined,
        orderInvestmentAmount: selectedOrder
          ? Math.round((Number(selectedOrder.matchedKitchenRevenue) || 0) * 100) / 100
          : planStats.receivedOrderPayout,
        amountPaid: Math.round(amountNum * 100) / 100,
        notes: payNotesInput.trim() || undefined,
        paidAt: nowIso
      };

      if (!isNaN(numericPlanId) && numericPlanId > 0 && !isNaN(numericPartnerId) && numericPartnerId > 0) {
        try {
          const remote = await createInvestPartnerPayment({
            planId: numericPlanId,
            partnerId: numericPartnerId,
            partnerName: payingPartnerPlan.partnerName,
            orderId: savedRecord.orderId,
            orderNumber: savedRecord.orderNumber,
            payoutId: savedRecord.payoutId,
            orderInvestmentAmount: savedRecord.orderInvestmentAmount,
            amountPaid: savedRecord.amountPaid,
            notes: savedRecord.notes,
            paidAt: nowIso
          });
          if (remote && remote.id !== undefined) {
            savedRecord = {
              id: String(remote.id),
              planId: String(remote.planId ?? payingPartnerPlan.id),
              partnerId: String(remote.partnerId ?? payingPartnerPlan.partnerId),
              partnerName: remote.partnerName || payingPartnerPlan.partnerName,
              orderId: remote.orderId !== undefined && remote.orderId !== null ? Number(remote.orderId) : savedRecord.orderId,
              orderNumber: remote.orderNumber || savedRecord.orderNumber,
              payoutId: remote.payoutId !== undefined && remote.payoutId !== null ? Number(remote.payoutId) : savedRecord.payoutId,
              orderInvestmentAmount: remote.orderInvestmentAmount !== undefined && remote.orderInvestmentAmount !== null
                ? Number(remote.orderInvestmentAmount)
                : savedRecord.orderInvestmentAmount,
              amountPaid: Number(remote.amountPaid) || savedRecord.amountPaid,
              notes: remote.notes || savedRecord.notes,
              paidAt: remote.paidAt || remote.createdAt || nowIso
            };
          }
        } catch (apiErr) {
          console.warn('Backend partner payment save fallback to localStorage:', apiErr);
        }
      }

      const nextPayments = [savedRecord, ...partnerPayments];
      setPartnerPayments(nextPayments);
      saveStoredPartnerPayments(nextPayments);

      const newRemaining = Math.max(
        0,
        Math.round((planStats.receivedOrderPayout - (planStats.totalPaidToPartner + savedRecord.amountPaid)) * 100) / 100
      );
      setPaySelectedOrderId(null);
      setPayNotesInput('');
      setPayAmountInput(newRemaining > 0 ? String(newRemaining) : '');
      triggerToast(`Paid ₹${savedRecord.amountPaid.toLocaleString('en-IN')} to ${payingPartnerPlan.partnerName}`);
    } catch (err: any) {
      console.error('Error recording partner payment:', err);
      triggerToast(err?.message || 'Failed to record partner payment');
    } finally {
      setIsSubmittingPartnerPayment(false);
    }
  };

  const handleDeletePartnerPayment = async (payment: PartnerPaymentRecord) => {
    if (!window.confirm(`Remove partner payment of ₹${payment.amountPaid.toLocaleString('en-IN')}?`)) return;
    try {
      const numericId = Number(payment.id);
      if (!isNaN(numericId) && numericId > 0) {
        await deleteInvestPartnerPayment(numericId).catch(e => console.warn('Backend delete payment warn:', e));
      }
    } catch (err) {
      console.warn('Delete partner payment warn:', err);
    }
    const nextPayments = partnerPayments.filter(pm => String(pm.id) !== String(payment.id));
    setPartnerPayments(nextPayments);
    saveStoredPartnerPayments(nextPayments);
    triggerToast('Partner payment removed');
  };

  const openInvestModalForPartner = (partner?: Partner) => {
    const target = partner || partners[0];
    if (target) {
      setSelectedPartnerForInvest(target);
      setInvestPartnerId(target.id);
    } else {
      setSelectedPartnerForInvest(null);
      setInvestPartnerId('');
    }
    setInvestStep(1);
    setInvestMode('inventory_packaging');
    setInvestSelectedCategoryIds([]);
    setInvestSelectedFoodItemIds([]);
    setInvestSelectedVariantKeys([]);
    setExpandedVariantItemIds([]);
    setInvestSearchTerm('');
    setInvestTargetPlates(20);
    setPlanTotalAmountInput(0);
    setPlanAmountReceivedInput(0);
    setInvSelectTab('existing');
    setInvOptionSearch('');
    setSelectedInvestInventories([]);
    setPkgSelectTab('existing');
    setPkgOptionSearch('');
    setSelectedInvestPackagings([]);
    setRecordExistingStockInDbOnFinish(false);
    setIsInvestModalOpen(true);
  };

  // Helpers for Inventory & Packaging Selection Mode
  const toggleSelectInvestInventory = (opt: any) => {
    const itemId = Number(opt.id);
    setSelectedInvestInventories(prev => {
      if (prev.some(x => Number(x.inventoryItemId) === itemId)) {
        return prev.filter(x => Number(x.inventoryItemId) !== itemId);
      }
      const defaultUnit = opt.unit || 'Kg';
      const defaultRate = Number(opt.costPerUnit) || 40;
      const defaultVol = 1;
      const defaultAmt = Math.round(calculateVolumeCost(defaultVol, defaultUnit, defaultRate, defaultUnit) * 100) / 100;
      return [
        ...prev,
        {
          inventoryItemId: itemId,
          itemName: opt.name || `Item #${itemId}`,
          categoryName: opt.categoryName,
          categoryId: opt.categoryId ? Number(opt.categoryId) : undefined,
          volume: defaultVol,
          unit: defaultUnit,
          costPerUnit: defaultRate,
          stdUnit: defaultUnit,
          investedAmount: defaultAmt,
          source: 'existing'
        }
      ];
    });
  };

  const updateInvestInventoryField = (
    itemId: number,
    patch: Partial<{ volume: number; unit: string; investedAmount: number }>,
    recalcAmount = false
  ) => {
    setSelectedInvestInventories(prev =>
      prev.map(item => {
        if (Number(item.inventoryItemId) !== Number(itemId)) return item;
        const nextVol = patch.volume !== undefined ? patch.volume : item.volume;
        const nextUnit = patch.unit !== undefined ? patch.unit : item.unit;
        let nextAmount = patch.investedAmount !== undefined ? patch.investedAmount : item.investedAmount;
        if (recalcAmount) {
          nextAmount = Math.round(calculateVolumeCost(nextVol, nextUnit, item.costPerUnit, item.stdUnit) * 100) / 100;
        }
        return { ...item, ...patch, volume: nextVol, unit: nextUnit, investedAmount: nextAmount };
      })
    );
  };

  const toggleSelectInvestPackaging = (opt: any) => {
    const pkgId = Number(opt.id);
    setSelectedInvestPackagings(prev => {
      if (prev.some(x => Number(x.packagingItemId) === pkgId)) {
        return prev.filter(x => Number(x.packagingItemId) !== pkgId);
      }
      const rate = Number(opt.pricePerPiece) || 5;
      const defaultQty = 50;
      const defaultAmt = Math.round(defaultQty * rate * 100) / 100;
      return [
        ...prev,
        {
          packagingItemId: pkgId,
          name: opt.name || `Pkg #${pkgId}`,
          quantity: defaultQty,
          unitType: opt.unitType || 'Piece',
          pricePerPiece: rate,
          investedAmount: defaultAmt,
          source: 'existing'
        }
      ];
    });
  };

  const updateInvestPackagingField = (
    pkgId: number,
    patch: Partial<{ quantity: number; unitType: string; investedAmount: number }>,
    recalcAmount = false
  ) => {
    setSelectedInvestPackagings(prev =>
      prev.map(pkg => {
        if (Number(pkg.packagingItemId) !== Number(pkgId)) return pkg;
        const nextQty = patch.quantity !== undefined ? patch.quantity : pkg.quantity;
        let nextAmount = patch.investedAmount !== undefined ? patch.investedAmount : pkg.investedAmount;
        if (recalcAmount) {
          nextAmount = Math.round(nextQty * (pkg.pricePerPiece || 0) * 100) / 100;
        }
        return { ...pkg, ...patch, quantity: nextQty, investedAmount: nextAmount };
      })
    );
  };

  const handleFinalizeInventoryPackagingPlan = async () => {
    if (!investPartnerId) {
      triggerToast('Please select a partner');
      return;
    }
    if (selectedInvestInventories.length === 0 && selectedInvestPackagings.length === 0) {
      triggerToast('Please select or add at least one inventory or packaging item');
      return;
    }
    if (investSelectedFoodItemIds.length === 0) {
      triggerToast('Please select at least one food item, variant, or category');
      return;
    }

    const partner = partners.find(p => p.id === investPartnerId);
    if (!partner) {
      triggerToast('Selected partner not found');
      return;
    }

    setIsSubmittingInvestment(true);
    try {
      const planId = `plan-${Date.now()}`;
      const invSum = selectedInvestInventories.reduce((acc, i) => acc + (Number(i.investedAmount) || 0), 0);
      const pkgSum = selectedInvestPackagings.reduce((acc, p) => acc + (Number(p.investedAmount) || 0), 0);
      const totalInvestment = Math.round((invSum + pkgSum) * 100) / 100;

      const targetNames = currentAggregation.effectiveTargets.map(t => t.displayName);
      const itemLabel = targetNames.length === 1
        ? targetNames[0]
        : `${targetNames[0] || 'Menu Items'} + ${Math.max(0, targetNames.length - 1)} more`;
      const planTitle = `${itemLabel} (₹${Math.round(totalInvestment)} Stock)`;

      const ingredientsList: AggregatedIngredient[] = selectedInvestInventories.map(inv => ({
        inventoryItemId: inv.inventoryItemId,
        itemName: inv.itemName,
        categoryName: inv.categoryName,
        inventoryCategoryId: inv.categoryId,
        volumePerPlate: 0,
        unit: inv.unit,
        costPerUnit: inv.costPerUnit,
        stdUnit: inv.stdUnit,
        costPerPlate: 0,
        totalRequiredVolume: inv.volume,
        totalEstimatedCost: inv.investedAmount
      }));

      const packagingList: AggregatedPackaging[] = selectedInvestPackagings.map(pkg => ({
        packagingItemId: pkg.packagingItemId,
        name: pkg.name,
        quantityPerPlate: 0,
        unitType: pkg.unitType,
        pricePerPiece: pkg.pricePerPiece,
        costPerPlate: 0,
        totalRequiredQuantity: pkg.quantity,
        totalEstimatedCost: pkg.investedAmount
      }));

      const newOwnershipRecords: StockOwnershipRecord[] = [];
      const nowIso = new Date().toISOString();

      for (const inv of selectedInvestInventories) {
        if (recordExistingStockInDbOnFinish && inv.source === 'existing') {
          const catId = inv.categoryId || rawDbCategories.find((c: any) => c.items?.some((it: any) => Number(it.id) === Number(inv.inventoryItemId)))?.id;
          if (catId) {
            await addIncomingInventory({
              is_customDate: 'False',
              timestamp: '',
              Inventory_category_id: catId,
              Inventory_Item_id: inv.inventoryItemId,
              unit_size: inv.volume,
              unit_type: (inv.unit || 'KG').toUpperCase(),
              amount: inv.investedAmount,
              has_expiry: false,
              expiry_date: null,
              supplierName: `Partner - ${partner.name}`
            }, null).catch(e => console.warn('Inv sync warn:', e));
          }
        }
        newOwnershipRecords.push({
          id: `own-inv-${Date.now()}-${inv.inventoryItemId}`,
          partnerId: partner.id,
          partnerName: partner.name,
          planId,
          itemType: 'inventory',
          itemId: inv.inventoryItemId,
          itemName: inv.itemName,
          quantity: inv.volume,
          unit: inv.unit,
          amount: inv.investedAmount,
          timestamp: nowIso
        });
      }

      for (const pkg of selectedInvestPackagings) {
        if (recordExistingStockInDbOnFinish && pkg.source === 'existing') {
          await addPackaging({
            name: pkg.name,
            unitSize: pkg.quantity,
            unitType: pkg.unitType || 'Piece',
            totalPrice: pkg.investedAmount,
            pricePerPiece: pkg.quantity > 0 ? pkg.investedAmount / pkg.quantity : pkg.pricePerPiece,
            isCustomDate: 'false',
            timestamp: undefined,
            supplierName: `Partner - ${partner.name}`
          }, null).catch(e => console.warn('Pkg sync warn:', e));
        }
        newOwnershipRecords.push({
          id: `own-pkg-${Date.now()}-${pkg.packagingItemId}`,
          partnerId: partner.id,
          partnerName: partner.name,
          planId,
          itemType: 'packaging',
          itemId: pkg.packagingItemId,
          itemName: pkg.name,
          quantity: pkg.quantity,
          unit: pkg.unitType,
          amount: pkg.investedAmount,
          timestamp: nowIso
        });
      }

      const finalTotalInvestment = planTotalAmountInput > 0 ? planTotalAmountInput : totalInvestment;
      const finalAmountReceived = planAmountReceivedInput > 0 ? planAmountReceivedInput : finalTotalInvestment;
      const extraAmount = Math.max(0, finalAmountReceived - finalTotalInvestment);

      // Try backend persistence
      let resolvedPlanId = planId;
      try {
        const planPayload = {
          partnerId: partner.id,
          partnerName: partner.name,
          planTitle,
          investmentMode: 'inventory_packaging',
          selectedCategoryIds: investSelectedCategoryIds,
          selectedFoodItemIds: investSelectedFoodItemIds,
          selectedVariantKeys: investSelectedVariantKeys,
          selectedVariantNames: currentAggregation.effectiveTargets.map(t => t.variantName).filter(Boolean) as string[],
          selectedItemNames: targetNames,
          targetPlates: currentAggregation.effectiveTargets.length || 1,
          totalInvestment: finalTotalInvestment,
          amountReceived: finalAmountReceived,
          extraAmount: extraAmount,
          projectedRevenue: finalTotalInvestment,
          targetProfit: finalTotalInvestment,
          roiPercentage: 100,
          estimatedDays: currentAggregation.estimatedDays || 1,
          dailySalesVelocity: currentAggregation.velocityPerDay || 1,
          ingredients: ingredientsList,
          packagings: packagingList,
          stockFunded: true,
          stockFundedAt: nowIso,
          inventoryAlreadyInDb: !recordExistingStockInDbOnFinish,
          packagingAlreadyInDb: !recordExistingStockInDbOnFinish,
          status: 'ACTIVE',
          ownershipRecords: newOwnershipRecords.map(o => ({
            partnerId: o.partnerId,
            partnerName: o.partnerName,
            itemType: o.itemType,
            itemId: o.itemId,
            itemName: o.itemName,
            quantity: o.quantity,
            unit: o.unit,
            amount: o.amount,
            timestamp: o.timestamp
          }))
        };

        const backendPlan = await createInvestmentPlan(planPayload as any);
        if (backendPlan && backendPlan.id) {
          resolvedPlanId = String(backendPlan.id);
        }
      } catch (backendErr) {
        console.warn('Backend packaging plan creation error, saved locally:', backendErr);
      }

      const newPlan: InvestmentPlan = {
        id: resolvedPlanId,
        partnerId: partner.id,
        partnerName: partner.name,
        partnerPhoto: partner.photo,
        planTitle,
        investmentMode: 'inventory_packaging',
        selectedCategoryIds: investSelectedCategoryIds,
        selectedFoodItemIds: investSelectedFoodItemIds,
        selectedVariantKeys: investSelectedVariantKeys,
        selectedVariantNames: currentAggregation.effectiveTargets.map(t => t.variantName).filter(Boolean) as string[],
        selectedItemNames: targetNames,
        targetPlates: currentAggregation.effectiveTargets.length || 1,
        totalInvestment: finalTotalInvestment,
        amountReceived: finalAmountReceived,
        extraAmount: extraAmount,
        projectedRevenue: finalTotalInvestment,
        targetProfit: finalTotalInvestment,
        roiPercentage: 100,
        estimatedDays: currentAggregation.estimatedDays || 1,
        dailySalesVelocity: currentAggregation.velocityPerDay || 1,
        ingredients: ingredientsList,
        packagings: packagingList,
        stockFunded: true,
        stockFundedAt: nowIso,
        inventoryAlreadyInDb: !recordExistingStockInDbOnFinish,
        packagingAlreadyInDb: !recordExistingStockInDbOnFinish,
        status: 'ACTIVE',
        createdAt: nowIso
      };

      const updatedPlans = [newPlan, ...plans];
      setPlans(updatedPlans);
      saveStoredPlans(updatedPlans);

      if (newOwnershipRecords.length > 0) {
        const updatedOwnership = [...newOwnershipRecords, ...ownershipRecords];
        setOwnershipRecords(updatedOwnership);
        saveStoredOwnership(updatedOwnership);
      }

      await loadCoreData();
      triggerToast(`Investment plan "${planTitle}" saved for ${partner.name}!`);
      setIsInvestModalOpen(false);
    } catch (err: any) {
      console.error('Failed to finalize inventory & packaging plan:', err);
      triggerToast(err?.message || 'Failed to save investment plan');
    } finally {
      setIsSubmittingInvestment(false);
    }
  };

  // Filtered views
  const filteredPartners = partners.filter(p =>
    p.name.toLowerCase().includes(partnerSearchQuery.toLowerCase()) ||
    (p.phone && p.phone.includes(partnerSearchQuery))
  );

  const filteredPlans = plans.filter(p =>
    p.planTitle.toLowerCase().includes(planSearchQuery.toLowerCase()) ||
    p.partnerName.toLowerCase().includes(planSearchQuery.toLowerCase())
  );

  // Circular SVG Progress Component
  const renderProgressCircle = (percent: number, size = 70, strokeWidth = 6) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (percent / 100) * circumference;

    return (
      <div className="relative inline-flex items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
        <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-zinc-800"
            fill="transparent"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className={`transition-all duration-700 ease-out ${
              percent >= 100
                ? 'text-emerald-400'
                : percent > 50
                ? 'text-yellow-400'
                : 'text-amber-500'
            }`}
            fill="transparent"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs font-bold font-mono text-white leading-none">
            {percent}%
          </span>
          <span className="text-[9px] text-zinc-500 font-medium leading-none mt-0.5">
            Profit
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="p-3 sm:p-4 md:p-6 space-y-4 sm:space-y-6 max-w-[1600px] mx-auto animate-fade-in overflow-x-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-3 left-3 right-3 sm:left-auto sm:top-5 sm:right-5 sm:max-w-sm z-50 bg-zinc-900 border border-yellow-400/40 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 animate-fade-in-down">
          <CheckCircle2 className="w-5 h-5 text-yellow-400 flex-shrink-0" />
          <span className="text-xs sm:text-sm font-medium break-words">{toastMessage}</span>
        </div>
      )}

      {isLoadingData ? (
        /* ==========================================
            SKELETON LOADING STATE (UNTIL REAL DATA LOADS)
        ========================================== */
        <div className="space-y-4 sm:space-y-6 animate-pulse" aria-label="Loading investment data">
          {/* 5-Card KPI Strip Skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {[0, 1, 2, 3, 4].map(idx => (
              <div
                key={idx}
                className={`p-3 sm:p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-3 ${
                  idx === 4 ? 'col-span-2 md:col-span-1' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3 w-24 bg-zinc-800 rounded-md" />
                  <div className="w-7 h-7 bg-zinc-900 border border-zinc-800 rounded-lg" />
                </div>
                <div className="h-7 w-28 bg-zinc-800 rounded-lg" />
                <div className="h-3 w-20 bg-zinc-900 rounded-md" />
              </div>
            ))}
          </div>

          {/* Navigation Tabs Skeleton */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 border-b border-zinc-900 pb-3">
            <div className="h-9 sm:w-36 bg-zinc-900 border border-zinc-800 rounded-xl" />
            <div className="h-9 sm:w-44 bg-zinc-950 border border-zinc-900 rounded-xl" />
          </div>

          {/* Search & Action Bar Skeleton */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="h-9 w-full sm:w-72 bg-zinc-950 border border-zinc-800 rounded-xl" />
            <div className="h-9 w-full sm:w-40 bg-zinc-900 border border-zinc-800 rounded-xl" />
          </div>

          {/* Cards Grid Skeleton */}
          {activeTab === 'partners' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map(idx => (
                <div
                  key={idx}
                  className="p-3.5 sm:p-5 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-900">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-zinc-900 border border-zinc-800" />
                      <div className="space-y-2">
                        <div className="h-4 w-32 bg-zinc-800 rounded-md" />
                        <div className="h-3 w-24 bg-zinc-900 rounded-md" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800" />
                      <div className="w-7 h-7 rounded-lg bg-zinc-900" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-3 flex-1">
                      <div className="space-y-1.5">
                        <div className="h-3 w-24 bg-zinc-900 rounded" />
                        <div className="h-5 w-28 bg-zinc-800 rounded" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <div className="h-2.5 w-14 bg-zinc-900 rounded" />
                          <div className="h-4 w-20 bg-zinc-800 rounded" />
                        </div>
                        <div className="space-y-1">
                          <div className="h-2.5 w-14 bg-zinc-900 rounded" />
                          <div className="h-4 w-20 bg-zinc-800 rounded" />
                        </div>
                      </div>
                    </div>
                    <div className="w-16 h-16 rounded-full border-4 border-zinc-800 bg-black flex-shrink-0" />
                  </div>
                  <div className="space-y-2 pt-3 border-t border-zinc-900">
                    <div className="h-12 w-full bg-black border border-zinc-900 rounded-xl" />
                    <div className="h-12 w-full bg-black border border-zinc-900 rounded-xl" />
                  </div>
                  <div className="h-9 w-full bg-zinc-900 border border-zinc-800 rounded-xl" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map(idx => (
                <div
                  key={idx}
                  className="p-3.5 sm:p-5 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-900">
                    <div className="space-y-2.5 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="h-5 w-28 bg-zinc-900 border border-zinc-800 rounded-lg" />
                        <div className="h-5 w-20 bg-zinc-800 rounded-lg" />
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-zinc-900 border border-zinc-800" />
                        <div className="h-4 w-40 bg-zinc-800 rounded-md" />
                      </div>
                    </div>
                    <div className="w-13 h-13 rounded-full border-4 border-zinc-800 bg-black flex-shrink-0" />
                  </div>
                  <div className="p-3 rounded-xl bg-black border border-zinc-900 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-4 w-32 bg-zinc-800 rounded" />
                      <div className="h-7 w-28 bg-zinc-800 rounded-lg" />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="h-12 bg-zinc-950 border border-zinc-900 rounded-lg" />
                      <div className="h-12 bg-zinc-950 border border-zinc-900 rounded-lg" />
                      <div className="h-12 bg-zinc-950 border border-zinc-900 rounded-lg" />
                    </div>
                  </div>
                  <div className="space-y-2 pt-2 border-t border-zinc-900">
                    <div className="flex justify-between">
                      <div className="h-3 w-10 bg-zinc-900 rounded" />
                      <div className="h-3 w-36 bg-zinc-800 rounded" />
                      <div className="h-3 w-14 bg-zinc-900 rounded" />
                    </div>
                    <div className="h-2.5 w-full bg-zinc-900 rounded-full" />
                  </div>
                  <div className="pt-3 border-t border-zinc-900 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900" />
                      <div className="w-8 h-8 rounded-xl bg-zinc-900" />
                      <div className="w-8 h-8 rounded-xl bg-zinc-900" />
                      <div className="w-8 h-8 rounded-xl bg-zinc-900" />
                    </div>
                    <div className="h-3 w-36 bg-zinc-900 rounded" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
      <>
      {/* ==========================================
          METRICS SUMMARY STRIP (5 CARDS)
      ========================================== */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
        {/* Card 1: Total Partners with Partner Dropdown */}
        <div className="p-3 sm:p-4 bg-zinc-950 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] sm:text-xs font-semibold text-zinc-400 uppercase tracking-wider truncate">Total Partners</span>
              <div className="p-1.5 rounded-lg bg-zinc-900 text-yellow-400 border border-zinc-800 flex-shrink-0">
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="mt-1.5 sm:mt-2">
              <span className="text-xl sm:text-2xl font-bold text-white font-mono">{partners.length}</span>
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3">
            <select
              value={selectedPartnerFilter}
              onChange={e => setSelectedPartnerFilter(e.target.value)}
              className="w-full bg-black border border-zinc-800 text-[11px] sm:text-xs text-yellow-400 font-bold rounded-xl px-2 sm:px-2.5 py-1.5 focus:outline-none focus:border-yellow-400 cursor-pointer"
            >
              <option value="all" className="bg-zinc-950 text-white">All Partners</option>
              {partners.map(p => (
                <option key={p.id} value={p.id} className="bg-zinc-950 text-white">
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Card 2: Capital Invested */}
        <div className="p-3 sm:p-4 bg-zinc-950 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-400 uppercase tracking-wider truncate">Capital Invested</span>
            <div className="p-1.5 rounded-lg bg-zinc-900 text-yellow-400 border border-zinc-800 flex-shrink-0">
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-lg sm:text-2xl font-bold text-yellow-400 font-mono break-all">
              ₹{statsTotalCapitalInvested.toLocaleString('en-IN')}
            </span>
            <div className="text-[11px] sm:text-xs text-zinc-400 mt-1 font-mono">{filteredPlansForStats.length} Plans</div>
          </div>
        </div>

        {/* Card 3: Target Profit */}
        <div className="p-3 sm:p-4 bg-zinc-950 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-400 uppercase tracking-wider truncate">Target Profit</span>
            <div className="p-1.5 rounded-lg bg-zinc-900 text-yellow-400 border border-zinc-800 flex-shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-lg sm:text-2xl font-bold text-white font-mono break-all">
              ₹{statsTargetProfit.toLocaleString('en-IN')}
            </span>
            <div className="text-[11px] sm:text-xs text-zinc-400 mt-1 font-mono">Target Return</div>
          </div>
        </div>

        {/* Card 4: Realized Profit */}
        <div className="p-3 sm:p-4 bg-zinc-950 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-400 uppercase tracking-wider truncate">Realized Profit</span>
            <div className="p-1.5 rounded-lg bg-zinc-900 text-yellow-400 border border-zinc-800 flex-shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-lg sm:text-2xl font-bold text-white font-mono break-all">
              ₹{Math.round(statsRealizedProfit).toLocaleString('en-IN')}
            </span>
            <div className="text-[11px] sm:text-xs text-zinc-400 mt-1 font-mono">From live orders</div>
          </div>
        </div>

        {/* Card 5: Total Payout with Platform Dropdown */}
        <div className="col-span-2 md:col-span-1 p-3 sm:p-4 bg-zinc-950 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-400 uppercase tracking-wider">Total Payout</span>
            <select
              value={selectedPlatformFilter}
              onChange={e => setSelectedPlatformFilter(e.target.value)}
              className="bg-black border border-zinc-800 text-[11px] text-yellow-400 font-bold rounded-lg px-2 py-1 focus:outline-none focus:border-yellow-400 cursor-pointer max-w-[140px] truncate"
              title="Filter payout by platform"
            >
              <option value="all" className="bg-zinc-950 text-white">All Platforms</option>
              {distinctPlatforms.map(plat => (
                <option key={plat} value={plat} className="bg-zinc-950 text-white">
                  {plat}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-xl sm:text-2xl font-bold text-yellow-400 font-mono">
              ₹{Math.round(statsTotalPayout).toLocaleString('en-IN')}
            </span>
            <div className="text-[11px] sm:text-xs text-zinc-400 mt-1 font-mono">
              {selectedPlatformFilter !== 'all' ? `${selectedPlatformFilter} Payout` : 'Kitchen Live Payout'}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs (Only Partners Card and Active Investment Plans) */}
      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 border-b border-zinc-900 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('partners')}
          className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'partners'
              ? 'bg-zinc-900 text-yellow-400 border border-zinc-800 shadow-sm'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
          }`}
        >
          <Users className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Partners</span>
          <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-zinc-800 text-zinc-300 font-mono flex-shrink-0">
            {partners.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('plans')}
          className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'plans'
              ? 'bg-zinc-900 text-yellow-400 border border-zinc-800 shadow-sm'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
          }`}
        >
          <Layers className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Investment Plans</span>
          <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-zinc-800 text-zinc-300 font-mono flex-shrink-0">
            {plans.length}
          </span>
        </button>
      </div>

      {/* ==========================================
          TAB 1: PARTNERS CARD
      ========================================== */}
      {activeTab === 'partners' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search partner by name..."
                value={partnerSearchQuery}
                onChange={e => setPartnerSearchQuery(e.target.value)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
              />
            </div>
            <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
              <span className="text-[11px] sm:text-xs text-zinc-400 font-mono">
                Showing {filteredPartners.length} of {partners.length} partners
              </span>
              <button
                type="button"
                onClick={() => setIsAddPartnerModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 sm:py-1.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-xs transition cursor-pointer shadow-sm flex-shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Partner</span>
              </button>
            </div>
          </div>

          {filteredPartners.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-zinc-800/80 rounded-2xl bg-zinc-950/40">
              <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mx-auto mb-3">
                <Users className="w-7 h-7" />
              </div>
              <h3 className="text-sm font-bold text-white">No Partners Found</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1 mb-4">
                Add partners who fund raw ingredients or packaging containers to calculate their investment returns.
              </p>
              <button
                type="button"
                onClick={() => setIsAddPartnerModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-xs transition cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add First Partner</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPartners.map(partner => {
                const stat = partnerOverallStats[partner.id] || {
                  totalInvested: 0,
                  targetProfit: 0,
                  realizedProfit: 0,
                  percentReached: 0,
                  activePlansCount: 0,
                  totalExtraReceived: 0,
                  totalAmountReceived: 0
                };
                const partnerPlans = plans.filter(p => p.partnerId === partner.id);

                return (
                  <div
                    key={partner.id}
                    className="p-3.5 sm:p-5 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-2xl space-y-3.5 sm:space-y-4 transition flex flex-col justify-between shadow-lg"
                  >
                    <div>
                      {/* Partner Card Header */}
                      <div className="flex items-start justify-between gap-2.5 sm:gap-3 pb-3 border-b border-zinc-900">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          {partner.photo ? (
                            <img
                              src={partner.photo}
                              alt={partner.name}
                              className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-zinc-800 flex-shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-black border border-zinc-800 flex items-center justify-center text-yellow-400 font-bold text-base flex-shrink-0">
                              {partner.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-white flex flex-wrap items-center gap-1.5">
                              <span className="truncate">{partner.name}</span>
                              <span className="text-[11px] sm:text-xs px-1.5 py-0.5 rounded bg-black text-yellow-400 border border-zinc-800 font-mono flex-shrink-0">
                                {partnerPlans.length} Plans
                              </span>
                            </h3>
                            <p className="text-[11px] sm:text-xs text-zinc-400 font-mono mt-0.5">
                              Joined: {new Date(partner.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPartnerHistoryFilter('ALL');
                              setViewingPartnerHistory(partner);
                            }}
                            title="View Partner Transaction History"
                            className="p-2 rounded-xl bg-black hover:bg-zinc-900 border border-zinc-800 hover:border-yellow-400 text-yellow-400 transition cursor-pointer"
                          >
                            <History className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeletePartner(partner.id, partner.name)}
                            title="Delete Partner"
                            className="p-1.5 text-zinc-500 hover:text-white rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Financials & Circular Progress Loader */}
                      <div className="pt-3 flex items-center justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-xs text-zinc-400 uppercase tracking-wider block font-medium">Capital Invested</span>
                              <span className="text-sm font-bold text-white font-mono">
                                ₹{stat.totalInvested.toLocaleString('en-IN')}
                              </span>
                            </div>
                            {stat.totalExtraReceived > 0 && (
                              <div className="text-right">
                                <span className="text-xs text-zinc-400 uppercase tracking-wider block font-medium">Extra Received</span>
                                <span className="text-xs font-bold text-yellow-400 font-mono px-2 py-0.5 rounded-lg bg-black border border-yellow-400/40 inline-block">
                                  +₹{stat.totalExtraReceived.toLocaleString('en-IN')}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-xs text-zinc-400 uppercase tracking-wider block font-medium">Target</span>
                              <span className="font-bold text-yellow-400 font-mono">
                                ₹{stat.targetProfit.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div>
                              <span className="text-xs text-zinc-400 uppercase tracking-wider block font-medium">Realized</span>
                              <span className="font-bold text-white font-mono">
                                ₹{stat.realizedProfit.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-center">
                          {renderProgressCircle(stat.percentReached, 68, 6)}
                        </div>
                      </div>

                      {/* N Investment Plan Loaders in the Partner Card */}
                      {partnerPlans.length > 0 && (
                        <div className="mt-3.5 pt-3 border-t border-zinc-900 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-zinc-400 uppercase tracking-wider font-bold block">
                              Investment Plans ({partnerPlans.length})
                            </span>
                            <span className="text-xs text-zinc-500 font-mono">Click to view details</span>
                          </div>

                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                            {partnerPlans.map(p => {
                              const pOrderStat = planOrderStats[p.id] || {
                                totalKitchenRevenue: 0,
                                isInProfit: false,
                                loaderPercent: 0,
                                profitAmount: 0
                              };
                              const pCreatedDate = p.createdAt
                                ? new Date(p.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                : 'N/A';
                              const pExtra = (p.extraAmount !== undefined && p.extraAmount > 0)
                                ? p.extraAmount
                                : Math.max(0, (p.amountReceived ?? 0) - p.totalInvestment);

                              return (
                                <div
                                  key={p.id}
                                  onClick={() => setViewingPlanDetails(p)}
                                  className="p-2.5 rounded-xl bg-black hover:bg-zinc-900 border border-zinc-800 hover:border-yellow-400/50 transition cursor-pointer space-y-1.5 group shadow-sm"
                                  title="Click to view investment plan details"
                                >
                                  {/* Top Row: Date on top-left of loader, Title, and Recovery on top-right */}
                                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
                                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                      <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-yellow-400 flex-shrink-0" />
                                      <span className="text-[11px] sm:text-xs text-yellow-400 font-mono font-bold flex-shrink-0">
                                        {pCreatedDate}
                                      </span>
                                      <span className="text-zinc-600">•</span>
                                      <span className="font-bold text-white truncate group-hover:text-yellow-400 transition" title={p.planTitle}>
                                        {getPlanFoodOnlyName(p)}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 flex-shrink-0 font-mono font-bold text-[11px] sm:text-xs">
                                      {pExtra > 0 && (
                                        <span className="text-[10px] text-yellow-400 bg-black border border-yellow-400/40 px-1.5 py-0.5 rounded font-mono font-bold">
                                          +₹{pExtra.toLocaleString('en-IN')} Extra
                                        </span>
                                      )}
                                      <span className={pOrderStat.isInProfit ? 'text-yellow-400' : 'text-white'}>
                                        ₹{Math.round(pOrderStat.totalKitchenRevenue).toLocaleString('en-IN')}
                                      </span>
                                      <span className="text-zinc-500">/</span>
                                      <span className="text-zinc-400">
                                        ₹{p.totalInvestment.toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Investment Plan Loader Bar */}
                                  <div className="w-full h-2 bg-zinc-900 border border-zinc-800 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-yellow-400 rounded-full transition-all duration-500"
                                      style={{
                                        width: `${pOrderStat.isInProfit ? 100 : Math.max(3, pOrderStat.loaderPercent)}%`
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Bottom CTA for Partner */}
                    <div className="pt-3 border-t border-zinc-900">
                      <button
                        type="button"
                        onClick={() => openInvestModalForPartner(partner)}
                        className="w-full flex items-center justify-center gap-2 py-2 bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-400 border border-yellow-400/30 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Create Investment for {partner.name}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==========================================
          TAB 2: ACTIVE INVESTMENT PLANS
      ========================================== */}
      {activeTab === 'plans' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search plan or partner..."
                value={planSearchQuery}
                onChange={e => setPlanSearchQuery(e.target.value)}
                className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
              />
            </div>
            <button
              type="button"
              onClick={() => openInvestModalForPartner()}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-xs transition cursor-pointer shadow-sm"
            >
              <Coins className="w-4 h-4 text-black" />
              <span>New Investment Plan</span>
            </button>
          </div>

          {filteredPlans.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-zinc-800/80 rounded-2xl bg-zinc-950/40">
              <Layers className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-white">No Investment Plans Yet</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1 mb-4">
                Launch an investment plan by selecting dishes and target plates to compute the required capital and ROI.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPlans.map(plan => {
                const stat = planProfitStats[plan.id] || { platesSold: 0, realizedProfit: 0, percentReached: 0 };
                const orderStat = planOrderStats[plan.id] || {
                  capturedOrders: [],
                  totalKitchenRevenue: 0,
                  totalMatchedGross: 0,
                  totalMatchedCommission: 0,
                  totalMatchedPlates: 0,
                  remainingToRecover: plan.totalInvestment,
                  profitAmount: 0,
                  isInProfit: false,
                  loaderPercent: 0
                };
                const partnerPayout = planPartnerPayoutStats[plan.id] || {
                  receivedOrders: [],
                  pendingOrders: [],
                  receivedOrderPayout: 0,
                  pendingOrderPayout: 0,
                  payments: [],
                  totalPaidToPartner: 0,
                  remainingToPayPartner: 0
                };
                const foodOnlyName = getPlanFoodOnlyName(plan);
                const foodImageUrl = getPlanFoodImageUrl(plan);
                const createdDateLabel = plan.createdAt
                  ? new Date(plan.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                  : 'N/A';
                const isCompleted = plan.status === 'COMPLETED';
                const planExtra = (plan.extraAmount !== undefined && plan.extraAmount > 0)
                  ? plan.extraAmount
                  : Math.max(0, (plan.amountReceived ?? 0) - plan.totalInvestment);

                return (
                  <div
                    key={plan.id}
                    className="p-3.5 sm:p-5 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-2xl space-y-3.5 sm:space-y-4 transition flex flex-col justify-between shadow-lg"
                  >
                    <div>
                      {/* Top Info */}
                      <div className="flex items-start justify-between gap-2.5 sm:gap-3 pb-3 border-b border-zinc-900">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-2">
                            <span className="text-[11px] sm:text-xs px-2 py-0.5 rounded-lg bg-black text-yellow-400 border border-zinc-800 font-bold uppercase tracking-wider inline-block max-w-full truncate">
                              Partner: {plan.partnerName}
                            </span>
                            {planExtra > 0 && (
                              <span className="text-[11px] sm:text-xs px-2 py-0.5 rounded-lg bg-black text-yellow-400 border border-yellow-400/50 font-mono font-bold inline-flex items-center gap-1 shadow-sm">
                                <Coins className="w-3 h-3 text-yellow-400" />
                                <span>Extra: +₹{planExtra.toLocaleString('en-IN')}</span>
                              </span>
                            )}
                            {/* Status Dropdown (Ongoing / Completed) with Confirmation Modal */}
                            {(() => {
                              const currentNormStatus = getNormalizedPlanStatus(plan.status);
                              const statusSelectStyle =
                                currentNormStatus === 'COMPLETED'
                                  ? 'bg-zinc-900 text-emerald-400 border-emerald-500/40 hover:bg-zinc-800'
                                  : 'bg-yellow-400 text-black border-yellow-500 hover:bg-yellow-500';
                              return (
                                <div className="relative inline-flex items-center">
                                  <select
                                    value={currentNormStatus}
                                    onChange={e => {
                                      const nextStatus = e.target.value as 'ONGOING' | 'COMPLETED';
                                      if (nextStatus !== currentNormStatus) {
                                        setPendingStatusChange({ plan, targetStatus: nextStatus });
                                      }
                                    }}
                                    title="Change Plan Status"
                                    className={`appearance-none text-[11px] sm:text-xs pl-2.5 pr-6 py-0.5 rounded-lg font-bold transition cursor-pointer border focus:outline-none ${statusSelectStyle}`}
                                  >
                                    <option value="ONGOING" className="bg-zinc-950 text-white">Ongoing</option>
                                    <option value="COMPLETED" className="bg-zinc-950 text-emerald-400">Completed</option>
                                  </select>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 pointer-events-none absolute right-1.5 ${
                                      currentNormStatus === 'ONGOING' ? 'text-black' : 'text-current'
                                    }`}
                                  />
                                </div>
                              );
                            })()}
                          </div>
                          {/* Food Item Image + Food Name Only (No Variant Name) */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            {foodImageUrl ? (
                              <img
                                src={foodImageUrl}
                                alt={foodOnlyName}
                                onError={e => {
                                  (e.currentTarget as HTMLImageElement).src =
                                    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200';
                                }}
                                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-cover border border-zinc-800 bg-black flex-shrink-0 shadow-sm"
                              />
                            ) : (
                              <img
                                src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200"
                                alt={foodOnlyName}
                                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-cover border border-zinc-800 bg-black flex-shrink-0 shadow-sm"
                              />
                            )}
                            <h3 className="text-sm font-bold text-white leading-snug line-clamp-2 min-w-0" title={foodOnlyName}>
                              {foodOnlyName}
                            </h3>
                          </div>
                        </div>

                        {/* Top Right: Circular Progress Only */}
                        <div className="flex items-center flex-shrink-0">
                          {renderProgressCircle(
                            isCompleted ? 100 : (plan.investmentMode === 'inventory_packaging' ? orderStat.loaderPercent : stat.percentReached),
                            52,
                            5
                          )}
                        </div>
                      </div>

                      {/* Pay to Partner Section (Payout-Received Orders Settlement) */}
                      <div className="mt-2.5 p-2.5 sm:p-3 rounded-xl bg-black border border-zinc-800 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Wallet className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" />
                            <span className="text-[11px] font-bold text-zinc-200 uppercase tracking-wider truncate">
                              Partner Payout
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono font-bold flex-shrink-0 border ${
                                partnerPayout.receivedOrders.length > 0
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                  : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                              }`}
                            >
                              {partnerPayout.receivedOrders.length > 0
                                ? `${partnerPayout.receivedOrders.length} Payout${partnerPayout.receivedOrders.length > 1 ? 's' : ''} Recv`
                                : 'No Payout Recv'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => openPayToPartnerModal(plan)}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-500 text-black font-bold text-xs transition cursor-pointer shadow-sm flex-shrink-0"
                          >
                            <IndianRupee className="w-3.5 h-3.5" />
                            <span>Pay to Partner</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-xs">
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-900 min-w-0">
                            <span className="text-[10px] text-zinc-400 block uppercase tracking-wide truncate">Order Amt</span>
                            <span className="text-[11px] sm:text-xs font-bold font-mono text-white block truncate">
                              ₹{Math.round(partnerPayout.receivedOrderPayout).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-900 min-w-0">
                            <span className="text-[10px] text-zinc-400 block uppercase tracking-wide truncate">Paid</span>
                            <span className={`text-[11px] sm:text-xs font-bold font-mono block truncate ${partnerPayout.totalPaidToPartner > 0 ? 'text-emerald-400' : 'text-zinc-400'}`}>
                              ₹{Math.round(partnerPayout.totalPaidToPartner).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-900 min-w-0">
                            <span className="text-[10px] text-zinc-400 block uppercase tracking-wide truncate">Remaining</span>
                            <span className={`text-[11px] sm:text-xs font-bold font-mono block truncate ${partnerPayout.remainingToPayPartner > 0 ? 'text-yellow-400' : 'text-emerald-400'}`}>
                              ₹{Math.round(partnerPayout.remainingToPayPartner).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>

                        {partnerPayout.pendingOrders.length > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-zinc-500 font-mono pt-0.5">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-zinc-500 flex-shrink-0" />
                              {partnerPayout.pendingOrders.length} order{partnerPayout.pendingOrders.length > 1 ? 's' : ''} awaiting payout
                            </span>
                            <span>₹{Math.round(partnerPayout.pendingOrderPayout).toLocaleString('en-IN')} pending</span>
                          </div>
                        )}
                      </div>

                      {/* Collapsible Dropdown: Inventories & Packaging Stocks (Closed by Default) */}
                      {(() => {
                        const invBreakdown = getPlanInventoryBreakdown(plan);
                        const pkgBreakdown = getPlanPackagingBreakdown(plan);
                        if (invBreakdown.length === 0 && pkgBreakdown.length === 0) return null;

                        const isStocksOpen = Boolean(openStocksPlans[plan.id]);
                        const totalRemainingPkg = pkgBreakdown.reduce((sum: number, p: any) => sum + p.remainingQuantity, 0);

                        return (
                          <div className="mt-2.5 rounded-xl bg-black border border-zinc-800 overflow-hidden">
                            {/* Dropdown Header Toggle (Closed by Default) */}
                            <button
                              type="button"
                              onClick={() => setOpenStocksPlans(prev => ({ ...prev, [plan.id]: !prev[plan.id] }))}
                              className="w-full p-2.5 bg-zinc-950 hover:bg-zinc-900 transition flex items-center justify-between text-xs cursor-pointer group"
                            >
                              <div className="flex items-center gap-2 truncate pr-2">
                                <Package className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" />
                                <span className="font-bold text-white uppercase tracking-wider text-xs truncate">
                                  Invested Stocks & Materials
                                </span>
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-black border border-zinc-800 text-yellow-400 font-mono font-bold flex-shrink-0">
                                  {invBreakdown.length} Inv • {pkgBreakdown.length} Pkg
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-zinc-400 group-hover:text-yellow-400 flex-shrink-0">
                                <span className="text-[11px] font-mono">
                                  {isStocksOpen ? 'Hide' : 'Show'}
                                </span>
                                {isStocksOpen ? (
                                  <ChevronUp className="w-4 h-4 text-yellow-400" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-zinc-400 group-hover:text-yellow-400" />
                                )}
                              </div>
                            </button>

                            {/* Dropdown Body: Inventories & Packaging Lists */}
                            {isStocksOpen && (
                              <div className="p-3 space-y-3.5 border-t border-zinc-900 animate-fade-in">
                                {/* Inventories Section */}
                                {invBreakdown.length > 0 && (
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="font-bold text-zinc-300 flex items-center gap-1.5 uppercase tracking-wider">
                                        <Box className="w-3.5 h-3.5 text-yellow-400" />
                                        <span>Funded Inventories ({invBreakdown.length})</span>
                                      </span>
                                      <span className="text-[11px] text-zinc-400 font-mono">
                                        Volume & Deductions
                                      </span>
                                    </div>
                                    <div className="space-y-1.5">
                                      {invBreakdown.map((inv: any) => (
                                        <div key={inv.id} className="flex items-center justify-between text-xs bg-zinc-950 p-2 rounded-lg border border-zinc-900 font-mono">
                                          <div className="truncate pr-2 font-sans">
                                            <span className="font-semibold text-white truncate block">{inv.name}</span>
                                            <span className="text-[11px] text-zinc-400 font-mono">
                                              Funded: {inv.fundedVolume} {inv.unit} • Used: {inv.consumedVolume} {inv.unit}
                                            </span>
                                          </div>
                                          <div className="text-right flex-shrink-0">
                                            <span className={`font-mono font-bold text-xs ${inv.remainingVolume > 0 ? 'text-yellow-400' : 'text-zinc-500'}`}>
                                              {inv.remainingVolume} {inv.unit} Left
                                            </span>
                                            <span className="block text-[10px] text-zinc-400 font-mono">
                                              ₹{inv.totalEstimatedCost.toLocaleString('en-IN')}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Packaging Section */}
                                {pkgBreakdown.length > 0 && (
                                  <div className={`space-y-2 ${invBreakdown.length > 0 ? 'pt-2.5 border-t border-zinc-900' : ''}`}>
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="font-bold text-zinc-300 flex items-center gap-1.5 uppercase tracking-wider">
                                        <Package className="w-3.5 h-3.5 text-yellow-400" />
                                        <span>Funded Packaging ({pkgBreakdown.length})</span>
                                      </span>
                                      <span className="text-xs text-yellow-400 font-mono font-bold">
                                        {totalRemainingPkg} Units Remaining
                                      </span>
                                    </div>
                                    <div className="space-y-1.5">
                                      {pkgBreakdown.map((pkg: any) => (
                                        <div key={pkg.id} className="flex items-center justify-between text-xs bg-zinc-950 p-2 rounded-lg border border-zinc-900 font-mono">
                                          <div className="truncate pr-2 font-sans">
                                            <span className="font-semibold text-white truncate block">{pkg.name}</span>
                                            <span className="text-[11px] text-zinc-400 font-mono">
                                              Funded: {pkg.fundedQuantity} {pkg.unit} • Consumed: {pkg.consumedQuantity}
                                            </span>
                                          </div>
                                          <div className="text-right flex-shrink-0">
                                            <span className={`font-mono font-bold text-xs ${pkg.remainingQuantity > 0 ? 'text-yellow-400' : 'text-zinc-500'}`}>
                                              {pkg.remainingQuantity} {pkg.unit} Left
                                            </span>
                                            {isCompleted && pkg.remainingQuantity > 0 && (
                                              <span className="block text-[10px] text-zinc-400 font-sans">
                                                Carry forward
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                    {isCompleted && totalRemainingPkg > 0 && (
                                      <div className="text-[11px] text-yellow-400 font-mono pt-1 border-t border-zinc-900 flex items-center justify-between">
                                        <span>📦 Packaging carried forward to {plan.partnerName}'s next plan</span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Active Order Count & Status Bar */}
                      {!isCompleted && (
                        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-zinc-400">
                            Status: <strong className="text-yellow-400 font-mono">Ongoing Live Orders</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setViewingPlanOrders(plan)}
                            className="text-xs text-yellow-400 hover:text-white font-mono flex items-center gap-1 cursor-pointer transition"
                          >
                            <ShoppingBag className="w-3 h-3" />
                            <span>{orderStat.capturedOrders.length} Orders ({orderStat.totalMatchedPlates} Sold)</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Horizontal Capital Recovery / Profit Loader (0 to Investment) */}
                    <div className="pt-2.5 pb-1 border-t border-zinc-900 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-xs">
                        <span className="font-mono text-zinc-400">
                          ₹0
                        </span>
                        <span className="font-bold text-[11px] sm:text-xs font-mono text-yellow-400 text-center">
                          {isCompleted
                            ? 'Investment Completed (100%)'
                            : orderStat.totalKitchenRevenue <= 0
                              ? 'Waiting for orders...'
                              : orderStat.isInProfit
                                ? `In Profit (+₹${Math.round(orderStat.profitAmount).toLocaleString('en-IN')})`
                                : `Recovered ₹${Math.round(orderStat.totalKitchenRevenue).toLocaleString('en-IN')} / ₹${plan.totalInvestment.toLocaleString('en-IN')}`}
                        </span>
                        <span className="font-mono text-zinc-400">
                          ₹{plan.totalInvestment.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div className="w-full h-2.5 bg-black border border-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-yellow-400 rounded-full transition-all duration-500"
                          style={{
                            width: `${isCompleted || orderStat.isInProfit ? 100 : Math.max(3, orderStat.loaderPercent)}%`
                          }}
                        />
                      </div>
                    </div>

                    {/* Footer Actions: Left = Eye, Edit, History, Delete Icons ONLY | Right = Created & Estimated Days */}
                    <div className="pt-3 border-t border-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-1.5">
                        {/* Eye Icon */}
                        <button
                          type="button"
                          onClick={() => setViewingPlanDetails(plan)}
                          title="View Materials Breakdown"
                          className="p-2 rounded-xl bg-black hover:bg-zinc-900 border border-zinc-800 hover:border-yellow-400 text-zinc-400 hover:text-white transition cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Edit Icon */}
                        <button
                          type="button"
                          onClick={() => openEditPlanModal(plan)}
                          title="Edit Investment Plan"
                          className="p-2 rounded-xl bg-black hover:bg-zinc-900 border border-zinc-800 hover:border-yellow-400 text-zinc-400 hover:text-yellow-400 transition cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {/* History Icon */}
                        <button
                          type="button"
                          onClick={() => setViewingPlanOrders(plan)}
                          title="View Related Orders & History"
                          className="relative p-2 rounded-xl bg-black hover:bg-zinc-900 border border-zinc-800 hover:border-yellow-400 text-zinc-400 hover:text-yellow-400 transition cursor-pointer"
                        >
                          <History className="w-4 h-4 text-yellow-400" />
                          {orderStat.capturedOrders.length > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-yellow-400 text-black text-[10px] font-bold flex items-center justify-center font-mono">
                              {orderStat.capturedOrders.length}
                            </span>
                          )}
                        </button>

                        {/* Delete Icon */}
                        <button
                          type="button"
                          title="Delete Investment Plan"
                          onClick={async () => {
                            if (window.confirm('Delete this investment plan?')) {
                              try {
                                const numericId = Number(plan.id);
                                if (!isNaN(numericId) && numericId > 0) {
                                  await deleteInvestmentPlan(numericId).catch(e => console.warn('Backend delete plan warn:', e));
                                }
                              } catch (err) {
                                console.warn('Backend delete plan error:', err);
                              }
                              const updated = plans.filter(p => p.id !== plan.id);
                              setPlans(updated);
                              saveStoredPlans(updated);
                              const updatedOwnership = ownershipRecords.filter(o => o.planId !== plan.id);
                              setOwnershipRecords(updatedOwnership);
                              saveStoredOwnership(updatedOwnership);
                              const updatedPayments = partnerPayments.filter(pm => String(pm.planId) !== String(plan.id));
                              setPartnerPayments(updatedPayments);
                              saveStoredPartnerPayments(updatedPayments);
                              triggerToast('Plan deleted');
                            }
                          }}
                          className="p-2 rounded-xl bg-black hover:bg-zinc-900 border border-zinc-800 hover:border-red-500/60 text-zinc-500 hover:text-red-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Right Bottom: Created Label & Estimated Days */}
                      <div className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 text-[11px] font-mono">
                        <span className="flex items-center gap-1 text-yellow-400">
                          <Calendar className="w-3 h-3" />
                          Created: {createdDateLabel}
                        </span>
                        <span className="text-zinc-600">•</span>
                        <span className="flex items-center gap-1 text-zinc-400">
                          <Clock className="w-3 h-3" />
                          ~{plan.estimatedDays} Days
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      </>
      )}

      {/* ==========================================
          MODAL: ADD PARTNER
      ========================================== */}
      {isAddPartnerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-yellow-400/10 text-yellow-400 flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">Add New Partner</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddPartnerModalOpen(false)}
                className="text-zinc-500 hover:text-white p-1 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePartner} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-zinc-400 mb-1.5 uppercase tracking-wider text-[11px]">
                  Partner Photo
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl border border-dashed border-zinc-700 bg-zinc-900 flex items-center justify-center overflow-hidden flex-shrink-0">
                    {newPartnerPhoto ? (
                      <img src={newPartnerPhoto} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <Users className="w-6 h-6 text-zinc-600" />
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <button
                      type="button"
                      onClick={() => partnerPhotoInputRef.current?.click()}
                      className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-lg text-xs font-semibold cursor-pointer transition"
                    >
                      <Upload className="w-3.5 h-3.5 text-yellow-400" />
                      <span>Upload Photo File</span>
                    </button>
                    <input
                      ref={partnerPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />

                    <input
                      type="text"
                      placeholder="Or paste photo URL..."
                      value={newPartnerPhoto}
                      onChange={e => setNewPartnerPhoto(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400/60"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-[11px]">
                  Partner Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={newPartnerName}
                  onChange={e => setNewPartnerName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400/60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-[11px]">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="+91 9876543210"
                    value={newPartnerPhone}
                    onChange={e => setNewPartnerPhone(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400/60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-[11px]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="partner@example.com"
                    value={newPartnerEmail}
                    onChange={e => setNewPartnerEmail(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400/60"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-[11px]">
                  Notes / Terms
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional partnership notes, equity or share details..."
                  value={newPartnerNotes}
                  onChange={e => setNewPartnerNotes(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400/60 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsAddPartnerModalOpen(false)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl transition cursor-pointer shadow-lg shadow-yellow-500/20"
                >
                  Save Partner
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: NEW INVESTMENT PLAN WIZARD
      ========================================== */}
      {isInvestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-4xl p-4 sm:p-5 md:p-7 space-y-4 sm:space-y-6 shadow-2xl relative my-auto max-h-[94vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-zinc-900 flex-shrink-0">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg md:text-xl font-extrabold text-white flex items-center gap-2">
                  <Coins className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                  <span className="truncate">Configure Investment Plan</span>
                </h2>
                <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">
                  Select partner, choose dishes and variants, verify quantities, and fund materials
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsInvestModalOpen(false)}
                className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Wizard Bar (6 Steps — 3x2 on mobile, 6x1 on desktop) */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[11px] sm:text-xs font-semibold text-center flex-shrink-0">
              <div className={`p-1.5 sm:p-2 rounded-xl border truncate ${investStep >= 1 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-black border-zinc-900 text-zinc-500'}`}>
                1. Partner
              </div>
              <div className={`p-1.5 sm:p-2 rounded-xl border truncate ${investStep >= 2 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-black border-zinc-900 text-zinc-500'}`}>
                2. Inventories
              </div>
              <div className={`p-1.5 sm:p-2 rounded-xl border truncate ${investStep >= 3 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-black border-zinc-900 text-zinc-500'}`}>
                3. Packaging
              </div>
              <div className={`p-1.5 sm:p-2 rounded-xl border truncate ${investStep >= 4 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-black border-zinc-900 text-zinc-500'}`}>
                4. Food Items
              </div>
              <div className={`p-1.5 sm:p-2 rounded-xl border truncate ${investStep >= 5 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-black border-zinc-900 text-zinc-500'}`}>
                5. Preview
              </div>
              <div className={`p-1.5 sm:p-2 rounded-xl border truncate ${investStep >= 6 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-black border-zinc-900 text-zinc-500'}`}>
                6. Payment
              </div>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-5 text-xs">
              {/* STEP 1: SELECT PARTNER */}
              {investStep === 1 && (
                <div className="space-y-4">
                  <label className="block text-sm font-bold text-white uppercase tracking-wider">
                    Select Funding Partner
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {partners.map(p => {
                      const isSelected = investPartnerId === p.id;
                      return (
                        <div
                          key={p.id}
                          onClick={() => {
                            setInvestPartnerId(p.id);
                            setSelectedPartnerForInvest(p);
                          }}
                          className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center gap-3 ${
                            isSelected
                              ? 'bg-yellow-400/10 border-yellow-400 text-yellow-400 shadow-md ring-1 ring-yellow-400/30'
                              : 'bg-zinc-900/60 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          {p.photo ? (
                            <img src={p.photo} alt={p.name} className="w-10 h-10 rounded-lg object-cover" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center font-bold text-white">
                              {p.name.charAt(0)}
                            </div>
                          )}
                          <div className="truncate">
                            <span className="font-bold text-sm block truncate text-white">{p.name}</span>
                            <span className="text-[11px] text-zinc-500">{p.phone || 'Partner'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 2: INVENTORY SELECTION */}
              {investStep === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Package className="w-4 h-4 text-yellow-400" />
                        <span>Step 2: Select or Add Partner Inventories</span>
                      </h3>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Choose existing inventories with invested volume & unit size, or add a new inventory item.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInvSelectTab('existing')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          invSelectTab === 'existing'
                            ? 'bg-yellow-400 text-black border-yellow-400'
                            : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        Select Existing ({inventoryOptions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInvSelectTab('add');
                          setInvFormCategory('');
                          setInvFormItemName('');
                          setInvFormUnitValue('');
                          setInvFormAmount('');
                          setInvFormHasExpiry(false);
                          setInvFormExpiryDate('');
                          setIsAddInventoryModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add New Inventory</span>
                      </button>
                    </div>
                  </div>

                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      placeholder="Search existing inventory items by name or category..."
                      value={invOptionSearch}
                      onChange={e => setInvOptionSearch(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400/60"
                    />
                  </div>

                  {/* Existing Inventory Multi-Select List */}
                  <div className="max-h-64 overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {inventoryOptions
                      .filter(opt =>
                        !invOptionSearch.trim() ||
                        String(opt.name || '').toLowerCase().includes(invOptionSearch.toLowerCase()) ||
                        String(opt.categoryName || '').toLowerCase().includes(invOptionSearch.toLowerCase())
                      )
                      .map(opt => {
                        const sel = selectedInvestInventories.find(x => Number(x.inventoryItemId) === Number(opt.id));
                        const isChecked = Boolean(sel);
                        return (
                          <div
                            key={opt.id}
                            className={`p-3 rounded-xl border transition space-y-2.5 ${
                              isChecked
                                ? 'bg-yellow-400/5 border-yellow-400/50'
                                : 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700'
                            }`}
                          >
                            <div
                              onClick={() => toggleSelectInvestInventory(opt)}
                              className="flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isChecked ? (
                                  <CheckSquare className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <span className="font-bold text-white text-xs block truncate">{opt.name}</span>
                                  <span className="text-[10px] text-zinc-400">
                                    {opt.categoryName || 'Inventory'} • Est. ₹{Number(opt.costPerUnit || 0).toFixed(2)}/{opt.unit || 'Kg'}
                                  </span>
                                </div>
                              </div>
                              {sel?.source === 'newly_added' && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                                  Newly Added
                                </span>
                              )}
                            </div>

                            {sel && (
                              <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div>
                                  <label className="text-[10px] text-zinc-400 block mb-0.5">Volume / Size</label>
                                  <input
                                    type="number"
                                    step="any"
                                    min="0.01"
                                    value={sel.volume}
                                    onChange={e => updateInvestInventoryField(opt.id, { volume: parseFloat(e.target.value) || 0 }, true)}
                                    className="w-full bg-zinc-950 border border-zinc-700 text-white font-mono rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-yellow-400"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-zinc-400 block mb-0.5">Unit</label>
                                  <select
                                    value={normalizeUnit(sel.unit).toLowerCase()}
                                    onChange={e => updateInvestInventoryField(opt.id, { unit: e.target.value }, true)}
                                    className="w-full bg-zinc-950 border border-zinc-700 text-white rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-yellow-400"
                                  >
                                    <option value="kg">Kg</option>
                                    <option value="gm">Gm</option>
                                    <option value="litre">Litre</option>
                                    <option value="ml">ML</option>
                                    <option value="piece">Piece</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[10px] text-zinc-400 block mb-0.5">Invested (₹)</label>
                                  <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={sel.investedAmount}
                                    onChange={e => updateInvestInventoryField(opt.id, { investedAmount: parseFloat(e.target.value) || 0 }, false)}
                                    className="w-full bg-zinc-950 border border-zinc-700 text-emerald-400 font-mono font-bold rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-yellow-400"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>

                  {/* Preview Selected Inventories */}
                  <div className="p-3.5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Selected Inventories Preview ({selectedInvestInventories.length})</span>
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-400">
                        Total: ₹{Math.round(selectedInvestInventories.reduce((acc, i) => acc + (Number(i.investedAmount) || 0), 0)).toLocaleString('en-IN')}
                      </span>
                    </div>

                    {selectedInvestInventories.length === 0 ? (
                      <p className="text-[11px] text-zinc-500">
                        No inventories selected yet. Select existing item(s) above or click "Add New Inventory". You can also proceed to Packaging.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {selectedInvestInventories.map(inv => (
                          <div
                            key={inv.inventoryItemId}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center gap-2 text-xs"
                          >
                            <span className="font-semibold text-white">{inv.itemName}</span>
                            <span className="text-yellow-400 font-mono">{inv.volume} {inv.unit}</span>
                            <span className="text-emerald-400 font-mono font-bold">₹{inv.investedAmount}</span>
                            <button
                              type="button"
                              onClick={() => setSelectedInvestInventories(prev => prev.filter(x => Number(x.inventoryItemId) !== Number(inv.inventoryItemId)))}
                              className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 3: PACKAGING SELECTION */}
              {investStep === 3 && (
                <div className="space-y-4">
                  {/* Carried Forward Packaging from Completed Plans */}
                  {(() => {
                    const previousPlans = plans.filter(p => String(p.partnerId) === String(investPartnerId) && (p.status === 'COMPLETED' || p.status === 'PAUSED'));
                    const carriedItems: Array<{ planTitle: string; name: string; remainingQuantity: number; unit: string; packagingItemId: number; pricePerPiece: number }> = [];
                    previousPlans.forEach(prevP => {
                      const b = getPlanPackagingBreakdown(prevP);
                      b.forEach((item: any) => {
                        if (item.remainingQuantity > 0) {
                          carriedItems.push({
                            planTitle: prevP.planTitle,
                            name: item.name,
                            remainingQuantity: item.remainingQuantity,
                            unit: item.unit,
                            packagingItemId: Number(item.id) || Date.now(),
                            pricePerPiece: item.pricePerPiece || 0
                          });
                        }
                      });
                    });

                    if (carriedItems.length === 0) return null;

                    return (
                      <div className="p-3.5 rounded-xl bg-black border border-yellow-400/40 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-yellow-400 flex items-center gap-1.5 uppercase tracking-wider">
                            <Package className="w-3.5 h-3.5 text-yellow-400" />
                            <span>Carried-Forward Packaging ({carriedItems.length} Available)</span>
                          </span>
                          <span className="text-[11px] text-zinc-400 font-mono">
                            Auto-transferred from completed plans
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {carriedItems.map((ci: any, idx: number) => {
                            const isAlreadySelected = selectedInvestPackagings.some((p: any) => p.name === ci.name);
                            return (
                              <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-zinc-950 border border-zinc-900 text-xs font-mono">
                                <div>
                                  <span className="font-sans font-semibold text-white block">{ci.name}</span>
                                  <span className="text-[11px] text-zinc-400">
                                    {ci.remainingQuantity} {ci.unit} remaining from {ci.planTitle}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isAlreadySelected) {
                                      setSelectedInvestPackagings(prev => prev.filter((p: any) => p.name !== ci.name));
                                    } else {
                                      setSelectedInvestPackagings(prev => [
                                        ...prev,
                                        {
                                          packagingItemId: ci.packagingItemId,
                                          name: ci.name,
                                          quantity: ci.remainingQuantity,
                                          unitType: ci.unit,
                                          pricePerPiece: ci.pricePerPiece,
                                          investedAmount: 0,
                                          source: 'carried_forward'
                                        }
                                      ]);
                                    }
                                  }}
                                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer font-sans ${
                                    isAlreadySelected
                                      ? 'bg-yellow-400 text-black'
                                      : 'bg-zinc-900 text-yellow-400 border border-zinc-800 hover:border-yellow-400'
                                  }`}
                                >
                                  {isAlreadySelected ? 'Carried Forward ✓' : '+ Add Carried Stock'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Box className="w-4 h-4 text-purple-400" />
                        <span>Step 3: Select or Add Partner Packaging</span>
                      </h3>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Select existing packaging containers with invested unit size / quantity, or add a new container.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPkgSelectTab('existing')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          pkgSelectTab === 'existing'
                            ? 'bg-purple-500 text-white border-purple-500'
                            : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        Select Existing ({packagingOptions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPkgSelectTab('add');
                          setPkgFormContainer('');
                          setPkgIsAddingCustomContainer(false);
                          setPkgCustomContainerInput('');
                          setPkgFormUnitSize('');
                          setPkgFormTotalPrice('');
                          setIsAddPackagingModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add New Packaging</span>
                      </button>
                    </div>
                  </div>

                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      placeholder="Search existing packaging containers by name..."
                      value={pkgOptionSearch}
                      onChange={e => setPkgOptionSearch(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400/60"
                    />
                  </div>

                  {/* Existing Packaging Multi-Select List */}
                  <div className="max-h-64 overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {packagingOptions
                      .filter(pkg =>
                        !pkgOptionSearch.trim() ||
                        String(pkg.name || '').toLowerCase().includes(pkgOptionSearch.toLowerCase())
                      )
                      .map(pkg => {
                        const sel = selectedInvestPackagings.find(x => Number(x.packagingItemId) === Number(pkg.id));
                        const isChecked = Boolean(sel);
                        return (
                          <div
                            key={pkg.id}
                            className={`p-3 rounded-xl border transition space-y-2.5 ${
                              isChecked
                                ? 'bg-purple-500/5 border-purple-400/50'
                                : 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700'
                            }`}
                          >
                            <div
                              onClick={() => toggleSelectInvestPackaging(pkg)}
                              className="flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isChecked ? (
                                  <CheckSquare className="w-4 h-4 text-purple-400 flex-shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <span className="font-bold text-white text-xs block truncate">{pkg.name}</span>
                                  <span className="text-[10px] text-zinc-400">
                                    Stock: {pkg.currentStock || 0} {pkg.unitType} • ₹{Number(pkg.pricePerPiece || 0).toFixed(2)}/{pkg.unitType}
                                  </span>
                                </div>
                              </div>
                              {sel?.source === 'newly_added' && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                                  Newly Added
                                </span>
                              )}
                            </div>

                            {sel && (
                              <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div>
                                  <label className="text-[10px] text-zinc-400 block mb-0.5">Unit Size / Qty</label>
                                  <input
                                    type="number"
                                    step="any"
                                    min="0.01"
                                    value={sel.quantity}
                                    onChange={e => updateInvestPackagingField(pkg.id, { quantity: parseFloat(e.target.value) || 0 }, true)}
                                    className="w-full bg-zinc-950 border border-zinc-700 text-white font-mono rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-purple-400"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-zinc-400 block mb-0.5">Unit Type</label>
                                  <select
                                    value={sel.unitType || 'Piece'}
                                    onChange={e => updateInvestPackagingField(pkg.id, { unitType: e.target.value }, false)}
                                    className="w-full bg-zinc-950 border border-zinc-700 text-white rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-purple-400"
                                  >
                                    <option value="Piece">Piece</option>
                                    <option value="Box">Box</option>
                                    <option value="Kg">Kg</option>
                                    <option value="Gm">Gm</option>
                                    <option value="ML">ML</option>
                                    <option value="Litre">Litre</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[10px] text-zinc-400 block mb-0.5">Invested (₹)</label>
                                  <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={sel.investedAmount}
                                    onChange={e => updateInvestPackagingField(pkg.id, { investedAmount: parseFloat(e.target.value) || 0 }, false)}
                                    className="w-full bg-zinc-950 border border-zinc-700 text-emerald-400 font-mono font-bold rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-purple-400"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>

                  {/* Preview Selected Packaging & Combined Investment */}
                  <div className="p-3.5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-purple-400" />
                        <span>Selected Packaging Preview ({selectedInvestPackagings.length})</span>
                      </span>
                      <div className="flex items-center gap-3 text-xs font-mono">
                        <span className="text-purple-400 font-bold">
                          Pkg: ₹{Math.round(selectedInvestPackagings.reduce((acc, p) => acc + (Number(p.investedAmount) || 0), 0)).toLocaleString('en-IN')}
                        </span>
                        <span className="text-emerald-400 font-extrabold">
                          Combined Total: ₹{Math.round(
                            selectedInvestInventories.reduce((acc, i) => acc + (Number(i.investedAmount) || 0), 0) +
                            selectedInvestPackagings.reduce((acc, p) => acc + (Number(p.investedAmount) || 0), 0)
                          ).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {selectedInvestPackagings.length === 0 ? (
                      <p className="text-[11px] text-zinc-500">
                        No packaging items selected yet. Select container(s) above or click "Add New Packaging".
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {selectedInvestPackagings.map(pkg => (
                          <div
                            key={pkg.packagingItemId}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center gap-2 text-xs"
                          >
                            <span className="font-semibold text-white">{pkg.name}</span>
                            <span className="text-purple-400 font-mono">{pkg.quantity} {pkg.unitType}</span>
                            <span className="text-emerald-400 font-mono font-bold">₹{pkg.investedAmount}</span>
                            <button
                              type="button"
                              onClick={() => setSelectedInvestPackagings(prev => prev.filter(x => Number(x.packagingItemId) !== Number(pkg.packagingItemId)))}
                              className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 4: ASSIGN COVERED FOOD ITEMS & VARIANTS */}
              {investStep === 4 && (
                <div className="space-y-4">
                  <div className="p-3 rounded-xl bg-yellow-400/10 border border-yellow-400/25 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="font-bold text-yellow-400 block">
                        Assign Covered Food Items, Variants or Entire Categories
                      </span>
                      <span className="text-[11px] text-zinc-300">
                        {selectedInvestInventories.length} inventories + {selectedInvestPackagings.length} packaging selected (₹{Math.round(
                          selectedInvestInventories.reduce((acc, i) => acc + (Number(i.investedAmount) || 0), 0) +
                          selectedInvestPackagings.reduce((acc, p) => acc + (Number(p.investedAmount) || 0), 0)
                        ).toLocaleString('en-IN')}). Orders for selected dishes below will count into this plan's loader.
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-sm font-bold text-white block">
                        Select Food Items & Particular Variants
                      </span>
                      <span className="text-xs text-zinc-400">
                        {currentAggregation.effectiveTargets.length} dish/variant targets selected ({investSelectedFoodItemIds.length} food items)
                      </span>
                    </div>

                    <div className="relative w-full sm:w-60">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="text"
                        placeholder="Filter dishes & variants..."
                        value={investSearchTerm}
                        onChange={e => setInvestSearchTerm(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Category Sections Accordion / List */}
                  <div className="space-y-4">
                    {categories.map(cat => {
                      const catItems = foodItems.filter(i => itemMatchesCategory(i, cat.id));
                      const filteredCatItems = catItems.filter(i => {
                        const matchItem = (i.name || '').toLowerCase().includes(investSearchTerm.toLowerCase());
                        const matchVar = (i.variants || []).some((v: any) =>
                          (v.variantName || '').toLowerCase().includes(investSearchTerm.toLowerCase())
                        );
                        return matchItem || matchVar;
                      });
                      if (filteredCatItems.length === 0 && investSearchTerm) return null;

                      const selectedCount = catItems.filter(i => investSelectedFoodItemIds.includes(i.id)).length;
                      const allSelected = catItems.length > 0 && selectedCount === catItems.length;
                      const someSelected = selectedCount > 0 && !allSelected;

                      return (
                        <div key={cat.id} className="p-3.5 bg-zinc-900/40 border border-zinc-900 rounded-xl space-y-3">
                          {/* Category Header with Checkbox */}
                          <div className="flex items-center justify-between pb-2 border-b border-zinc-900">
                            <label className="flex items-center gap-2.5 cursor-pointer select-none">
                              <button
                                type="button"
                                onClick={() => handleToggleCategory(cat.id)}
                                className="p-0.5 text-yellow-400 focus:outline-none cursor-pointer"
                              >
                                {allSelected ? (
                                  <CheckSquare className="w-4 h-4 text-yellow-400" />
                                ) : someSelected ? (
                                  <MinusSquare className="w-4 h-4 text-yellow-400" />
                                ) : (
                                  <Square className="w-4 h-4 text-zinc-600" />
                                )}
                              </button>
                              <span className="font-bold text-white text-xs">{cat.name}</span>
                            </label>

                            <span className="text-[11px] text-zinc-500 font-mono">
                              {selectedCount} / {catItems.length} selected
                            </span>
                          </div>

                          {/* Items Grid for this Category */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {filteredCatItems.map(item => {
                              const isChecked = investSelectedFoodItemIds.includes(item.id);
                              const hasVariants = Boolean(item.variants && Array.isArray(item.variants) && item.variants.length > 0);
                              const isExpanded = expandedVariantItemIds.includes(item.id) || (hasVariants && isChecked);
                              const defaultPrice = item.price || (item.channelPrices?.[0]?.price || 120);

                              // Variants info
                              const itemVariants = (item.variants || []) as any[];
                              const selectedVarCount = itemVariants.filter(v => {
                                const vKey = getVariantKey(item.id, v.id, v.variantName);
                                return investSelectedVariantKeys.includes(vKey);
                              }).length;

                              return (
                                <div
                                  key={item.id}
                                  className={`rounded-xl border transition flex flex-col justify-between overflow-hidden ${
                                    isChecked
                                      ? 'bg-yellow-400/5 border-yellow-400/40 shadow-sm'
                                      : 'bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700'
                                  }`}
                                >
                                  {/* Main Dish Row */}
                                  <div className="p-3 flex items-center justify-between gap-3">
                                    <div
                                      onClick={() => handleToggleFoodItem(item.id, cat.id)}
                                      className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
                                    >
                                      {isChecked ? (
                                        <CheckSquare className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                                      ) : (
                                        <Square className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                                      )}
                                      <div className="truncate flex-1">
                                        <span className="font-bold block truncate text-white">{item.name}</span>
                                        {!hasVariants ? (
                                          <span className="text-[10px] text-zinc-400 font-mono">
                                            ₹{defaultPrice} / plate
                                          </span>
                                        ) : (
                                          <div className="flex items-center gap-1.5 mt-0.5">
                                            <span className="text-[10px] bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-1.5 py-0.2 rounded font-semibold">
                                              {itemVariants.length} Variants
                                            </span>
                                            {selectedVarCount > 0 && (
                                              <span className="text-[10px] text-emerald-400 font-mono">
                                                ({selectedVarCount} selected)
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* Expand/Collapse Variants Chevron */}
                                    {hasVariants && (
                                      <button
                                        type="button"
                                        onClick={(e) => toggleExpandVariant(item.id, e)}
                                        className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800/60 transition cursor-pointer flex items-center gap-1"
                                        title={isExpanded ? 'Collapse variants' : 'Expand variants'}
                                      >
                                        <span className="text-[10px] font-medium text-zinc-500">Variants</span>
                                        {isExpanded ? (
                                          <ChevronUp className="w-4 h-4 text-yellow-400" />
                                        ) : (
                                          <ChevronDown className="w-4 h-4 text-zinc-400" />
                                        )}
                                      </button>
                                    )}
                                  </div>

                                  {/* Expandable Variants Sub-List */}
                                  {hasVariants && isExpanded && (
                                    <div className="border-t border-zinc-800/80 bg-zinc-950/70 p-2.5 space-y-2">
                                      <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400 uppercase tracking-wider px-1">
                                        <span>Select Particular Variant(s):</span>
                                        <span className="text-zinc-500 font-mono">
                                          {selectedVarCount} of {itemVariants.length} active
                                        </span>
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                        {itemVariants.map((v: any) => {
                                          const vKey = getVariantKey(item.id, v.id, v.variantName);
                                          const isVarChecked = investSelectedVariantKeys.includes(vKey);
                                          const vPrice = getVariantPrice(v, item);

                                          return (
                                            <div
                                              key={vKey}
                                              onClick={() => handleToggleVariant(item.id, v, cat.id)}
                                              className={`p-2 rounded-lg border cursor-pointer transition flex items-center justify-between gap-2 ${
                                                isVarChecked
                                                  ? 'bg-yellow-400/10 border-yellow-400/50 text-yellow-400'
                                                  : 'bg-zinc-900/60 border-zinc-800/60 text-zinc-300 hover:border-zinc-700'
                                              }`}
                                            >
                                              <div className="flex items-center gap-2 truncate">
                                                {isVarChecked ? (
                                                  <CheckSquare className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" />
                                                ) : (
                                                  <Square className="w-3.5 h-3.5 text-zinc-600 flex-shrink-0" />
                                                )}
                                                <span className="font-semibold text-xs text-white truncate">
                                                  {v.variantName}
                                                </span>
                                              </div>
                                              <span className="font-mono text-xs font-bold text-yellow-400 flex-shrink-0">
                                                ₹{vPrice}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Uncategorized / Other Dishes if any exist in the database */}
                    {(() => {
                      const uncatItems = foodItems.filter(i => !categories.some(cat => itemMatchesCategory(i, cat.id)));
                      if (uncatItems.length === 0) return null;
                      const filteredUncatItems = uncatItems.filter(i => {
                        const matchItem = (i.name || '').toLowerCase().includes(investSearchTerm.toLowerCase());
                        const matchVar = (i.variants || []).some((v: any) =>
                          (v.variantName || '').toLowerCase().includes(investSearchTerm.toLowerCase())
                        );
                        return matchItem || matchVar;
                      });
                      if (filteredUncatItems.length === 0 && investSearchTerm) return null;

                      const selectedCount = uncatItems.filter(i => investSelectedFoodItemIds.includes(i.id)).length;
                      const allSelected = uncatItems.length > 0 && selectedCount === uncatItems.length;
                      const someSelected = selectedCount > 0 && !allSelected;

                      const handleToggleAllUncat = () => {
                        const uncatItemIds = uncatItems.map(i => i.id);
                        if (allSelected) {
                          const uncatVarKeys: string[] = [];
                          uncatItems.forEach(item => {
                            (item.variants || []).forEach((v: any) => {
                              uncatVarKeys.push(getVariantKey(item.id, v.id, v.variantName));
                            });
                          });
                          setInvestSelectedFoodItemIds(prev => prev.filter(id => !uncatItemIds.includes(id)));
                          setInvestSelectedVariantKeys(prev => prev.filter(k => !uncatVarKeys.includes(k)));
                        } else {
                          const newVarKeys: string[] = [];
                          uncatItems.forEach(item => {
                            (item.variants || []).forEach((v: any) => {
                              newVarKeys.push(getVariantKey(item.id, v.id, v.variantName));
                            });
                          });
                          setInvestSelectedFoodItemIds(prev => Array.from(new Set([...prev, ...uncatItemIds])));
                          setInvestSelectedVariantKeys(prev => Array.from(new Set([...prev, ...newVarKeys])));
                        }
                      };

                      return (
                        <div key="uncat_all_dishes" className="p-3.5 bg-zinc-900/40 border border-zinc-900 rounded-xl space-y-3">
                          {/* Header with Checkbox */}
                          <div className="flex items-center justify-between pb-2 border-b border-zinc-900">
                            <label className="flex items-center gap-2.5 cursor-pointer select-none">
                              <button
                                type="button"
                                onClick={handleToggleAllUncat}
                                className="p-0.5 text-yellow-400 focus:outline-none cursor-pointer"
                              >
                                {allSelected ? (
                                  <CheckSquare className="w-4 h-4 text-yellow-400" />
                                ) : someSelected ? (
                                  <MinusSquare className="w-4 h-4 text-yellow-400" />
                                ) : (
                                  <Square className="w-4 h-4 text-zinc-600" />
                                )}
                              </button>
                              <span className="font-bold text-white text-xs">Other Menu Dishes</span>
                            </label>

                            <span className="text-[11px] text-zinc-500 font-mono">
                              {selectedCount} / {uncatItems.length} selected
                            </span>
                          </div>

                          {/* Items Grid for this Category */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {filteredUncatItems.map(item => {
                              const isChecked = investSelectedFoodItemIds.includes(item.id);
                              const hasVariants = Boolean(item.variants && Array.isArray(item.variants) && item.variants.length > 0);
                              const isExpanded = expandedVariantItemIds.includes(item.id) || (hasVariants && isChecked);
                              const defaultPrice = item.price || (item.channelPrices?.[0]?.price || 120);

                              const itemVariants = (item.variants || []) as any[];
                              const selectedVarCount = itemVariants.filter(v => {
                                const vKey = getVariantKey(item.id, v.id, v.variantName);
                                return investSelectedVariantKeys.includes(vKey);
                              }).length;

                              return (
                                <div
                                  key={item.id}
                                  className={`rounded-xl border transition flex flex-col justify-between overflow-hidden ${
                                    isChecked
                                      ? 'bg-yellow-400/5 border-yellow-400/40 shadow-sm'
                                      : 'bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700'
                                  }`}
                                >
                                  {/* Main Dish Row */}
                                  <div className="p-3 flex items-center justify-between gap-3">
                                    <div
                                      onClick={() => handleToggleFoodItem(item.id)}
                                      className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
                                    >
                                      {isChecked ? (
                                        <CheckSquare className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                                      ) : (
                                        <Square className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                                      )}
                                      <div className="truncate flex-1">
                                        <span className="font-bold block truncate text-white">{item.name}</span>
                                        {!hasVariants ? (
                                          <span className="text-[10px] text-zinc-400 font-mono">
                                            ₹{defaultPrice} / plate
                                          </span>
                                        ) : (
                                          <div className="flex items-center gap-1.5 mt-0.5">
                                            <span className="text-[10px] bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-1.5 py-0.2 rounded font-semibold">
                                              {itemVariants.length} Variants
                                            </span>
                                            {selectedVarCount > 0 && (
                                              <span className="text-[10px] text-emerald-400 font-mono">
                                                ({selectedVarCount} selected)
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* Expand/Collapse Variants Chevron */}
                                    {hasVariants && (
                                      <button
                                        type="button"
                                        onClick={(e) => toggleExpandVariant(item.id, e)}
                                        className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800/60 transition cursor-pointer flex items-center gap-1"
                                        title={isExpanded ? 'Collapse variants' : 'Expand variants'}
                                      >
                                        <span className="text-[10px] font-medium text-zinc-500">Variants</span>
                                        {isExpanded ? (
                                          <ChevronUp className="w-4 h-4 text-yellow-400" />
                                        ) : (
                                          <ChevronDown className="w-4 h-4 text-zinc-400" />
                                        )}
                                      </button>
                                    )}
                                  </div>

                                  {/* Expandable Variants Sub-List */}
                                  {hasVariants && isExpanded && (
                                    <div className="border-t border-zinc-800/80 bg-zinc-950/70 p-2.5 space-y-2">
                                      <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400 uppercase tracking-wider px-1">
                                        <span>Select Particular Variant(s):</span>
                                        <span className="text-zinc-500 font-mono">
                                          {selectedVarCount} of {itemVariants.length} active
                                        </span>
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                        {itemVariants.map((v: any) => {
                                          const vKey = getVariantKey(item.id, v.id, v.variantName);
                                          const isVarChecked = investSelectedVariantKeys.includes(vKey);
                                          const vPrice = getVariantPrice(v, item);

                                          return (
                                            <div
                                              key={vKey}
                                              onClick={() => handleToggleVariant(item.id, v)}
                                              className={`p-2 rounded-lg border cursor-pointer transition flex items-center justify-between gap-2 ${
                                                isVarChecked
                                                  ? 'bg-yellow-400/10 border-yellow-400/50 text-yellow-400'
                                                  : 'bg-zinc-900/60 border-zinc-800/60 text-zinc-300 hover:border-zinc-700'
                                              }`}
                                            >
                                              <div className="flex items-center gap-2 truncate">
                                                {isVarChecked ? (
                                                  <CheckSquare className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" />
                                                ) : (
                                                  <Square className="w-3.5 h-3.5 text-zinc-600 flex-shrink-0" />
                                                )}
                                                <span className="font-semibold text-xs text-white truncate">
                                                  {v.variantName}
                                                </span>
                                              </div>
                                              <span className="font-mono text-xs font-bold text-yellow-400 flex-shrink-0">
                                                ₹{vPrice}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* STEP 5: PREVIEW ALL & FINISH */}
              {investStep === 5 && (() => {
                const selectedPartnerObj = partners.find(p => p.id === investPartnerId);
                const invSubtotal = selectedInvestInventories.reduce((acc, i) => acc + (Number(i.investedAmount) || 0), 0);
                const pkgSubtotal = selectedInvestPackagings.reduce((acc, p) => acc + (Number(p.investedAmount) || 0), 0);
                const grandTotalInvestment = Math.round((invSubtotal + pkgSubtotal) * 100) / 100;
                const hasExistingSelected =
                  selectedInvestInventories.some(i => i.source === 'existing') ||
                  selectedInvestPackagings.some(p => p.source === 'existing');

                return (
                  <div className="space-y-4">
                    {/* Partner + Grand Total Preview Header */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-yellow-500/15 via-zinc-900 to-zinc-950 border-2 border-yellow-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        {selectedPartnerObj?.photo ? (
                          <img src={selectedPartnerObj.photo} alt={selectedPartnerObj.name} className="w-12 h-12 rounded-xl object-cover border border-zinc-700" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-zinc-800 flex items-center justify-center font-bold text-lg text-yellow-400">
                            {selectedPartnerObj?.name?.charAt(0) || 'P'}
                          </div>
                        )}
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-bold text-yellow-400 block">
                            Investment Preview • Partner
                          </span>
                          <h3 className="text-base font-extrabold text-white">
                            {selectedPartnerObj?.name || 'Partner'}
                          </h3>
                          {selectedPartnerObj?.phone && (
                            <span className="text-[11px] text-zinc-400">{selectedPartnerObj.phone}</span>
                          )}
                        </div>
                      </div>

                      <div className="sm:text-right">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 block">
                          Total Partner Investment
                        </span>
                        <span className="text-3xl font-black text-emerald-400 font-mono">
                          ₹{grandTotalInvestment.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] text-zinc-400 block font-mono">
                          Inv: ₹{Math.round(invSubtotal).toLocaleString('en-IN')} + Pkg: ₹{Math.round(pkgSubtotal).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {/* Preview Grid: Inventories & Packaging */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Invested Inventories */}
                      <div className="p-3.5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white text-xs flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5 text-yellow-400" />
                            <span>Invested Inventories ({selectedInvestInventories.length})</span>
                          </span>
                          <span className="font-mono font-bold text-yellow-400 text-xs">
                            ₹{Math.round(invSubtotal).toLocaleString('en-IN')}
                          </span>
                        </div>

                        {selectedInvestInventories.length === 0 ? (
                          <p className="text-[11px] text-zinc-500">No inventory items selected.</p>
                        ) : (
                          <div className="border border-zinc-800/80 rounded-lg overflow-hidden bg-zinc-950">
                            <table className="w-full text-left text-[11px]">
                              <thead className="bg-zinc-900/70 text-zinc-400 border-b border-zinc-800">
                                <tr>
                                  <th className="py-1.5 px-2.5">Item</th>
                                  <th className="py-1.5 px-2.5">Volume / Size</th>
                                  <th className="py-1.5 px-2.5 text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-900 font-mono">
                                {selectedInvestInventories.map(inv => (
                                  <tr key={inv.inventoryItemId}>
                                    <td className="py-1.5 px-2.5 text-white font-sans">
                                      {inv.itemName}
                                      {inv.source === 'newly_added' && (
                                        <span className="ml-1.5 text-[9px] px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-400">New</span>
                                      )}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-zinc-300">{inv.volume} {inv.unit}</td>
                                    <td className="py-1.5 px-2.5 text-emerald-400 font-bold text-right">₹{inv.investedAmount}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Invested Packaging */}
                      <div className="p-3.5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white text-xs flex items-center gap-1.5">
                            <Box className="w-3.5 h-3.5 text-purple-400" />
                            <span>Invested Packaging ({selectedInvestPackagings.length})</span>
                          </span>
                          <span className="font-mono font-bold text-purple-400 text-xs">
                            ₹{Math.round(pkgSubtotal).toLocaleString('en-IN')}
                          </span>
                        </div>

                        {selectedInvestPackagings.length === 0 ? (
                          <p className="text-[11px] text-zinc-500">No packaging items selected.</p>
                        ) : (
                          <div className="border border-zinc-800/80 rounded-lg overflow-hidden bg-zinc-950">
                            <table className="w-full text-left text-[11px]">
                              <thead className="bg-zinc-900/70 text-zinc-400 border-b border-zinc-800">
                                <tr>
                                  <th className="py-1.5 px-2.5">Container</th>
                                  <th className="py-1.5 px-2.5">Unit Size / Qty</th>
                                  <th className="py-1.5 px-2.5 text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-900 font-mono">
                                {selectedInvestPackagings.map(pkg => (
                                  <tr key={pkg.packagingItemId}>
                                    <td className="py-1.5 px-2.5 text-white font-sans">
                                      {pkg.name}
                                      {pkg.source === 'newly_added' && (
                                        <span className="ml-1.5 text-[9px] px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-400">New</span>
                                      )}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-zinc-300">{pkg.quantity} {pkg.unitType}</td>
                                    <td className="py-1.5 px-2.5 text-emerald-400 font-bold text-right">₹{pkg.investedAmount}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Covered Food Items / Variants Preview */}
                    <div className="p-3.5 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-2.5">
                      <span className="font-bold text-white text-xs flex items-center gap-1.5">
                        <Utensils className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Covered Food Items & Variants ({currentAggregation.effectiveTargets.length})</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {currentAggregation.effectiveTargets.map(t => (
                          <span
                            key={`${t.foodItemId}_${t.variantId || t.variantName}`}
                            className="px-2.5 py-1 rounded-lg bg-yellow-400/10 border border-yellow-400/25 text-yellow-400 text-xs font-semibold flex items-center gap-1.5"
                          >
                            <span>{t.displayName}</span>
                            <span className="text-[10px] text-zinc-400 font-mono">₹{t.sellingPrice}</span>
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Any future order containing these food items/variants will automatically capture the item-level Kitchen Revenue (after platform commission) into the plan's loader (₹0 → ₹{grandTotalInvestment.toLocaleString('en-IN')}).
                      </p>
                    </div>

                    {/* Optional DB Sync Checkbox for Existing Selected Stock */}
                    {hasExistingSelected && (
                      <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          id="recordExistingStockDb"
                          checked={recordExistingStockInDbOnFinish}
                          onChange={e => setRecordExistingStockInDbOnFinish(e.target.checked)}
                          className="w-4 h-4 mt-0.5 rounded accent-yellow-400 cursor-pointer"
                        />
                        <label htmlFor="recordExistingStockDb" className="text-xs text-zinc-300 cursor-pointer">
                          <span className="font-semibold text-white block">
                            Also record selected existing inventory/packaging quantities as new purchases in kitchen stock DB
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            Leave unchecked if those existing items are already entered in stock DB (newly added items were already saved to DB).
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* STEP 6: PAYMENT & CAPITAL ENTRY */}
              {investStep === 6 && (() => {
                const selectedPartnerObj = partners.find(p => p.id === investPartnerId);
                const calculatedTotal = investMode === 'food_item'
                  ? Math.round(currentAggregation.totalInvestment)
                  : Math.round(
                      selectedInvestInventories.reduce((acc, i) => acc + (Number(i.investedAmount) || 0), 0) +
                      selectedInvestPackagings.reduce((acc, p) => acc + (Number(p.investedAmount) || 0), 0)
                    );

                const totalAmount = planTotalAmountInput > 0 ? planTotalAmountInput : calculatedTotal;
                const amountReceived = planAmountReceivedInput > 0 ? planAmountReceivedInput : 0;
                const isOverpaid = amountReceived > totalAmount;
                const isUnderpaid = amountReceived < totalAmount;
                const extraAmount = Math.max(0, amountReceived - totalAmount);
                const pendingAmount = Math.max(0, totalAmount - amountReceived);

                return (
                  <div className="space-y-5 animate-fade-in">
                    <div className="p-4 rounded-2xl bg-black border border-zinc-800 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {selectedPartnerObj?.photo ? (
                          <img src={selectedPartnerObj.photo} alt={selectedPartnerObj.name} className="w-12 h-12 rounded-xl object-cover border border-zinc-700" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center font-bold text-lg text-yellow-400">
                            {selectedPartnerObj?.name?.charAt(0) || 'P'}
                          </div>
                        )}
                        <div>
                          <span className="text-xs uppercase tracking-wider font-bold text-yellow-400 block">
                            Payment & Capital Entry
                          </span>
                          <h3 className="text-sm font-bold text-white">
                            {selectedPartnerObj?.name || 'Partner'}
                          </h3>
                          {selectedPartnerObj?.phone && (
                            <span className="text-xs text-zinc-400 font-mono">{selectedPartnerObj.phone}</span>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-xs uppercase tracking-wider font-bold text-zinc-400 block">
                          Calculated Required Total
                        </span>
                        <span className="text-xl font-bold text-white font-mono">
                          ₹{calculatedTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {/* Editable Amounts Form */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Total Plan Amount (Editable) */}
                      <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-2">
                        <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block">
                          Total Investment Plan Amount (₹) *
                        </label>
                        <p className="text-xs text-zinc-400">
                          Total capital required for this investment plan (editable).
                        </p>
                        <div className="relative mt-2">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-yellow-400 font-mono font-bold text-sm">₹</span>
                          <input
                            type="number"
                            min="1"
                            value={planTotalAmountInput > 0 ? planTotalAmountInput : calculatedTotal}
                            onChange={e => setPlanTotalAmountInput(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full bg-black border border-zinc-800 text-white rounded-xl pl-8 pr-3 py-2.5 text-sm font-mono font-bold focus:outline-none focus:border-yellow-400"
                            placeholder="Total Investment Amount"
                          />
                        </div>
                      </div>

                      {/* Total Amount Received (Editable) */}
                      <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-2">
                        <label className="text-xs font-bold text-yellow-400 uppercase tracking-wider block">
                          Total Amount Received from Partner (₹) *
                        </label>
                        <p className="text-xs text-zinc-400">
                          Enter how much the partner has actually paid/given.
                        </p>
                        <div className="relative mt-2">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-yellow-400 font-mono font-bold text-sm">₹</span>
                          <input
                            type="number"
                            min="0"
                            value={planAmountReceivedInput || ''}
                            onChange={e => setPlanAmountReceivedInput(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full bg-black border border-yellow-400/40 text-yellow-400 rounded-xl pl-8 pr-3 py-2.5 text-sm font-mono font-bold focus:outline-none focus:border-yellow-400"
                            placeholder="Enter Amount Given by Partner"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Real-time Extra or Pending Summary Card */}
                    <div className="p-4 rounded-2xl bg-black border border-zinc-800 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400 font-medium">Payment Status:</span>
                        {isOverpaid ? (
                          <span className="text-xs font-bold text-yellow-400 font-mono px-2 py-0.5 rounded bg-yellow-400/10 border border-yellow-400/30">
                            SURPLUS / EXTRA AMOUNT GIVEN
                          </span>
                        ) : isUnderpaid ? (
                          <span className="text-xs font-bold text-white font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                            PARTIAL / PENDING BALANCE
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-yellow-400 font-mono px-2 py-0.5 rounded bg-yellow-400/10 border border-yellow-400/30">
                            EXACT AMOUNT PAID
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-center text-xs">
                        <div className="p-2.5 sm:p-3 bg-zinc-950 border border-zinc-800 rounded-xl">
                          <span className="text-zinc-500 uppercase text-[11px] sm:text-xs block font-mono">Plan Total</span>
                          <span className="font-mono font-bold text-white text-sm block mt-0.5">
                            ₹{totalAmount.toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl">
                          <span className="text-zinc-500 uppercase text-xs block font-mono">Received</span>
                          <span className="font-mono font-bold text-yellow-400 text-sm block mt-0.5">
                            ₹{amountReceived.toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl">
                          <span className="text-zinc-500 uppercase text-xs block font-mono">
                            {isOverpaid ? 'Extra Recorded' : 'Pending'}
                          </span>
                          <span className={`font-mono font-bold text-sm block mt-0.5 ${isOverpaid ? 'text-yellow-400' : 'text-zinc-400'}`}>
                            {isOverpaid
                              ? `+₹${extraAmount.toLocaleString('en-IN')}`
                              : `₹${pendingAmount.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                      </div>

                      {isOverpaid && (
                        <p className="text-xs text-yellow-400 font-mono">
                          ℹ️ Partner has given ₹{extraAmount.toLocaleString('en-IN')} more than the investment plan. This extra amount is recorded as partner credit/advance.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer Controls */}
            <div className="flex items-center justify-between pt-3 border-t border-zinc-900 flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (investStep > 1) {
                    setInvestStep((investStep - 1) as any);
                  } else {
                    setIsInvestModalOpen(false);
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{investStep === 1 ? 'Cancel' : 'Back'}</span>
              </button>

              <div className="flex items-center gap-2">
                {(() => {
                  const maxStep = 6;
                  if (investStep < maxStep) {
                    const isNextDisabled =
                      (investStep === 1 && !investPartnerId) ||
                      (investStep === 2 && selectedInvestInventories.some(i => (Number(i.volume) || 0) <= 0 || (Number(i.investedAmount) || 0) <= 0)) ||
                      (investStep === 3 && (
                        (selectedInvestInventories.length === 0 && selectedInvestPackagings.length === 0) ||
                        selectedInvestPackagings.some(p => (Number(p.quantity) || 0) <= 0 || (Number(p.investedAmount) || 0) <= 0)
                      )) ||
                      (investStep === 4 && investSelectedFoodItemIds.length === 0);

                    return (
                      <button
                        type="button"
                        disabled={isNextDisabled}
                        onClick={() => {
                          // When moving into final Payment step, initialize total inputs if not set
                          if (investStep === 5) {
                            const defaultTotal = Math.round(
                              selectedInvestInventories.reduce((acc, i) => acc + (Number(i.investedAmount) || 0), 0) +
                              selectedInvestPackagings.reduce((acc, p) => acc + (Number(p.investedAmount) || 0), 0)
                            );
                            if (planTotalAmountInput <= 0) {
                              setPlanTotalAmountInput(defaultTotal);
                              setPlanAmountReceivedInput(defaultTotal);
                            }
                          }
                          setInvestStep((investStep + 1) as any);
                        }}
                        className="flex items-center gap-1.5 px-5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold rounded-xl text-xs transition cursor-pointer shadow-md shadow-yellow-500/10"
                      >
                        <span>Next Step</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    );
                  }

                  return (
                    <button
                      type="button"
                      disabled={isSubmittingInvestment}
                      onClick={handleFinalizeInventoryPackagingPlan}
                      className="flex items-center gap-2 px-6 py-2.5 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-black font-extrabold rounded-xl text-xs transition cursor-pointer shadow-lg shadow-yellow-500/20"
                    >
                      {isSubmittingInvestment ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Saving Plan...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-black" />
                          <span>Finish & Save Investment</span>
                        </>
                      )}
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          DRAWER / MODAL: VIEW PLAN DETAILS
      ========================================== */}
      {viewingPlanDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-2xl relative max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-zinc-900">
              <div className="min-w-0">
                <span className="text-[10px] px-2 py-0.5 rounded bg-yellow-400/10 text-yellow-400 font-bold uppercase tracking-wider inline-block">
                  Partner: {viewingPlanDetails.partnerName}
                </span>
                <h3 className="text-sm sm:text-base font-bold text-white mt-1 break-words">{viewingPlanDetails.planTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingPlanDetails(null)}
                className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                <div className="p-2 sm:p-3 bg-zinc-900 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] uppercase">Invested</span>
                  <span className="font-bold text-white font-mono text-xs sm:text-sm">
                    ₹{viewingPlanDetails.totalInvestment.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2 sm:p-3 bg-zinc-900 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] uppercase">Target Profit</span>
                  <span className="font-bold text-yellow-400 font-mono text-xs sm:text-sm">
                    ₹{viewingPlanDetails.targetProfit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2 sm:p-3 bg-zinc-900 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] uppercase">Days to Goal</span>
                  <span className="font-bold text-emerald-400 font-mono text-xs sm:text-sm">
                    ~{viewingPlanDetails.estimatedDays} Days
                  </span>
                </div>
              </div>

              {/* PLATFORM PAYOUT RECEIVED CARD WITH PLATFORM DROPDOWN */}
              {(() => {
                const orderInfo = planOrderStats[viewingPlanDetails.id] || { capturedOrders: [], totalKitchenRevenue: 0 };
                const allOrders = orderInfo.capturedOrders;

                // Extract all distinct platforms from captured orders and delivery apps
                const platformSet = new Set<string>();
                allOrders.forEach(o => {
                  if (o.platformName) platformSet.add(String(o.platformName).toUpperCase());
                });
                deliveryApps.forEach((da: any) => {
                  const n = String(da.name || da.appName || '').toUpperCase();
                  if (n) platformSet.add(n);
                });
                const platformList = Array.from(platformSet);

                // Filter orders by detailModalPlatformFilter
                const filteredOrders = detailModalPlatformFilter === 'all'
                  ? allOrders
                  : allOrders.filter(o => String(o.platformName).toUpperCase() === detailModalPlatformFilter.toUpperCase());

                const platformPayout = filteredOrders.reduce((sum, o) => sum + (o.matchedKitchenRevenue || 0), 0);
                const platformGross = filteredOrders.reduce((sum, o) => sum + (o.matchedItemGross || 0), 0);
                const platformCommission = filteredOrders.reduce((sum, o) => sum + (o.matchedItemCommission || 0), 0);
                const platformPlates = filteredOrders.reduce((sum, o) => sum + (o.matchedPlates || 0), 0);

                return (
                  <div className="p-4 bg-black border border-zinc-800 rounded-2xl space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-zinc-900">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-yellow-400 text-black flex items-center justify-center font-bold">
                          <Coins className="w-4 h-4 text-black" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                            Platform Payout Received
                          </h4>
                          <p className="text-xs text-zinc-400 font-mono">
                            Net platform settlement from live orders
                          </p>
                        </div>
                      </div>

                      {/* Platform Dropdown */}
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-400">Platform:</span>
                        <select
                          value={detailModalPlatformFilter}
                          onChange={e => setDetailModalPlatformFilter(e.target.value)}
                          className="bg-zinc-900 border border-zinc-800 text-xs text-yellow-400 font-bold rounded-lg px-2.5 py-1 focus:outline-none focus:border-yellow-400 cursor-pointer"
                        >
                          <option value="all" className="bg-zinc-950 text-white">All Platforms</option>
                          {platformList.map(p => (
                            <option key={p} value={p} className="bg-zinc-950 text-white">
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                      <div className="p-2.5 bg-zinc-950 rounded-xl border border-zinc-800">
                        <span className="text-zinc-500 block text-xs uppercase font-medium">Net Payout Received</span>
                        <span className="font-bold text-yellow-400 font-mono text-sm block mt-0.5">
                          ₹{Math.round(platformPayout).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2.5 bg-zinc-950 rounded-xl border border-zinc-800">
                        <span className="text-zinc-500 block text-xs uppercase font-medium">Gross Item Sales</span>
                        <span className="font-bold text-white font-mono text-sm block mt-0.5">
                          ₹{Math.round(platformGross).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2.5 bg-zinc-950 rounded-xl border border-zinc-800">
                        <span className="text-zinc-500 block text-xs uppercase font-medium">Commission Deducted</span>
                        <span className="font-bold text-zinc-400 font-mono text-sm block mt-0.5">
                          ₹{Math.round(platformCommission).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2.5 bg-zinc-950 rounded-xl border border-zinc-800">
                        <span className="text-zinc-500 block text-xs uppercase font-medium">Orders / Sold</span>
                        <span className="font-bold text-white font-mono text-sm block mt-0.5">
                          {filteredOrders.length} ord ({platformPlates} sold)
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Partner Payment & Extra Recorded Strip */}
              {(() => {
                const planExtra = (viewingPlanDetails.extraAmount !== undefined && viewingPlanDetails.extraAmount > 0)
                  ? viewingPlanDetails.extraAmount
                  : Math.max(0, (viewingPlanDetails.amountReceived ?? 0) - viewingPlanDetails.totalInvestment);
                const amtReceived = viewingPlanDetails.amountReceived ?? (viewingPlanDetails.totalInvestment + planExtra);

                return (
                  <div className="p-3.5 bg-black border border-zinc-800 rounded-2xl space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                      <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Partner Payment & Extra Amount Record</span>
                      </span>
                      {planExtra > 0 ? (
                        <span className="text-[11px] font-mono font-bold text-yellow-400 bg-yellow-400/10 border border-yellow-400/30 px-2 py-0.5 rounded">
                          EXTRA AMOUNT RECORDED
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded">
                          EXACT PAYMENT
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 text-center">
                      <div className="p-2 sm:p-2.5 bg-zinc-950 border border-zinc-800 rounded-xl">
                        <span className="text-zinc-500 uppercase text-[10px] block font-mono">Plan Total</span>
                        <span className="font-bold text-white font-mono text-xs sm:text-sm mt-0.5 block">
                          ₹{viewingPlanDetails.totalInvestment.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5 bg-zinc-950 border border-zinc-800 rounded-xl">
                        <span className="text-zinc-500 uppercase text-[10px] block font-mono">Total Received</span>
                        <span className="font-bold text-yellow-400 font-mono text-xs sm:text-sm mt-0.5 block">
                          ₹{amtReceived.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5 bg-zinc-950 border border-zinc-800 rounded-xl">
                        <span className="text-zinc-500 uppercase text-[10px] block font-mono">Extra Received</span>
                        <span className={`font-bold font-mono text-xs sm:text-sm mt-0.5 block ${planExtra > 0 ? 'text-yellow-400' : 'text-zinc-500'}`}>
                          {planExtra > 0 ? `+₹${planExtra.toLocaleString('en-IN')}` : '₹0'}
                        </span>
                      </div>
                    </div>
                    {planExtra > 0 && (
                      <p className="text-[11px] text-yellow-400 font-mono pt-1.5 border-t border-zinc-900 flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5 flex-shrink-0 text-yellow-400" />
                        <span>Partner gave ₹{planExtra.toLocaleString('en-IN')} more than the investment plan. This extra amount is safely recorded as surplus credit.</span>
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Dishes & Variants Included */}
              {viewingPlanDetails.selectedItemNames && viewingPlanDetails.selectedItemNames.length > 0 && (
                <div className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-1.5">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                    Funded Items & Variants:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingPlanDetails.selectedItemNames.map(name => (
                      <span key={name} className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 text-xs font-medium">
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* DB Status */}
              <div className="p-3 bg-zinc-900/40 border border-zinc-800 rounded-xl grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-zinc-500 text-[10px] uppercase block font-semibold">Inventory DB Status</span>
                  <span className="font-medium text-white flex items-center gap-1 mt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    {viewingPlanDetails.inventoryAlreadyInDb ? `Verified in DB (${viewingPlanDetails.inventoryAddedDate})` : 'Stock Added directly'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[10px] uppercase block font-semibold">Packaging DB Status</span>
                  <span className="font-medium text-white flex items-center gap-1 mt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                    {viewingPlanDetails.packagingAlreadyInDb ? `Verified in DB (${viewingPlanDetails.packagingAddedDate})` : 'Packaging Added directly'}
                  </span>
                </div>
              </div>

              {/* Ingredients Breakdown with Order Consumption */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white uppercase tracking-wider text-[11px] block">
                    Funded Inventories & Remaining Volume
                  </span>
                  <span className="text-xs text-yellow-400 font-mono">
                    Auto-Deducted from Orders
                  </span>
                </div>
                <div className="border border-zinc-900 rounded-xl overflow-hidden bg-zinc-950">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900/60 text-zinc-400 font-semibold border-b border-zinc-900 text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2 px-3">Item</th>
                        <th className="py-2 px-3 text-center">Funded Volume</th>
                        <th className="py-2 px-3 text-center">Used (Orders)</th>
                        <th className="py-2 px-3 text-center">Remaining</th>
                        <th className="py-2 px-3 text-right">Funded Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 font-mono">
                      {(() => {
                        const invBreakdown = getPlanInventoryBreakdown(viewingPlanDetails);
                        if (invBreakdown.length === 0) {
                          return (
                            <tr>
                              <td colSpan={5} className="py-3 px-3 text-zinc-500 text-center font-sans">
                                No inventory items funded in this plan
                              </td>
                            </tr>
                          );
                        }
                        return invBreakdown.map((inv: any) => (
                          <tr key={inv.id}>
                            <td className="py-2 px-3 text-white font-sans">{inv.name}</td>
                            <td className="py-2 px-3 text-zinc-400 text-center">{inv.fundedVolume} {inv.unit}</td>
                            <td className="py-2 px-3 text-zinc-400 text-center">{inv.consumedVolume} {inv.unit}</td>
                            <td className={`py-2 px-3 text-center font-bold ${inv.remainingVolume > 0 ? 'text-yellow-400' : 'text-zinc-500'}`}>
                              {inv.remainingVolume} {inv.unit}
                            </td>
                            <td className="py-2 px-3 text-white font-bold text-right">
                              ₹{(inv.totalEstimatedCost || 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Packaging Breakdown with Order Consumption */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white uppercase tracking-wider text-[11px] block">
                    Packaging Materials & Remaining Stock
                  </span>
                  <span className="text-xs text-yellow-400 font-mono">
                    Auto-Deducted from Orders
                  </span>
                </div>
                <div className="border border-zinc-900 rounded-xl overflow-hidden bg-zinc-950">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900/60 text-zinc-400 font-semibold border-b border-zinc-900 text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2 px-3">Container / Item</th>
                        <th className="py-2 px-3 text-center">Funded</th>
                        <th className="py-2 px-3 text-center">Used (Orders)</th>
                        <th className="py-2 px-3 text-center">Remaining</th>
                        <th className="py-2 px-3 text-right">Funded Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 font-mono">
                      {(() => {
                        const breakdown = getPlanPackagingBreakdown(viewingPlanDetails);
                        if (breakdown.length === 0) {
                          return (
                            <tr>
                              <td colSpan={5} className="py-3 px-3 text-zinc-500 text-center font-sans">
                                No packaging items funded in this plan
                              </td>
                            </tr>
                          );
                        }
                        return breakdown.map((pkg: any) => (
                          <tr key={pkg.id}>
                            <td className="py-2 px-3 text-white font-sans">{pkg.name}</td>
                            <td className="py-2 px-3 text-zinc-400 text-center">{pkg.fundedQuantity} {pkg.unit}</td>
                            <td className="py-2 px-3 text-zinc-400 text-center">{pkg.consumedQuantity}</td>
                            <td className={`py-2 px-3 text-center font-bold ${pkg.remainingQuantity > 0 ? 'text-yellow-400' : 'text-zinc-500'}`}>
                              {pkg.remainingQuantity} {pkg.unit}
                            </td>
                            <td className="py-2 px-3 text-white font-bold text-right">
                              ₹{(viewingPlanDetails.packagings?.find(p => p.packagingItemId === pkg.id || p.name === pkg.name)?.totalEstimatedCost || pkg.totalEstimatedCost || 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-900 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingPlanDetails(null)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: EDIT INVESTMENT PLAN
      ========================================== */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-yellow-400" />
                <h3 className="text-sm font-bold text-white">Edit Investment Plan</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlanEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-xs">
                  Plan Title *
                </label>
                <input
                  type="text"
                  required
                  value={editPlanTitle}
                  onChange={e => setEditPlanTitle(e.target.value)}
                  className="w-full bg-black border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-xs">
                  Status *
                </label>
                <select
                  value={editPlanStatus}
                  onChange={e => setEditPlanStatus(e.target.value as any)}
                  className="w-full bg-black border border-zinc-800 text-yellow-400 font-bold rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400 cursor-pointer"
                >
                  <option value="ONGOING">Ongoing</option>
                  <option value="ACTIVE">Ongoing (Active)</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PAUSED">Paused</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-xs">
                    Total Plan Investment (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editPlanTotalInvestment}
                    onChange={e => setEditPlanTotalInvestment(Number(e.target.value) || 0)}
                    className="w-full bg-black border border-zinc-800 text-white font-mono rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-yellow-400 mb-1 uppercase tracking-wider text-xs">
                    Amount Received from Partner (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editPlanAmountReceived}
                    onChange={e => setEditPlanAmountReceived(Number(e.target.value) || 0)}
                    className="w-full bg-black border border-yellow-400/50 text-yellow-400 font-mono font-bold rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-400 mb-1 uppercase tracking-wider text-xs">
                    Extra Amount (₹)
                  </label>
                  <div className="w-full bg-zinc-950 border border-zinc-800 text-yellow-400 font-mono font-bold rounded-xl px-3 py-2 text-xs flex items-center justify-between min-h-[38px]">
                    <span>
                      {editPlanAmountReceived > editPlanTotalInvestment
                        ? `+₹${(editPlanAmountReceived - editPlanTotalInvestment).toLocaleString('en-IN')}`
                        : '₹0'}
                    </span>
                    {editPlanAmountReceived > editPlanTotalInvestment && (
                      <span className="text-[10px] bg-yellow-400/10 text-yellow-400 px-1.5 py-0.5 rounded border border-yellow-400/20 uppercase font-sans">
                        Surplus
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Extra Amount Received in Edit Modal */}
              {(() => {
                const liveExtra = Math.max(0, editPlanAmountReceived - editPlanTotalInvestment);

                if (liveExtra > 0) {
                  return (
                    <div className="p-3 rounded-xl bg-black border border-yellow-400/40 space-y-1 animate-fade-in">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Coins className="w-3.5 h-3.5 text-yellow-400" />
                          <span>Extra Amount Given by Partner (Surplus)</span>
                        </span>
                        <span className="font-bold text-yellow-400 font-mono text-sm">
                          +₹{liveExtra.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 font-mono">
                        Partner has given ₹{liveExtra.toLocaleString('en-IN')} more than the investment plan. This extra amount is recorded in DB as extra_amount (partner credit/advance).
                      </p>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Auto-Calculated Inventories & Packaging Stocks Breakdown */}
              {(() => {
                const invBreakdown = getPlanInventoryBreakdown(editingPlan);
                const pkgBreakdown = getPlanPackagingBreakdown(editingPlan);

                return (
                  <div className="space-y-3.5 pt-1 border-t border-zinc-900">
                    {/* Inventories Section */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block font-semibold text-zinc-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                          <Box className="w-3.5 h-3.5 text-yellow-400" />
                          <span>Funded Inventories Breakdown ({invBreakdown.length})</span>
                        </label>
                        <span className="text-[11px] font-mono text-yellow-400">
                          Auto-Calculated from Orders
                        </span>
                      </div>
                      {invBreakdown.length === 0 ? (
                        <div className="p-2.5 bg-black border border-zinc-800 rounded-xl text-zinc-400 text-xs">
                          No inventory items funded in this plan.
                        </div>
                      ) : (
                        <div className="p-3 bg-black border border-zinc-800 rounded-xl space-y-2">
                          <div className="grid grid-cols-12 text-[11px] font-bold uppercase tracking-wider text-zinc-400 pb-1.5 border-b border-zinc-900">
                            <span className="col-span-5">Inventory Item</span>
                            <span className="col-span-2 text-center">Funded</span>
                            <span className="col-span-2 text-center">Used</span>
                            <span className="col-span-3 text-right">Remaining</span>
                          </div>
                          <div className="space-y-1.5 divide-y divide-zinc-900/60">
                            {invBreakdown.map((inv: any) => (
                              <div key={inv.id} className="grid grid-cols-12 items-center text-xs pt-1.5 first:pt-0 font-mono">
                                <span className="col-span-5 font-sans font-semibold text-white truncate pr-1">
                                  {inv.name}
                                </span>
                                <span className="col-span-2 text-center text-zinc-400">
                                  {inv.fundedVolume} {inv.unit}
                                </span>
                                <span className="col-span-2 text-center text-zinc-400">
                                  {inv.consumedVolume} {inv.unit}
                                </span>
                                <span className={`col-span-3 text-right font-bold ${inv.remainingVolume > 0 ? 'text-yellow-400' : 'text-zinc-500'}`}>
                                  {inv.remainingVolume} {inv.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Packaging Section */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block font-semibold text-zinc-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-yellow-400" />
                          <span>Funded Packaging Breakdown ({pkgBreakdown.length})</span>
                        </label>
                        <span className="text-[11px] font-mono text-yellow-400">
                          Live Order Deduction
                        </span>
                      </div>
                      {pkgBreakdown.length === 0 ? (
                        <div className="p-2.5 bg-black border border-zinc-800 rounded-xl text-zinc-400 text-xs">
                          No packaging items funded in this plan.
                        </div>
                      ) : (
                        <div className="p-3 bg-black border border-zinc-800 rounded-xl space-y-2">
                          <div className="grid grid-cols-12 text-[11px] font-bold uppercase tracking-wider text-zinc-400 pb-1.5 border-b border-zinc-900">
                            <span className="col-span-5">Packaging Item</span>
                            <span className="col-span-2 text-center">Funded</span>
                            <span className="col-span-2 text-center">Used</span>
                            <span className="col-span-3 text-right">Remaining</span>
                          </div>
                          <div className="space-y-1.5 divide-y divide-zinc-900/60">
                            {pkgBreakdown.map((pkg: any) => (
                              <div key={pkg.id} className="grid grid-cols-12 items-center text-xs pt-1.5 first:pt-0 font-mono">
                                <span className="col-span-5 font-sans font-semibold text-white truncate pr-1">
                                  {pkg.name}
                                </span>
                                <span className="col-span-2 text-center text-zinc-400">
                                  {pkg.fundedQuantity} {pkg.unit}
                                </span>
                                <span className="col-span-2 text-center text-zinc-400">
                                  {pkg.consumedQuantity}
                                </span>
                                <span className={`col-span-3 text-right font-bold ${pkg.remainingQuantity > 0 ? 'text-yellow-400' : 'text-zinc-500'}`}>
                                  {pkg.remainingQuantity} {pkg.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                          <p className="text-[11px] text-zinc-400 pt-1 border-t border-zinc-900">
                            {editPlanStatus === 'COMPLETED'
                              ? `Plan is completed. These remaining packaging units will be carried forward to ${editingPlan.partnerName}'s next plan.`
                              : `Remaining units are automatically deducted when orders arrive.`}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPlanEdit}
                  className="px-5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-black font-bold rounded-xl text-xs transition cursor-pointer shadow-md shadow-yellow-500/20"
                >
                  {isSubmittingPlanEdit ? 'Saving Changes...' : 'Save Plan Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: RELATED ORDERS & KITCHEN REVENUE SPLIT
      ========================================== */}
      {viewingPlanOrders && (() => {
        const orderInfo = planOrderStats[viewingPlanOrders.id] || {
          capturedOrders: [],
          totalKitchenRevenue: 0,
          totalMatchedGross: 0,
          totalMatchedCommission: 0,
          totalMatchedPlates: 0,
          remainingToRecover: viewingPlanOrders.totalInvestment,
          profitAmount: 0,
          isInProfit: false,
          loaderPercent: 0
        };
        const createdDateLabel = viewingPlanOrders.createdAt
          ? new Date(viewingPlanOrders.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
          : 'N/A';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-4xl p-5 md:p-6 space-y-5 shadow-2xl relative max-h-[90vh] flex flex-col">
              {/* Header */}
              <div className="flex items-start justify-between pb-3 border-b border-zinc-900 flex-shrink-0">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-yellow-400/10 text-yellow-400 font-bold uppercase tracking-wider">
                      Partner: {viewingPlanOrders.partnerName}
                    </span>
                    <span className="text-[11px] text-zinc-400 font-mono flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-yellow-400/80" />
                      Created: {createdDateLabel}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-yellow-400" />
                    <span>Captured Orders & Food-Item Kitchen Revenue — {viewingPlanOrders.planTitle}</span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingPlanOrders(null)}
                  className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Summary Strip + Loader */}
              <div className="space-y-3 flex-shrink-0">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-3 bg-zinc-900/70 rounded-xl border border-zinc-800">
                    <span className="text-zinc-500 block text-[10px] uppercase">Partner Invested</span>
                    <span className="font-bold text-white font-mono text-sm">
                      ₹{viewingPlanOrders.totalInvestment.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-3 bg-zinc-900/70 rounded-xl border border-zinc-800">
                    <span className="text-zinc-500 block text-[10px] uppercase">Item Kitchen Revenue</span>
                    <span className={`font-bold font-mono text-sm ${
                      orderInfo.isInProfit ? 'text-emerald-400' : orderInfo.totalKitchenRevenue > 0 ? 'text-rose-400' : 'text-zinc-400'
                    }`}>
                      ₹{Math.round(orderInfo.totalKitchenRevenue).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-zinc-500 block">
                      After ₹{Math.round(orderInfo.totalMatchedCommission).toLocaleString('en-IN')} platform comm.
                    </span>
                  </div>
                  <div className="p-3 bg-zinc-900/70 rounded-xl border border-zinc-800">
                    <span className="text-zinc-500 block text-[10px] uppercase">
                      {orderInfo.isInProfit ? 'Partner Profit' : 'Remaining to Recover'}
                    </span>
                    <span className={`font-bold font-mono text-sm ${orderInfo.isInProfit ? 'text-emerald-400' : 'text-yellow-400'}`}>
                      {orderInfo.isInProfit
                        ? `+₹${Math.round(orderInfo.profitAmount).toLocaleString('en-IN')}`
                        : `₹${Math.round(orderInfo.remainingToRecover).toLocaleString('en-IN')}`}
                    </span>
                  </div>
                  <div className="p-3 bg-zinc-900/70 rounded-xl border border-zinc-800">
                    <span className="text-zinc-500 block text-[10px] uppercase">Captured Orders</span>
                    <span className="font-bold text-white font-mono text-sm">
                      {orderInfo.capturedOrders.length} ({orderInfo.totalMatchedPlates} Plates)
                    </span>
                  </div>
                </div>

                {/* Horizontal Loader inside Modal */}
                <div className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-zinc-400">₹0</span>
                    <span className={`font-bold ${
                      orderInfo.totalKitchenRevenue <= 0
                        ? 'text-zinc-400'
                        : orderInfo.isInProfit
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                    }`}>
                      {orderInfo.totalKitchenRevenue <= 0
                        ? '0% — No matching item orders since plan creation'
                        : orderInfo.isInProfit
                          ? `100%+ GREEN PROFIT — ₹${Math.round(orderInfo.totalKitchenRevenue).toLocaleString('en-IN')} (Profit +₹${Math.round(orderInfo.profitAmount).toLocaleString('en-IN')})`
                          : `${orderInfo.loaderPercent}% RECOVERING — ₹${Math.round(orderInfo.totalKitchenRevenue).toLocaleString('en-IN')} / ₹${viewingPlanOrders.totalInvestment.toLocaleString('en-IN')}`}
                    </span>
                    <span className="text-zinc-400">₹{viewingPlanOrders.totalInvestment.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="w-full h-3 bg-zinc-950 border border-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        orderInfo.totalKitchenRevenue <= 0
                          ? 'w-0'
                          : orderInfo.isInProfit
                            ? 'bg-gradient-to-r from-emerald-500 to-green-400'
                            : 'bg-gradient-to-r from-red-600 to-rose-500'
                      }`}
                      style={{
                        width: `${orderInfo.totalKitchenRevenue <= 0 ? 0 : orderInfo.isInProfit ? 100 : Math.max(4, orderInfo.loaderPercent)}%`
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Orders Table / List */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 text-xs">
                {orderInfo.capturedOrders.length === 0 ? (
                  <div className="p-10 text-center border border-dashed border-zinc-800 rounded-2xl bg-zinc-900/30">
                    <Receipt className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
                    <p className="text-sm font-bold text-white">No Related Orders Captured Yet</p>
                    <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
                      When an order is placed on or after {createdDateLabel} containing any covered food item/variant, only that food item's kitchen revenue (after platform commission) will appear here.
                    </p>
                  </div>
                ) : (
                  [...orderInfo.capturedOrders].reverse().map(ord => {
                    const ordDateStr = ord.createdAt
                      ? new Date(ord.createdAt.includes(' ') && !ord.createdAt.includes('T') ? ord.createdAt.replace(' ', 'T') : ord.createdAt)
                          .toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                      : 'N/A';

                    return (
                      <div
                        key={ord.orderId || ord.orderNumber}
                        className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-white text-xs">{ord.orderNumber}</span>
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-yellow-400 font-semibold text-[10px] uppercase">
                              {ord.platformName} ({ord.commissionRate}% Comm.)
                            </span>
                            <span className="text-[11px] text-zinc-500 font-mono">{ordDateStr}</span>
                            {ord.otherItemsCount > 0 && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                Excludes {ord.otherItemsCount} other non-invested item(s)
                              </span>
                            )}
                          </div>

                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                            ord.runningStatus === 'profit'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}>
                            Running Total: ₹{Math.round(ord.runningKitchenRevenue).toLocaleString('en-IN')} / ₹{viewingPlanOrders.totalInvestment.toLocaleString('en-IN')}
                          </span>
                        </div>

                        {/* Matched Items inside Order */}
                        <div className="space-y-1">
                          {ord.matchedItems.map((mi, idx) => (
                            <div key={`${mi.foodItemId}-${idx}`} className="flex items-center justify-between text-[11px] bg-zinc-950/70 px-2.5 py-1.5 rounded-lg border border-zinc-800/70">
                              <span className="text-zinc-200 font-medium">
                                {mi.foodItemName}{mi.variantName ? ` (${mi.variantName})` : ''} × {mi.quantity}
                              </span>
                              <div className="flex items-center gap-3 font-mono">
                                <span className="text-zinc-500">Gross: ₹{Math.round(mi.grossAmount)}</span>
                                <span className="text-amber-400">Comm: -₹{Math.round(mi.commissionAmount)}</span>
                                <span className="text-emerald-400 font-bold">Item Kitchen Rev: ₹{Math.round(mi.kitchenRevenue)}</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Order Split Breakdown */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-900">
                            <span className="text-zinc-500 block text-[10px]">Full Order Kitchen Rev</span>
                            <span className="font-mono font-semibold text-zinc-400">₹{Math.round(ord.fullOrderKitchenRevenue).toLocaleString('en-IN')}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-900">
                            <span className="text-zinc-500 block text-[10px]">Matched Item Kitchen Rev</span>
                            <span className="font-mono font-bold text-white">₹{Math.round(ord.matchedKitchenRevenue).toLocaleString('en-IN')}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-900">
                            <span className="text-zinc-500 block text-[10px]">Partner Invested Pool</span>
                            <span className="font-mono font-semibold text-yellow-400">₹{viewingPlanOrders.totalInvestment.toLocaleString('en-IN')}</span>
                          </div>
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-900">
                            <span className="text-zinc-500 block text-[10px]">Partner Gets From Order</span>
                            <span className={`font-mono font-bold ${ord.runningStatus === 'profit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                              ₹{Math.round(ord.matchedKitchenRevenue).toLocaleString('en-IN')} ({ord.runningStatus === 'profit' ? 'Profit/Recovery' : 'Capital Recovery'})
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-3 border-t border-zinc-900 flex justify-end flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingPlanOrders(null)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Close Orders View
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==========================================
          MODAL: ADD INVENTORY ITEM (MATCHING INVENTORY.TSX)
      ========================================== */}
      {isAddInventoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-yellow-400" />
                Add New Inventory Item
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsAddInventoryModalOpen(false);
                  setInvIsAddingCustomCategory(false);
                  setInvIsAddingCustomItem(false);
                  setInvFormHasExpiry(false);
                  setInvFormExpiryDate('');
                }}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddInventorySubmit} className="space-y-4 pt-1 text-xs">
              {/* Custom Date Checkbox */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="inv-custom-date"
                    checked={invFormUseCustomDate}
                    onChange={(e) => setInvFormUseCustomDate(e.target.checked)}
                    className="w-4 h-4 rounded bg-zinc-900 border-zinc-800 text-yellow-400 focus:ring-yellow-400/50 cursor-pointer accent-yellow-400"
                  />
                  <label htmlFor="inv-custom-date" className="font-semibold text-zinc-400 uppercase tracking-wider cursor-pointer select-none">
                    Custom Date
                  </label>
                </div>
                {invFormUseCustomDate && (
                  <input
                    type="date"
                    value={invFormCustomDate}
                    onChange={(e) => setInvFormCustomDate(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400 font-mono"
                  />
                )}
              </div>

              {/* Category Select / Custom Input */}
              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-400 uppercase tracking-wider">
                  Category <span className="text-yellow-400">*</span>
                </label>
                {!invIsAddingCustomCategory ? (
                  <div className="relative">
                    <select
                      value={invFormCategory}
                      onChange={(e) => {
                        if (e.target.value === 'ADD_NEW') {
                          setInvIsAddingCustomCategory(true);
                          setInvCustomCategoryInput('');
                        } else {
                          setInvFormCategory(e.target.value);
                          setInvFormItemName('');
                        }
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 pr-10 text-xs focus:outline-none focus:border-yellow-400 cursor-pointer appearance-none"
                    >
                      <option value="" disabled>-- Select Category --</option>
                      {dbCategoriesList.map((cat: string) => (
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
                      value={invCustomCategoryInput}
                      onChange={(e) => setInvCustomCategoryInput(e.target.value)}
                      className="flex-1 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddCategoryInModal}
                      className="px-3 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-xs cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInvIsAddingCustomCategory(false);
                        setInvFormCategory('');
                      }}
                      className="px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-xl text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Item Name Select / Custom Input */}
              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-400 uppercase tracking-wider">
                  Item Name <span className="text-yellow-400">*</span>
                </label>
                {!invIsAddingCustomItem ? (
                  <div className="relative">
                    <select
                      value={invFormItemName}
                      disabled={!invFormCategory}
                      onChange={(e) => {
                        if (e.target.value === 'ADD_NEW') {
                          setInvIsAddingCustomItem(true);
                          setInvCustomItemInput('');
                        } else {
                          setInvFormItemName(e.target.value);
                        }
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 pr-10 text-xs focus:outline-none focus:border-yellow-400 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed appearance-none"
                    >
                      <option value="" disabled>-- Select Item --</option>
                      {currentCategoryDbItems.map((item: string) => (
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
                      value={invCustomItemInput}
                      onChange={(e) => setInvCustomItemInput(e.target.value)}
                      className="flex-1 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddItemInModal}
                      className="px-3 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-xs cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInvIsAddingCustomItem(false);
                        setInvFormItemName('');
                      }}
                      className="px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 rounded-xl text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Unit size (textbox + dropdown) */}
              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-400 uppercase tracking-wider">
                  Unit Size <span className="text-yellow-400">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="e.g. 500 or 1"
                    className="w-1/2 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
                    value={invFormUnitValue}
                    onChange={(e) => setInvFormUnitValue(e.target.value)}
                    required
                  />
                  <select
                    value={invFormUnitType}
                    onChange={(e) => setInvFormUnitType(e.target.value)}
                    className="w-1/2 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400 cursor-pointer"
                  >
                    <option value="gm">gm</option>
                    <option value="kg">kg</option>
                    <option value="litre">litre</option>
                    <option value="ml">ml</option>
                    <option value="piece">piece</option>
                  </select>
                </div>
              </div>

              {/* Purchase Amount */}
              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-400 uppercase tracking-wider">
                  Purchase Amount (₹) <span className="text-yellow-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 150.00"
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-yellow-400"
                  value={invFormAmount}
                  onChange={(e) => setInvFormAmount(e.target.value)}
                  required
                />
              </div>

              {/* Product Expiry Date Checkbox & Date Picker */}
              <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={invFormHasExpiry}
                    onChange={(e) => {
                      setInvFormHasExpiry(e.target.checked);
                      if (!e.target.checked) setInvFormExpiryDate('');
                    }}
                    className="w-4 h-4 rounded border-zinc-700 bg-zinc-800 text-yellow-400 focus:ring-0 cursor-pointer accent-yellow-400"
                  />
                  <span className="font-semibold text-zinc-300">
                    Does this product have an expiry date?
                  </span>
                </label>

                {invFormHasExpiry && (
                  <div className="pt-1">
                    <input
                      type="date"
                      value={invFormExpiryDate}
                      onChange={(e) => setInvFormExpiryDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none font-medium cursor-pointer"
                      required={invFormHasExpiry}
                    />
                  </div>
                )}
              </div>

              {/* Upload Image */}
              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-400 uppercase tracking-wider">
                  Item Image (Optional)
                </label>
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-2 transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleInvImageChange}
                      className="hidden"
                    />
                  </label>
                  {invFormImage && (
                    <div className="relative w-10 h-10 border border-zinc-800 rounded-lg overflow-hidden flex-shrink-0 bg-zinc-900">
                      <img src={invFormImage} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setInvFormImage('');
                          setInvFormImageFile(null);
                        }}
                        className="absolute top-0 right-0 bg-red-600 hover:bg-red-700 text-white p-0.5 rounded-bl transition cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsAddInventoryModalOpen(false)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold rounded-xl text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingInventory}
                  className="px-5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-black font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  {isSubmittingInventory ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Inventory Item</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: ADD PACKAGING MATERIAL (MATCHING PACKAGING.TSX)
      ========================================== */}
      {isAddPackagingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-400/10 border border-purple-400/20 flex items-center justify-center text-purple-400">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-wide">Add Packaging Material</h3>
                  <p className="text-xs text-zinc-400">Register stock and upload purchase bill</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddPackagingModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1 hover:bg-zinc-900 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPackagingSubmit} className="space-y-4 text-xs">
              <div className="p-3 bg-zinc-900/60 border border-zinc-900 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pkgFormUseCustomDate}
                    onChange={(e) => setPkgFormUseCustomDate(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-700 bg-zinc-800 text-yellow-400 focus:ring-0 cursor-pointer accent-yellow-400"
                  />
                  <span className="font-semibold text-zinc-300">
                    Set Custom Purchase Date
                  </span>
                </label>
                {pkgFormUseCustomDate && (
                  <input
                    type="date"
                    value={pkgFormCustomDate}
                    onChange={(e) => setPkgFormCustomDate(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none font-medium"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-300 uppercase tracking-wider">
                  Select Container <span className="text-yellow-400">*</span>
                </label>
                {!pkgIsAddingCustomContainer ? (
                  <div className="relative">
                    <select
                      value={pkgFormContainer}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__ADD_NEW__') {
                          setPkgIsAddingCustomContainer(true);
                          setPkgCustomContainerInput('');
                        } else {
                          setPkgFormContainer(val);
                          const matched = packagingOptions.find(p => p.name.toLowerCase() === val.toLowerCase());
                          if (matched) {
                            setPkgFormUnitType(matched.unitType || 'Piece');
                          }
                        }
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3.5 py-2.5 pr-10 text-xs focus:outline-none cursor-pointer appearance-none"
                    >
                      <option value="" disabled>-- Select existing container --</option>
                      {packagingOptions.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name} ({item.currentStock || 0} {item.unitType} in stock)
                        </option>
                      ))}
                      <option value="__ADD_NEW__" className="text-yellow-400 font-bold bg-zinc-950">
                        + Add new container name...
                      </option>
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. 500ml Round Container..."
                      value={pkgCustomContainerInput}
                      onChange={(e) => setPkgCustomContainerInput(e.target.value)}
                      className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3.5 py-2 text-xs focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPkgIsAddingCustomContainer(false);
                        setPkgCustomContainerInput('');
                        setPkgFormContainer('');
                      }}
                      className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs font-semibold border border-zinc-800 transition cursor-pointer"
                    >
                      Select Existing
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-bold text-zinc-300 uppercase tracking-wider">
                    Purchased Count <span className="text-yellow-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="e.g. 100"
                    value={pkgFormUnitSize}
                    onChange={(e) => setPkgFormUnitSize(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-zinc-300 uppercase tracking-wider">
                    Unit Type
                  </label>
                  <select
                    value={pkgFormUnitType}
                    onChange={(e) => setPkgFormUnitType(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="Piece">Piece</option>
                    <option value="Box">Box</option>
                    <option value="Kg">Kg</option>
                    <option value="Gm">Gm</option>
                    <option value="ML">ML</option>
                    <option value="Litre">Litre</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-bold text-zinc-300 uppercase tracking-wider">
                    Total Price (₹) <span className="text-yellow-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="e.g. 500"
                    value={pkgFormTotalPrice}
                    onChange={(e) => setPkgFormTotalPrice(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-zinc-300 uppercase tracking-wider">
                    Price Per Piece
                  </label>
                  <div className="w-full bg-zinc-900/60 border border-zinc-800 text-yellow-400 rounded-xl px-3 py-2 text-xs font-mono font-bold flex items-center">
                    ₹{pkgFormUnitSize && parseFloat(pkgFormUnitSize) > 0 && pkgFormTotalPrice
                      ? (parseFloat(pkgFormTotalPrice) / parseFloat(pkgFormUnitSize)).toFixed(2)
                      : '0.00'} / {pkgFormUnitType}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-300 uppercase tracking-wider">
                  Upload Bill (Optional)
                </label>
                <div className="flex items-center gap-3">
                  <label className="flex-1 border-2 border-dashed border-zinc-800 hover:border-purple-400/50 rounded-xl p-3 flex flex-col items-center justify-center gap-1 cursor-pointer bg-zinc-900/40 hover:bg-zinc-900/80 transition">
                    <Upload className="w-4 h-4 text-zinc-400" />
                    <span className="text-xs font-semibold text-zinc-300">
                      {pkgFormImageFile ? pkgFormImageFile.name : 'Select bill photo / receipt'}
                    </span>
                    <span className="text-[10px] text-zinc-500">PNG, JPG, WEBP up to 5MB</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePkgImageChange}
                      className="hidden"
                    />
                  </label>

                  {pkgFormImagePreview && (
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 flex-shrink-0">
                      <img src={pkgFormImagePreview} alt="Bill Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setPkgFormImageFile(null);
                          setPkgFormImagePreview('');
                        }}
                        className="absolute top-0.5 right-0.5 bg-black/80 text-white rounded-full p-0.5 hover:bg-red-500 transition cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsAddPackagingModalOpen(false)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-semibold rounded-xl text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPackaging}
                  className="px-5 py-2 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSubmittingPackaging ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Packaging</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: PAY TO PARTNER (PAYOUT-RECEIVED ORDERS)
      ========================================== */}
      {payingPartnerPlan && (() => {
        const planStats = planPartnerPayoutStats[payingPartnerPlan.id] || {
          receivedOrders: [],
          pendingOrders: [],
          receivedOrderPayout: 0,
          pendingOrderPayout: 0,
          payments: [],
          totalPaidToPartner: 0,
          remainingToPayPartner: 0
        };
        const foodOnlyTitle = getPlanFoodOnlyName(payingPartnerPlan);
        const selectedOrderObj = paySelectedOrderId
          ? planStats.receivedOrders.find(o => Number(o.orderId) === Number(paySelectedOrderId))
          : null;
        const enteredAmount = parseFloat(payAmountInput);
        const hasReceivedPayouts = planStats.receivedOrders.length > 0 && planStats.receivedOrderPayout > 0;
        const canSubmitPay = hasReceivedPayouts && !isNaN(enteredAmount) && enteredAmount > 0 && !isSubmittingPartnerPayment;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-2xl p-4 sm:p-5 md:p-6 space-y-4 sm:space-y-5 shadow-2xl relative my-auto max-h-[94vh] flex flex-col">
              {/* Header */}
              <div className="flex items-start justify-between pb-3 border-b border-zinc-900 flex-shrink-0">
                <div className="min-w-0 pr-3">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="text-[11px] px-2 py-0.5 rounded-lg bg-black text-yellow-400 border border-zinc-800 font-bold uppercase tracking-wider">
                      Partner: {payingPartnerPlan.partnerName}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono font-bold">
                      {planStats.receivedOrders.length} Payout-Received Order{planStats.receivedOrders.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {showPayHistoryView ? (
                      <History className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                    ) : (
                      <Wallet className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                    )}
                    <span className="truncate">
                      {showPayHistoryView
                        ? `Payment History — ${foodOnlyTitle}`
                        : `Pay to Partner — ${foodOnlyTitle}`}
                    </span>
                  </h3>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {/* History Icon Button (Toggle Partner Payment History) */}
                  <button
                    type="button"
                    onClick={() => setShowPayHistoryView(prev => !prev)}
                    title={showPayHistoryView ? 'Back to Pay to Partner' : 'View Partner Payment History & Dates'}
                    className={`relative p-2 rounded-xl border transition cursor-pointer ${
                      showPayHistoryView
                        ? 'bg-yellow-400 text-black border-yellow-400'
                        : 'bg-black hover:bg-zinc-900 border-zinc-800 hover:border-yellow-400 text-yellow-400'
                    }`}
                  >
                    <History className="w-4 h-4" />
                    {planStats.payments.length > 0 && (
                      <span
                        className={`absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center font-mono ${
                          showPayHistoryView
                            ? 'bg-black text-yellow-400 border border-yellow-400'
                            : 'bg-yellow-400 text-black'
                        }`}
                      >
                        {planStats.payments.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPayHistoryView(false);
                      setPayingPartnerPlan(null);
                    }}
                    className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
                {/* Summary 3-Card Row */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                  <div className="p-2 sm:p-3 rounded-xl bg-black border border-zinc-800 min-w-0">
                    <span className="text-[10px] sm:text-[11px] text-zinc-400 block font-medium truncate">Order Amt</span>
                    <span className="text-xs sm:text-base font-bold text-white font-mono block truncate">
                      ₹{Math.round(planStats.receivedOrderPayout).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-2 sm:p-3 rounded-xl bg-black border border-zinc-800 min-w-0">
                    <span className="text-[10px] sm:text-[11px] text-zinc-400 block font-medium truncate">Paid</span>
                    <span className="text-xs sm:text-base font-bold text-emerald-400 font-mono block truncate">
                      ₹{Math.round(planStats.totalPaidToPartner).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-2 sm:p-3 rounded-xl bg-black border border-zinc-800 min-w-0">
                    <span className="text-[10px] sm:text-[11px] text-zinc-400 block font-medium truncate">Remaining</span>
                    <span className={`text-xs sm:text-base font-bold font-mono block truncate ${planStats.remainingToPayPartner > 0 ? 'text-yellow-400' : 'text-emerald-400'}`}>
                      ₹{Math.round(planStats.remainingToPayPartner).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {showPayHistoryView ? (
                  /* ==========================================
                     PARTNER PAYMENT HISTORY VIEW (DATES & DETAILS)
                  ========================================== */
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-zinc-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Paid to Partner History ({planStats.payments.length})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPayHistoryView(false)}
                        className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-yellow-400 border border-zinc-800 font-semibold cursor-pointer transition"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Pay</span>
                      </button>
                    </div>

                    {planStats.payments.length === 0 ? (
                      <div className="p-8 rounded-xl bg-black border border-dashed border-zinc-800 text-center space-y-1.5">
                        <History className="w-7 h-7 text-zinc-600 mx-auto" />
                        <p className="text-xs font-bold text-zinc-300">No Payments Recorded Yet</p>
                        <p className="text-[11px] text-zinc-500 max-w-sm mx-auto">
                          When you pay {payingPartnerPlan.partnerName} from received payouts, the exact payment date, amount, and details will appear here.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                        {planStats.payments.map(pm => {
                          const parsedDate = pm.paidAt
                            ? new Date(pm.paidAt.includes(' ') && !pm.paidAt.includes('T') ? pm.paidAt.replace(' ', 'T') : pm.paidAt)
                            : null;
                          const dateOnlyLabel = parsedDate && !isNaN(parsedDate.getTime())
                            ? parsedDate.toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                              })
                            : 'N/A';
                          const timeOnlyLabel = parsedDate && !isNaN(parsedDate.getTime())
                            ? parsedDate.toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : '';
                          return (
                            <div
                              key={pm.id}
                              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black border border-zinc-800 hover:border-zinc-700 transition"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-mono font-bold text-emerald-400">
                                    ₹{pm.amountPaid.toLocaleString('en-IN')}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-yellow-400/10 text-yellow-400 border border-yellow-400/30 font-mono font-semibold">
                                    <Calendar className="w-3 h-3" />
                                    <span>Paid on {dateOnlyLabel}</span>
                                  </span>
                                  {timeOnlyLabel && (
                                    <span className="text-[10px] text-zinc-500 font-mono">{timeOnlyLabel}</span>
                                  )}
                                  {pm.orderNumber && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800 font-mono">
                                      Order {pm.orderNumber}
                                    </span>
                                  )}
                                </div>
                                {pm.notes && (
                                  <span className="text-[11px] text-zinc-400 block truncate">Note: {pm.notes}</span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeletePartnerPayment(pm)}
                                title="Remove Payment"
                                className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-900 border border-transparent hover:border-red-500/30 transition cursor-pointer flex-shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                {/* Orders Captured in Received Payouts */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-zinc-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Payout-Received Orders ({planStats.receivedOrders.length})</span>
                    </span>
                    {paySelectedOrderId && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaySelectedOrderId(null);
                          setPayAmountInput(planStats.remainingToPayPartner > 0 ? String(planStats.remainingToPayPartner) : '');
                        }}
                        className="text-[11px] text-yellow-400 hover:text-white underline cursor-pointer"
                      >
                        Clear order filter (Pay across all)
                      </button>
                    )}
                  </div>

                  {planStats.receivedOrders.length === 0 ? (
                    <div className="p-5 rounded-xl bg-black border border-dashed border-zinc-800 text-center space-y-1.5">
                      <Lock className="w-6 h-6 text-zinc-600 mx-auto" />
                      <p className="text-xs font-bold text-zinc-300">No Payout-Received Orders Yet</p>
                      <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                        Orders from this investment plan will appear here once they are captured in a received payout under the Payouts tab.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {planStats.receivedOrders.map(ord => {
                        const isSelected = Number(paySelectedOrderId) === Number(ord.orderId);
                        const payoutDateLabel = ord.payoutRecord?.payoutDate
                          ? new Date(ord.payoutRecord.payoutDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                          : '';
                        const ordDateLabel = ord.createdAt
                          ? new Date(ord.createdAt.includes(' ') && !ord.createdAt.includes('T') ? ord.createdAt.replace(' ', 'T') : ord.createdAt)
                              .toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                          : '';
                        return (
                          <div
                            key={ord.orderId}
                            onClick={() => {
                              if (isSelected) {
                                setPaySelectedOrderId(null);
                                setPayAmountInput(planStats.remainingToPayPartner > 0 ? String(planStats.remainingToPayPartner) : '');
                              } else {
                                setPaySelectedOrderId(Number(ord.orderId));
                                const fillVal = ord.remainingForOrder > 0
                                  ? ord.remainingForOrder
                                  : Math.round(ord.matchedKitchenRevenue * 100) / 100;
                                setPayAmountInput(String(fillVal));
                              }
                            }}
                            className={`p-3 rounded-xl border transition cursor-pointer ${
                              isSelected
                                ? 'bg-yellow-400/10 border-yellow-400'
                                : 'bg-black border-zinc-800 hover:border-zinc-700'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono font-bold text-white">{ord.orderNumber}</span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800 uppercase font-semibold">
                                    {ord.platformName}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono">
                                    Payout Recv{payoutDateLabel ? ` (${payoutDateLabel})` : ''}
                                  </span>
                                  {ordDateLabel && (
                                    <span className="text-[10px] text-zinc-500 font-mono">{ordDateLabel}</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-zinc-400 mt-1 truncate">
                                  {ord.matchedItems.map(mi => `${mi.foodItemName} ×${mi.quantity}`).join(', ')}
                                </div>
                              </div>

                              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1 flex-shrink-0 font-mono pt-1.5 sm:pt-0 border-t sm:border-t-0 border-zinc-900">
                                <div className="text-xs font-bold text-yellow-400">
                                  ₹{Math.round(ord.matchedKitchenRevenue).toLocaleString('en-IN')}
                                </div>
                                <div className="text-[10px] text-zinc-400">
                                  Paid: <span className="text-emerald-400">₹{Math.round(ord.paidForOrder).toLocaleString('en-IN')}</span>
                                  {' • '}
                                  Rem: <span className={ord.remainingForOrder > 0 ? 'text-yellow-400' : 'text-emerald-400'}>₹{Math.round(ord.remainingForOrder).toLocaleString('en-IN')}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Orders Pending Platform Payout (Read-Only Info) */}
                {planStats.pendingOrders.length > 0 && (
                  <div className="p-3 rounded-xl bg-black/60 border border-zinc-900 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Pending Platform Payout ({planStats.pendingOrders.length} order{planStats.pendingOrders.length > 1 ? 's' : ''})</span>
                      </span>
                      <span className="font-mono text-zinc-400">
                        ₹{Math.round(planStats.pendingOrderPayout).toLocaleString('en-IN')} awaiting payout
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {planStats.pendingOrders.map(ord => (
                        <span
                          key={ord.orderId}
                          className="text-[10px] px-2 py-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-500 font-mono"
                        >
                          {ord.orderNumber} ({ord.platformName}) — ₹{Math.round(ord.matchedKitchenRevenue).toLocaleString('en-IN')}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Enter Payment Form */}
                <form onSubmit={handleSubmitPartnerPayment} className="p-3.5 rounded-xl bg-black border border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <IndianRupee className="w-3.5 h-3.5 text-yellow-400" />
                      <span>
                        {selectedOrderObj
                          ? `Pay for Order ${selectedOrderObj.orderNumber} (Payout: ₹${Math.round(selectedOrderObj.matchedKitchenRevenue).toLocaleString('en-IN')})`
                          : 'Enter Amount to Pay Partner'}
                      </span>
                    </span>

                    {planStats.remainingToPayPartner > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetRem = selectedOrderObj && selectedOrderObj.remainingForOrder > 0
                            ? selectedOrderObj.remainingForOrder
                            : planStats.remainingToPayPartner;
                          setPayAmountInput(String(Math.round(targetRem * 100) / 100));
                        }}
                        className="text-[11px] px-2 py-0.5 rounded-lg bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-400 border border-yellow-400/30 font-mono font-bold cursor-pointer transition"
                      >
                        Fill Remaining: ₹{Math.round(
                          selectedOrderObj && selectedOrderObj.remainingForOrder > 0
                            ? selectedOrderObj.remainingForOrder
                            : planStats.remainingToPayPartner
                        ).toLocaleString('en-IN')}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider">
                        Amount to Pay (₹) *
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0.01"
                        placeholder={hasReceivedPayouts ? 'Enter amount...' : 'Waiting for payout...'}
                        disabled={!hasReceivedPayouts}
                        value={payAmountInput}
                        onChange={e => setPayAmountInput(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-sm font-mono font-bold focus:outline-none disabled:opacity-50"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider">
                        Payment Date
                      </label>
                      <input
                        type="date"
                        disabled={!hasReceivedPayouts}
                        value={payDateInput}
                        onChange={e => setPayDateInput(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs font-mono focus:outline-none disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-400 mb-1 uppercase tracking-wider">
                        Payment Note (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. UPI / GPay / Cash"
                        disabled={!hasReceivedPayouts}
                        value={payNotesInput}
                        onChange={e => setPayNotesInput(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {!isNaN(enteredAmount) && enteredAmount > planStats.remainingToPayPartner && planStats.remainingToPayPartner > 0 && (
                    <p className="text-[11px] text-amber-400 font-mono">
                      Note: Entered amount (₹{enteredAmount.toLocaleString('en-IN')}) exceeds remaining payout balance (₹{Math.round(planStats.remainingToPayPartner).toLocaleString('en-IN')}).
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPayHistoryView(false);
                        setPayingPartnerPlan(null);
                      }}
                      className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={!canSubmitPay}
                      className="px-5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                    >
                      {isSubmittingPartnerPayment ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Processing...</span>
                        </>
                      ) : (
                        <>
                          <IndianRupee className="w-3.5 h-3.5" />
                          <span>
                            {!isNaN(enteredAmount) && enteredAmount > 0
                              ? `Pay ₹${enteredAmount.toLocaleString('en-IN')}`
                              : 'Pay'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==========================================
          MODAL: CONFIRM STATUS CHANGE
      ========================================== */}
      {pendingStatusChange && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md p-5 md:p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-900">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 flex items-center justify-center flex-shrink-0">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Change Plan Status</h3>
                  <p className="text-[11px] text-zinc-400">
                    Partner: {pendingStatusChange.plan.partnerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingStatusChange(null)}
                disabled={isUpdatingPlanStatus}
                className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-zinc-200 leading-relaxed">
                Are you sure you want to change the status of{' '}
                <span className="font-bold text-white">{getPlanFoodOnlyName(pendingStatusChange.plan)}</span>?
              </p>

              <div className="flex items-center justify-center gap-3 p-3 rounded-xl bg-black border border-zinc-800 font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 font-bold">
                  {getPlanStatusLabel(pendingStatusChange.plan.status)}
                </span>
                <ArrowRight className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                <span
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    pendingStatusChange.targetStatus === 'COMPLETED'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/40'
                      : 'bg-yellow-400 text-black border-yellow-500'
                  }`}
                >
                  {getPlanStatusLabel(pendingStatusChange.targetStatus)}
                </span>
              </div>

              {pendingStatusChange.targetStatus === 'COMPLETED' && (
                <p className="text-[11px] text-zinc-400 bg-black/60 border border-zinc-900 rounded-xl p-2.5">
                  Marking this plan as <strong className="text-emerald-400">Completed</strong> will finalize it and stop new orders from being captured into this plan.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-900">
              <button
                type="button"
                disabled={isUpdatingPlanStatus}
                onClick={() => setPendingStatusChange(null)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUpdatingPlanStatus}
                onClick={handleConfirmPlanStatusChange}
                className="px-4 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-black font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                {isUpdatingPlanStatus ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Yes, Change Status</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: PARTNER TRANSACTIONS HISTORY (RECEIVED, PAID, EXTRA RECEIVED)
      ========================================== */}
      {viewingPartnerHistory && (() => {
        const partnerPlansList = plans.filter(p => String(p.partnerId) === String(viewingPartnerHistory.id));
        const partnerPlanIdSet = new Set(partnerPlansList.map(p => String(p.id)));

        type PartnerTxRow = {
          id: string;
          date: string;
          amount: number;
          status: 'RECEIVED' | 'PAID' | 'EXTRA_RECEIVED';
          statusLabel: 'Received' | 'Paid' | 'Extra Received';
        };

        const txRows: PartnerTxRow[] = [];

        // 1. Received & Extra Received from partner's investment plans
        partnerPlansList.forEach(p => {
          const totInv = Number(p.totalInvestment) || 0;
          const extra = (p.extraAmount !== undefined && p.extraAmount > 0)
            ? Number(p.extraAmount)
            : Math.max(0, (Number(p.amountReceived) || 0) - totInv);
          const baseReceived = p.amountReceived !== undefined && p.amountReceived !== null
            ? Math.max(0, Number(p.amountReceived) - extra)
            : totInv;

          if (baseReceived > 0) {
            txRows.push({
              id: `plan-recv-${p.id}`,
              date: p.createdAt || '',
              amount: Math.round(baseReceived * 100) / 100,
              status: 'RECEIVED',
              statusLabel: 'Received'
            });
          }

          if (extra > 0) {
            txRows.push({
              id: `plan-extra-${p.id}`,
              date: p.createdAt || '',
              amount: Math.round(extra * 100) / 100,
              status: 'EXTRA_RECEIVED',
              statusLabel: 'Extra Received'
            });
          }
        });

        // 2. Paid back to partner (from Pay to Partner payments only — no order amounts)
        partnerPayments.forEach(pm => {
          const belongsToPartner =
            String(pm.partnerId) === String(viewingPartnerHistory.id) ||
            partnerPlanIdSet.has(String(pm.planId));
          const amt = Number(pm.amountPaid) || 0;
          if (belongsToPartner && amt > 0) {
            txRows.push({
              id: `partner-paid-${pm.id}`,
              date: pm.paidAt || '',
              amount: Math.round(amt * 100) / 100,
              status: 'PAID',
              statusLabel: 'Paid'
            });
          }
        });

        // Sort newest first
        txRows.sort((a, b) => (parseDateMs(b.date) || 0) - (parseDateMs(a.date) || 0));

        const totalReceived = txRows
          .filter(t => t.status === 'RECEIVED')
          .reduce((sum, t) => sum + t.amount, 0);
        const totalPaid = txRows
          .filter(t => t.status === 'PAID')
          .reduce((sum, t) => sum + t.amount, 0);
        const totalExtraReceived = txRows
          .filter(t => t.status === 'EXTRA_RECEIVED')
          .reduce((sum, t) => sum + t.amount, 0);

        const filteredTxRows = partnerHistoryFilter === 'ALL'
          ? txRows
          : txRows.filter(t => t.status === partnerHistoryFilter);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-xl p-4 sm:p-5 md:p-6 space-y-4 shadow-2xl relative my-auto max-h-[92vh] flex flex-col">
              {/* Header */}
              <div className="flex items-start justify-between pb-3 border-b border-zinc-900 flex-shrink-0">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 flex items-center justify-center flex-shrink-0">
                    <History className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-white truncate">
                      {viewingPartnerHistory.name} — History
                    </h3>
                    <p className="text-[11px] text-zinc-400 font-mono">
                      {txRows.length} Transaction{txRows.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingPartnerHistory(null)}
                  className="text-zinc-500 hover:text-white p-1 rounded-lg transition cursor-pointer flex-shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 3 Summary Totals: Received, Paid, Extra Received */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 flex-shrink-0">
                <div className="p-2 sm:p-3 rounded-xl bg-black border border-zinc-800 min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 block font-medium truncate">Received</span>
                  <span className="text-xs sm:text-sm font-bold text-white font-mono block truncate">
                    ₹{Math.round(totalReceived).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2 sm:p-3 rounded-xl bg-black border border-zinc-800 min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 block font-medium truncate">Paid</span>
                  <span className="text-xs sm:text-sm font-bold text-emerald-400 font-mono block truncate">
                    ₹{Math.round(totalPaid).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2 sm:p-3 rounded-xl bg-black border border-zinc-800 min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 block font-medium truncate">Extra Recv</span>
                  <span className="text-xs sm:text-sm font-bold text-yellow-400 font-mono block truncate">
                    ₹{Math.round(totalExtraReceived).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0 text-xs">
                {(
                  [
                    { key: 'ALL', label: `All (${txRows.length})` },
                    { key: 'RECEIVED', label: 'Received' },
                    { key: 'PAID', label: 'Paid' },
                    { key: 'EXTRA_RECEIVED', label: 'Extra Received' }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPartnerHistoryFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                      partnerHistoryFilter === tab.key
                        ? 'bg-yellow-400 text-black border-yellow-400'
                        : 'bg-black text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Transactions Table: Date, Amount, Status */}
              <div className="flex-1 overflow-y-auto rounded-xl bg-black border border-zinc-800">
                {filteredTxRows.length === 0 ? (
                  <div className="p-8 text-center space-y-1.5">
                    <History className="w-7 h-7 text-zinc-600 mx-auto" />
                    <p className="text-xs font-bold text-zinc-300">No Transactions Found</p>
                    <p className="text-[11px] text-zinc-500">
                      Received investments, partner payments, and extra received amounts will appear here.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-zinc-950 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                      <tr>
                        <th className="py-2.5 px-3.5 font-bold">Date</th>
                        <th className="py-2.5 px-3.5 font-bold">Amount</th>
                        <th className="py-2.5 px-3.5 font-bold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900">
                      {filteredTxRows.map(tx => {
                        const parsed = tx.date
                          ? new Date(tx.date.includes(' ') && !tx.date.includes('T') ? tx.date.replace(' ', 'T') : tx.date)
                          : null;
                        const dateStr = parsed && !isNaN(parsed.getTime())
                          ? parsed.toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric'
                            })
                          : 'N/A';

                        const badgeStyle =
                          tx.status === 'PAID'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : tx.status === 'EXTRA_RECEIVED'
                              ? 'bg-yellow-400/10 text-yellow-400 border-yellow-400/30'
                              : 'bg-sky-500/10 text-sky-400 border-sky-500/30';

                        return (
                          <tr key={tx.id} className="hover:bg-zinc-950/70 transition">
                            <td className="py-2.5 px-3.5 font-mono text-zinc-300 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                                {dateStr}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 font-mono font-bold text-white whitespace-nowrap">
                              ₹{tx.amount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                              <span className={`inline-block text-[11px] px-2.5 py-0.5 rounded-lg font-bold border ${badgeStyle}`}>
                                {tx.statusLabel}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Footer */}
              <div className="flex justify-end pt-2 border-t border-zinc-900 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingPartnerHistory(null)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default InvestMore;
