import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Users,
  UserPlus,
  Briefcase,
  TrendingUp,
  Coins,
  Package,
  Boxes,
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
  ChevronRight,
  ShieldCheck,
  Layers,
  Trash2,
  Info,
  Plus,
  ChevronDown
} from 'lucide-react';
import {
  fetchAllFoodItems,
  fetchMenuCategories,
  fetchCategoriesAndItems,
  fetchAllIncomingInventory,
  fetchPackagingAll,
  fetchOrdersAll,
  addIncomingInventory,
  addPackaging,
  fetchRecipes,
  addCategory,
  addItem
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

export interface InvestmentPlan {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerPhoto?: string;
  planTitle: string;
  selectedCategoryIds: number[];
  selectedFoodItemIds: number[];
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
  status: 'ACTIVE' | 'COMPLETED' | 'PAUSED';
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

interface InvestMoreProps {
  triggerToast?: (message: string) => void;
}

// ==========================================
// STORAGE SERVICE KEYS & HELPERS
// ==========================================
const STORAGE_KEYS = {
  PARTNERS: 'hungryyard_invest_partners',
  PLANS: 'hungryyard_invest_plans',
  OWNERSHIP: 'hungryyard_stock_ownership'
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

// Standard unit conversions
const normalizeUnit = (u?: string): string => {
  if (!u) return 'Kg';
  const clean = u.trim().toLowerCase();
  if (clean === 'gm' || clean === 'g' || clean === 'grams' || clean === 'gram') return 'gm';
  if (clean === 'kg' || clean === 'kgs' || clean === 'kilogram') return 'Kg';
  if (clean === 'ml' || clean === 'millilitre') return 'ml';
  if (clean === 'litre' || clean === 'liter' || clean === 'l' || clean === 'litres') return 'Litre';
  if (clean === 'piece' || clean === 'peice' || clean === 'pc' || clean === 'pcs') return 'Piece';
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
  const [activeTab, setActiveTab] = useState<'partners' | 'plans' | 'ownership'>('partners');

  // Core Data States
  const [partners, setPartners] = useState<Partner[]>([]);
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [ownershipRecords, setOwnershipRecords] = useState<StockOwnershipRecord[]>([]);

  // Menu, Inventory, Packaging & Orders Data
  const [categories, setCategories] = useState<any[]>([]);
  const [foodItems, setFoodItems] = useState<any[]>([]);
  const [inventoryOptions, setInventoryOptions] = useState<any[]>([]);
  const [rawDbCategories, setRawDbCategories] = useState<any[]>([]);
  const [packagingOptions, setPackagingOptions] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [availableRecipes, setAvailableRecipes] = useState<any[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);

  // Modals
  const [isAddPartnerModalOpen, setIsAddPartnerModalOpen] = useState<boolean>(false);
  const [isInvestModalOpen, setIsInvestModalOpen] = useState<boolean>(false);
  const [selectedPartnerForInvest, setSelectedPartnerForInvest] = useState<Partner | null>(null);
  const [viewingPlanDetails, setViewingPlanDetails] = useState<InvestmentPlan | null>(null);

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
  const [investStep, setInvestStep] = useState<1 | 2 | 3 | 4>(1);
  const [investPartnerId, setInvestPartnerId] = useState<string>('');
  const [investSelectedCategoryIds, setInvestSelectedCategoryIds] = useState<number[]>([]);
  const [investSelectedFoodItemIds, setInvestSelectedFoodItemIds] = useState<number[]>([]);
  const [investSearchTerm, setInvestSearchTerm] = useState<string>('');
  const [investTargetPlates, setInvestTargetPlates] = useState<number>(20);
  const [autoAddStockToDb, setAutoAddStockToDb] = useState<boolean>(true);
  const [isSubmittingInvestment, setIsSubmittingInvestment] = useState<boolean>(false);

  // Search & Filters in Main Views
  const [partnerSearchQuery, setPartnerSearchQuery] = useState<string>('');
  const [planSearchQuery, setPlanSearchQuery] = useState<string>('');

  // ==========================================
  // INITIAL DATA LOADING
  // ==========================================
  const loadCoreData = async () => {
    setIsLoadingData(true);
    try {
      // 1. Load Local Persistent Data
      const storedPartners = getStoredPartners();
      const storedPlans = getStoredPlans();
      const storedOwnership = getStoredOwnership();

      setPartners(storedPartners);
      setPlans(storedPlans);
      setOwnershipRecords(storedOwnership);

      // 2. Fetch Remote API Data
      const [cats, items, invCatsData, incomingTxs, pkgs, ordersData, recipesData] = await Promise.all([
        fetchMenuCategories().catch(() => []),
        fetchAllFoodItems().catch(() => []),
        fetchCategoriesAndItems().catch(() => []),
        fetchAllIncomingInventory().catch(() => []),
        fetchPackagingAll().catch(() => []),
        fetchOrdersAll().catch(() => []),
        fetchRecipes().catch(() => [])
      ]);

      setCategories(Array.isArray(cats) ? cats : []);
      setFoodItems(Array.isArray(items) ? items : []);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setRawDbCategories(Array.isArray(invCatsData) ? invCatsData : []);
      setAvailableRecipes(Array.isArray(recipesData) ? recipesData : []);

      // Build Flat Inventory lookup with latest cost per unit
      const flatInventory: any[] = [];
      if (Array.isArray(invCatsData)) {
        invCatsData.forEach((cat: any) => {
          if (cat.items && Array.isArray(cat.items)) {
            cat.items.forEach((item: any) => {
              const txs = (incomingTxs || []).filter((tx: any) => tx.itemId === item.id);
              let costPerUnit = 40;
              let unitType = 'Kg';

              if (txs.length > 0) {
                const sorted = [...txs].sort((a: any, b: any) => b.id - a.id);
                const latest = sorted[0];
                const rateInfo = calculateStandardUnitRate(latest.unitSize, latest.unitType, latest.amount);
                costPerUnit = rateInfo.rate > 0 ? rateInfo.rate : (latest.amount / (latest.unitSize || 1));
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
      setInventoryOptions(flatInventory);

      // Packaging lookup
      const flatPackagings = (pkgs || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        unitSize: p.unitSize || 1,
        unitType: p.unitType || 'Piece',
        pricePerPiece: p.pricePerPiece || 0,
        currentStock: p.currentStock || 0
      }));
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

  // ==========================================
  // REALIZED PROFIT ENGINE (BASED ON ORDERS)
  // ==========================================
  // Calculate realized profit for each plan from actual customer orders
  const planProfitStats = useMemo(() => {
    const stats: Record<string, { platesSold: number; realizedProfit: number; percentReached: number }> = {};

    plans.forEach(plan => {
      let platesSold = 0;
      let realizedProfit = 0;

      const planCreatedMs = new Date(plan.createdAt).getTime();

      // Find valid orders created after plan start
      orders.forEach(order => {
        if (order.status === 'CANCELLED' || order.status === 'VOID') return;
        const orderMs = new Date(order.createdAt).getTime();
        // If order was created after plan creation (or if dates invalid, count it)
        if (!isNaN(orderMs) && !isNaN(planCreatedMs) && orderMs < planCreatedMs) return;

        if (Array.isArray(order.items)) {
          order.items.forEach((oi: any) => {
            if (plan.selectedFoodItemIds.includes(oi.foodItemId)) {
              platesSold += Number(oi.quantity) || 1;
              const itemProfit = oi.profitAmount !== undefined && oi.profitAmount !== null
                ? Number(oi.profitAmount)
                : ((Number(oi.unitPrice) || 0) * 0.4); // reasonable 40% margin fallback if profitAmount not computed
              realizedProfit += itemProfit;
            }
          });
        }
      });

      // Cap plates sold and realized profit at the target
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
  }, [plans, orders]);

  // Aggregate stats per partner
  const partnerOverallStats = useMemo(() => {
    const map: Record<string, { totalInvested: number; targetProfit: number; realizedProfit: number; percentReached: number; activePlansCount: number }> = {};

    partners.forEach(partner => {
      const partnerPlans = plans.filter(p => p.partnerId === partner.id);
      const totalInvested = partnerPlans.reduce((sum, p) => sum + p.totalInvestment, 0);
      const targetProfit = partnerPlans.reduce((sum, p) => sum + p.targetProfit, 0);
      const realizedProfit = partnerPlans.reduce((sum, p) => {
        const stat = planProfitStats[p.id];
        return sum + (stat ? stat.realizedProfit : 0);
      }, 0);

      const percentReached = targetProfit > 0
        ? Math.min(100, Math.round((realizedProfit / targetProfit) * 100))
        : (partnerPlans.length > 0 ? 100 : 0);

      map[partner.id] = {
        totalInvested,
        targetProfit,
        realizedProfit,
        percentReached,
        activePlansCount: partnerPlans.filter(p => p.status === 'ACTIVE').length
      };
    });

    return map;
  }, [partners, plans, planProfitStats]);

  // ==========================================
  // VELOCITY & TIME-TO-PROFIT ESTIMATION
  // ==========================================
  // Analyzes past order records to calculate daily sales velocity for selected items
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
          if (targetFoodItemIds.includes(oi.foodItemId)) {
            totalSold += Number(oi.quantity) || 1;
          }
        });
      }
    });

    // Time window calculation in days
    let daySpan = 30; // default 30 days
    if (orderDates.length >= 2) {
      const minDate = Math.min(...orderDates);
      const maxDate = Math.max(...orderDates);
      const diffDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
      if (diffDays > 0) daySpan = Math.max(diffDays, 1);
    }

    let velocity = totalSold > 0 ? (totalSold / daySpan) : 0;
    // If no past orders found for this exact item, use kitchen dish baseline velocity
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
  // ==========================================
  // Aggregates required ingredients & packaging for the current selected food items
  const currentAggregation = useMemo(() => {
    const selectedItems = foodItems.filter(item => investSelectedFoodItemIds.includes(item.id));
    const ingMap: Record<number, AggregatedIngredient> = {};
    const pkgMap: Record<number, AggregatedPackaging> = {};
    let totalSellingPricePerSet = 0;

    selectedItems.forEach(item => {
      // Selling price for this item
      const itemPrice = typeof item.price === 'number'
        ? item.price
        : (parseFloat(item.price) || (item.channelPrices?.[0]?.price || 120));
      totalSellingPricePerSet += itemPrice;

      // Extract ingredients: direct or from variants if direct empty
      let ings = (item.linkedIngredients && item.linkedIngredients.length > 0) ? item.linkedIngredients : [];
      if (ings.length === 0 && item.variants && item.variants.length > 0) {
        ings = item.variants[0].ingredients || item.variants[0].linkedIngredients || [];
      }

      ings.forEach((ing: any) => {
        const invOpt = inventoryOptions.find(o => o.id === ing.inventoryItemId);
        const invName = ing.itemName || invOpt?.name || `Item #${ing.inventoryItemId}`;
        const rawUnit = ing.unitType || ing.unit || invOpt?.unit || 'Kg';
        const unit = normalizeUnit(rawUnit);

        // Accurate volume extraction from unitSize (backend DTO property) or fallback volume
        let rawVol = (ing.unitSize !== undefined && ing.unitSize !== null && ing.unitSize !== '')
          ? Number(ing.unitSize)
          : (typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume) || 0));

        // Safe fallback for discrete count/piece if rawVol is 0
        if (rawVol <= 0 && (unit.toLowerCase() === 'piece' || invOpt?.unit?.toLowerCase() === 'piece')) {
          rawVol = 1;
        }

        const stdRate = invOpt?.costPerUnit || (ing.amount && rawVol > 0 ? (Number(ing.amount) / rawVol) : 50);
        const stdUnit = invOpt?.unit || unit || 'Kg';
        const costForThisDish = calculateVolumeCost(rawVol, unit, stdRate, stdUnit);

        if (ing.inventoryItemId) {
          if (!ingMap[ing.inventoryItemId]) {
            ingMap[ing.inventoryItemId] = {
              inventoryItemId: ing.inventoryItemId,
              itemName: invName,
              categoryName: invOpt?.categoryName,
              inventoryCategoryId: invOpt?.categoryId,
              volumePerPlate: rawVol,
              unit,
              costPerUnit: stdRate,
              stdUnit,
              costPerPlate: costForThisDish,
              totalRequiredVolume: Math.round(rawVol * investTargetPlates * 100) / 100,
              totalEstimatedCost: Math.round(costForThisDish * investTargetPlates * 100) / 100
            };
          } else {
            ingMap[ing.inventoryItemId].volumePerPlate += rawVol;
            ingMap[ing.inventoryItemId].costPerPlate += costForThisDish;
            ingMap[ing.inventoryItemId].totalRequiredVolume = Math.round(ingMap[ing.inventoryItemId].volumePerPlate * investTargetPlates * 100) / 100;
            ingMap[ing.inventoryItemId].totalEstimatedCost = Math.round(ingMap[ing.inventoryItemId].costPerPlate * investTargetPlates * 100) / 100;
          }
        }
      });

      // Extract recipes: direct or from variants
      let recs = (item.linkedRecipes && item.linkedRecipes.length > 0) ? item.linkedRecipes : [];
      if (recs.length === 0 && item.variants && item.variants.length > 0) {
        recs = item.variants[0].recipes || item.variants[0].linkedRecipes || [];
      }

      recs.forEach((r: any) => {
        const recipeDef = availableRecipes.find((ar: any) => ar.id === r.recipeId);
        if (recipeDef && Array.isArray(recipeDef.ingredients)) {
          const portionUnits = typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits) || 1);
          const recipeYield = (recipeDef.yieldVolume && recipeDef.yieldVolume > 0) ? recipeDef.yieldVolume : 1;
          const portionRatio = portionUnits / recipeYield;

          recipeDef.ingredients.forEach((ring: any) => {
            const invOpt = inventoryOptions.find(o => o.id === ring.inventoryItemId);
            const invName = ring.ingredientName || invOpt?.name || `Item #${ring.inventoryItemId}`;
            const rUnit = normalizeUnit(ring.unit || invOpt?.unit || 'Kg');
            let rVol = (ring.consumedUnits || 0) * portionRatio;
            if (rVol <= 0 && (rUnit.toLowerCase() === 'piece' || invOpt?.unit?.toLowerCase() === 'piece')) {
              rVol = 1;
            }
            const stdRate = invOpt?.costPerUnit || ring.costPerUnit || 50;
            const stdUnit = invOpt?.unit || rUnit || 'Kg';
            const costForThisDish = calculateVolumeCost(rVol, rUnit, stdRate, stdUnit);

            if (ring.inventoryItemId) {
              if (!ingMap[ring.inventoryItemId]) {
                ingMap[ring.inventoryItemId] = {
                  inventoryItemId: ring.inventoryItemId,
                  itemName: invName,
                  categoryName: invOpt?.categoryName,
                  inventoryCategoryId: invOpt?.categoryId,
                  volumePerPlate: Math.round(rVol * 1000) / 1000,
                  unit: rUnit,
                  costPerUnit: stdRate,
                  stdUnit,
                  costPerPlate: costForThisDish,
                  totalRequiredVolume: Math.round(rVol * investTargetPlates * 100) / 100,
                  totalEstimatedCost: Math.round(costForThisDish * investTargetPlates * 100) / 100
                };
              } else {
                ingMap[ring.inventoryItemId].volumePerPlate += rVol;
                ingMap[ring.inventoryItemId].costPerPlate += costForThisDish;
                ingMap[ring.inventoryItemId].totalRequiredVolume = Math.round(ingMap[ring.inventoryItemId].volumePerPlate * investTargetPlates * 100) / 100;
                ingMap[ring.inventoryItemId].totalEstimatedCost = Math.round(ingMap[ring.inventoryItemId].costPerPlate * investTargetPlates * 100) / 100;
              }
            }
          });
        }
      });

      // Extract packaging: direct or from variants
      let pkgs = (item.linkedPackagings && item.linkedPackagings.length > 0) ? item.linkedPackagings : [];
      if (pkgs.length === 0 && item.variants && item.variants.length > 0) {
        pkgs = item.variants[0].packagings || item.variants[0].linkedPackagings || [];
        if (pkgs.length === 0 && item.variants[0].packagingItemId) {
          pkgs = [{
            packagingItemId: item.variants[0].packagingItemId,
            packagingItemName: item.variants[0].packagingItemName,
            quantity: 1,
            unitType: 'Piece',
            pricePerPiece: item.variants[0].packagingCost || 0,
            cost: item.variants[0].packagingCost || 0
          }];
        }
      }

      pkgs.forEach((pkg: any) => {
        const pkgOpt = packagingOptions.find(p => p.id === pkg.packagingItemId);
        const pkgName = pkgOpt?.name || pkg.packagingItemName || `Box #${pkg.packagingItemId}`;
        const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity) || 1);
        const rate = pkgOpt?.pricePerPiece || pkg.pricePerPiece || (typeof pkg.cost === 'number' && qty > 0 ? (pkg.cost / qty) : 5);
        const costForThisDish = Math.round(qty * rate * 100) / 100;

        if (pkg.packagingItemId) {
          if (!pkgMap[pkg.packagingItemId]) {
            pkgMap[pkg.packagingItemId] = {
              packagingItemId: pkg.packagingItemId,
              name: pkgName,
              quantityPerPlate: qty,
              unitType: pkgOpt?.unitType || pkg.unitType || 'Piece',
              pricePerPiece: rate,
              costPerPlate: costForThisDish,
              totalRequiredQuantity: Math.round(qty * investTargetPlates * 100) / 100,
              totalEstimatedCost: Math.round(costForThisDish * investTargetPlates * 100) / 100
            };
          } else {
            pkgMap[pkg.packagingItemId].quantityPerPlate += qty;
            pkgMap[pkg.packagingItemId].costPerPlate += costForThisDish;
            pkgMap[pkg.packagingItemId].totalRequiredQuantity = Math.round(pkgMap[pkg.packagingItemId].quantityPerPlate * investTargetPlates * 100) / 100;
            pkgMap[pkg.packagingItemId].totalEstimatedCost = Math.round(pkgMap[pkg.packagingItemId].costPerPlate * investTargetPlates * 100) / 100;
          }
        }
      });
    });

    const ingredientsList = Object.values(ingMap);
    const packagingList = Object.values(pkgMap);

    const ingTotalCost = ingredientsList.reduce((sum, i) => sum + i.totalEstimatedCost, 0);
    const pkgTotalCost = packagingList.reduce((sum, p) => sum + p.totalEstimatedCost, 0);
    const totalInvestment = Math.round((ingTotalCost + pkgTotalCost) * 100) / 100;

    // Projected Revenue
    // If multiple dishes selected, average dish revenue per plate or sum
    const avgSellingPrice = selectedItems.length > 0 ? (totalSellingPricePerSet / selectedItems.length) : 150;
    const projectedRevenue = Math.round(avgSellingPrice * investTargetPlates);
    const targetProfit = Math.max(0, Math.round(projectedRevenue - totalInvestment));
    const roiPercentage = totalInvestment > 0 ? Math.round((targetProfit / totalInvestment) * 100) : 0;

    const velocityInfo = calculateDailyVelocity(investSelectedFoodItemIds);

    return {
      selectedItems,
      ingredientsList,
      packagingList,
      totalInvestment,
      projectedRevenue,
      targetProfit,
      roiPercentage,
      velocityPerDay: velocityInfo.velocityPerDay,
      estimatedDays: velocityInfo.estimatedDays
    };
  }, [investSelectedFoodItemIds, foodItems, inventoryOptions, packagingOptions, availableRecipes, investTargetPlates, orders]);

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

  const handleCreatePartner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartnerName.trim()) {
      triggerToast('Please enter the partner name');
      return;
    }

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
    triggerToast(`Partner ${newPartner.name} created successfully`);

    // Reset Form & Close Modal
    setNewPartnerName('');
    setNewPartnerPhoto('');
    setNewPartnerPhone('');
    setNewPartnerEmail('');
    setNewPartnerNotes('');
    setIsAddPartnerModalOpen(false);
  };

  const handleDeletePartner = (partnerId: string, partnerName: string) => {
    if (!window.confirm(`Are you sure you want to delete partner "${partnerName}"? Their past investment plans will also be archived.`)) {
      return;
    }
    const updatedPartners = partners.filter(p => p.id !== partnerId);
    setPartners(updatedPartners);
    saveStoredPartners(updatedPartners);

    const updatedPlans = plans.filter(p => p.partnerId !== partnerId);
    setPlans(updatedPlans);
    saveStoredPlans(updatedPlans);

    triggerToast(`Partner ${partnerName} deleted`);
  };

  // ==========================================
  // HANDLERS: CHECKBOX SELECTION
  // ==========================================
  const handleToggleCategory = (catId: number) => {
    const catItemIds = foodItems
      .filter(item => (item.categoryIds || []).includes(catId))
      .map(item => item.id);

    const allCatItemsSelected = catItemIds.every(id => investSelectedFoodItemIds.includes(id));

    if (allCatItemsSelected) {
      // Deselect all items in this category
      setInvestSelectedFoodItemIds(prev => prev.filter(id => !catItemIds.includes(id)));
      setInvestSelectedCategoryIds(prev => prev.filter(id => id !== catId));
    } else {
      // Select all items in this category
      setInvestSelectedFoodItemIds(prev => Array.from(new Set([...prev, ...catItemIds])));
      setInvestSelectedCategoryIds(prev => Array.from(new Set([...prev, catId])));
    }
  };

  const handleToggleFoodItem = (itemId: number, catId?: number) => {
    setInvestSelectedFoodItemIds(prev => {
      const next = prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId];

      // Update category state
      if (catId) {
        const catItemIds = foodItems.filter(item => (item.categoryIds || []).includes(catId)).map(i => i.id);
        const allSelected = catItemIds.length > 0 && catItemIds.every(id => next.includes(id));
        if (allSelected) {
          setInvestSelectedCategoryIds(p => Array.from(new Set([...p, catId])));
        } else {
          setInvestSelectedCategoryIds(p => p.filter(id => id !== catId));
        }
      }
      return next;
    });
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
      await loadCoreData();

      // Reset & close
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
      await loadCoreData();

      // Reset & close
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
    setInvestSelectedCategoryIds([]);
    setInvestSelectedFoodItemIds([]);
    setInvestTargetPlates(20);
    setAutoAddStockToDb(true);
    setIsInvestModalOpen(true);
  };

  const handleFinalizeInvestmentPlan = async () => {
    if (!investPartnerId) {
      triggerToast('Please select a partner');
      return;
    }
    if (investSelectedFoodItemIds.length === 0) {
      triggerToast('Please select at least one food item or category');
      return;
    }
    if (investTargetPlates <= 0) {
      triggerToast('Please enter a valid number of target plates');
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
      const itemNames = currentAggregation.selectedItems.map(i => i.name);
      const planTitle = itemNames.length === 1
        ? `${itemNames[0]} (${investTargetPlates} Plates)`
        : `${itemNames[0]} + ${itemNames.length - 1} more (${investTargetPlates} Plates)`;

      let stockFundedSuccess = false;
      const newOwnershipRecords: StockOwnershipRecord[] = [];

      // If user selected "Auto add stock to DB inventory & packaging"
      if (autoAddStockToDb) {
        // 1. Replenish Ingredients in DB
        for (const ing of currentAggregation.ingredientsList) {
          try {
            // Find matched inventory category and item
            const cat = rawDbCategories.find(c => c.items?.some((i: any) => i.id === ing.inventoryItemId));
            if (cat) {
              const payload = {
                is_customDate: 'False',
                timestamp: '',
                Inventory_category_id: cat.id,
                Inventory_Item_id: ing.inventoryItemId,
                unit_size: ing.totalRequiredVolume,
                unit_type: (ing.unit || 'Kg').toUpperCase(),
                amount: ing.totalEstimatedCost,
                has_expiry: false,
                expiry_date: null
              };
              await addIncomingInventory(payload, null).catch(e => console.warn('Ing add warn:', e));
            }

            // Record ownership
            newOwnershipRecords.push({
              id: `own-${Date.now()}-${ing.inventoryItemId}`,
              partnerId: partner.id,
              partnerName: partner.name,
              planId,
              itemType: 'inventory',
              itemId: ing.inventoryItemId,
              itemName: ing.itemName,
              quantity: ing.totalRequiredVolume,
              unit: ing.unit,
              amount: ing.totalEstimatedCost,
              timestamp: new Date().toISOString()
            });
          } catch (e) {
            console.error('Failed to add inventory stock:', e);
          }
        }

        // 2. Replenish Packaging in DB
        for (const pkg of currentAggregation.packagingList) {
          try {
            const payload = {
              name: pkg.name,
              unitSize: pkg.totalRequiredQuantity,
              unitType: pkg.unitType || 'Piece',
              totalPrice: pkg.totalEstimatedCost,
              pricePerPiece: pkg.pricePerPiece,
              isCustomDate: 'false',
              timestamp: undefined
            };
            await addPackaging(payload, null).catch(e => console.warn('Pkg add warn:', e));

            // Record ownership
            newOwnershipRecords.push({
              id: `own-pkg-${Date.now()}-${pkg.packagingItemId}`,
              partnerId: partner.id,
              partnerName: partner.name,
              planId,
              itemType: 'packaging',
              itemId: pkg.packagingItemId,
              itemName: pkg.name,
              quantity: pkg.totalRequiredQuantity,
              unit: pkg.unitType,
              amount: pkg.totalEstimatedCost,
              timestamp: new Date().toISOString()
            });
          } catch (e) {
            console.error('Failed to add packaging stock:', e);
          }
        }

        stockFundedSuccess = true;
      }

      // Save Plan
      const newPlan: InvestmentPlan = {
        id: planId,
        partnerId: partner.id,
        partnerName: partner.name,
        partnerPhoto: partner.photo,
        planTitle,
        selectedCategoryIds: investSelectedCategoryIds,
        selectedFoodItemIds: investSelectedFoodItemIds,
        selectedItemNames: itemNames,
        targetPlates: investTargetPlates,
        totalInvestment: currentAggregation.totalInvestment,
        projectedRevenue: currentAggregation.projectedRevenue,
        targetProfit: currentAggregation.targetProfit,
        roiPercentage: currentAggregation.roiPercentage,
        estimatedDays: currentAggregation.estimatedDays,
        dailySalesVelocity: currentAggregation.velocityPerDay,
        ingredients: currentAggregation.ingredientsList,
        packagings: currentAggregation.packagingList,
        stockFunded: stockFundedSuccess,
        stockFundedAt: stockFundedSuccess ? new Date().toISOString() : undefined,
        status: 'ACTIVE',
        createdAt: new Date().toISOString()
      };

      const updatedPlans = [newPlan, ...plans];
      setPlans(updatedPlans);
      saveStoredPlans(updatedPlans);

      if (newOwnershipRecords.length > 0) {
        const updatedOwnership = [...newOwnershipRecords, ...ownershipRecords];
        setOwnershipRecords(updatedOwnership);
        saveStoredOwnership(updatedOwnership);
      }

      triggerToast(`Investment plan created for ${partner.name}! Stock updated with partner ownership.`);
      setIsInvestModalOpen(false);
    } catch (err: any) {
      console.error('Failed to create investment plan', err);
      triggerToast(err.message || 'Failed to finalize investment plan');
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

  // ==========================================
  // RENDER HELPERS
  // ==========================================
  // Circular SVG Progress Component with subtle animation
  const renderProgressCircle = (percent: number, size = 70, strokeWidth = 6) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (percent / 100) * circumference;

    return (
      <div className="relative inline-flex items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
        <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
          {/* Background Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-zinc-800"
            fill="transparent"
          />
          {/* Foreground Progress */}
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
    <div className="p-4 md:p-6 space-y-6 max-w-[1600px] mx-auto animate-fade-in">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-zinc-900 border border-yellow-400/40 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 animate-fade-in-down">
          <CheckCircle2 className="w-5 h-5 text-yellow-400 flex-shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* ==========================================
          HEADER SECTION & STATS BAR
      ========================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-zinc-900">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-inner">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-white tracking-tight">
                Partner Investment & Profit Module
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Manage partner capital, project ingredient investments, and track realized returns from live orders
              </p>
            </div>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setIsAddPartnerModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 hover:border-zinc-700 rounded-xl text-xs font-bold transition cursor-pointer shadow-sm"
          >
            <UserPlus className="w-4 h-4 text-yellow-400" />
            <span>Add Partner</span>
          </button>

          <button
            type="button"
            onClick={() => openInvestModalForPartner()}
            disabled={partners.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-black rounded-xl text-xs font-bold transition cursor-pointer shadow-lg shadow-yellow-500/20"
          >
            <Coins className="w-4 h-4 text-black" />
            <span>New Investment Plan</span>
          </button>

          <button
            type="button"
            onClick={loadCoreData}
            title="Refresh All Data"
            className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingData ? 'animate-spin text-yellow-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 bg-zinc-950/80 border border-zinc-900 rounded-2xl relative overflow-hidden group hover:border-zinc-800 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Total Partners</span>
            <div className="p-2 rounded-lg bg-zinc-900 text-zinc-300">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white font-mono">{partners.length}</span>
            <span className="text-xs text-zinc-500">Active Investors</span>
          </div>
        </div>

        <div className="p-4 bg-zinc-950/80 border border-zinc-900 rounded-2xl relative overflow-hidden group hover:border-zinc-800 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Capital Invested</span>
            <div className="p-2 rounded-lg bg-yellow-400/10 text-yellow-400 border border-yellow-400/20">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-yellow-400 font-mono">
              ₹{plans.reduce((s, p) => s + p.totalInvestment, 0).toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-zinc-500">{plans.length} Plans</span>
          </div>
        </div>

        <div className="p-4 bg-zinc-950/80 border border-zinc-900 rounded-2xl relative overflow-hidden group hover:border-zinc-800 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Target Profit</span>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white font-mono">
              ₹{plans.reduce((s, p) => s + p.targetProfit, 0).toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-emerald-400 font-semibold font-mono">
              ~{plans.length > 0 ? Math.round(plans.reduce((s, p) => s + p.roiPercentage, 0) / plans.length) : 0}% ROI
            </span>
          </div>
        </div>

        <div className="p-4 bg-zinc-950/80 border border-zinc-900 rounded-2xl relative overflow-hidden group hover:border-zinc-800 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Realized Profit</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-400 font-mono">
              ₹{Object.values(planProfitStats).reduce((s, st) => s + st.realizedProfit, 0).toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-zinc-500">From live orders</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-900 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('partners')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'partners'
              ? 'bg-zinc-900 text-yellow-400 border border-zinc-800 shadow-sm'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Partners & Profit Cards</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-zinc-800 text-zinc-300 font-mono">
            {partners.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('plans')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'plans'
              ? 'bg-zinc-900 text-yellow-400 border border-zinc-800 shadow-sm'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Active Investment Plans</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-zinc-800 text-zinc-300 font-mono">
            {plans.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ownership')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'ownership'
              ? 'bg-zinc-900 text-yellow-400 border border-zinc-800 shadow-sm'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Stock Ownership Ledger</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-zinc-800 text-zinc-300 font-mono">
            {ownershipRecords.length}
          </span>
        </button>
      </div>

      {/* ==========================================
          TAB 1: PARTNERS & PROFIT PROGRESS CARDS
      ========================================== */}
      {activeTab === 'partners' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search partner by name..."
                value={partnerSearchQuery}
                onChange={e => setPartnerSearchQuery(e.target.value)}
                className="w-full bg-zinc-900/70 border border-zinc-800 text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-yellow-400/60"
              />
            </div>
            <span className="text-xs text-zinc-500">
              Showing {filteredPartners.length} of {partners.length} partners
            </span>
          </div>

          {filteredPartners.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-zinc-800/80 rounded-2xl bg-zinc-950/40">
              <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mx-auto mb-3">
                <Users className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-white">No Partners Found</h3>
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
                  activePlansCount: 0
                };
                const partnerPlans = plans.filter(p => p.partnerId === partner.id);

                return (
                  <div
                    key={partner.id}
                    className="p-5 bg-zinc-950 border border-zinc-900 hover:border-zinc-800 rounded-2xl space-y-4 transition flex flex-col justify-between shadow-lg"
                  >
                    <div>
                      {/* Partner Card Header */}
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-900">
                        <div className="flex items-center gap-3">
                          {partner.photo ? (
                            <img
                              src={partner.photo}
                              alt={partner.name}
                              className="w-12 h-12 rounded-xl object-cover border border-zinc-800"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-yellow-400 font-bold text-lg">
                              {partner.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                              <span>{partner.name}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                                {stat.activePlansCount} Plans
                              </span>
                            </h3>
                            <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
                              Joined: {new Date(partner.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeletePartner(partner.id, partner.name)}
                          title="Delete Partner"
                          className="p-1.5 text-zinc-600 hover:text-red-400 rounded-lg transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Financials & Circular Progress Loader */}
                      <div className="pt-3 flex items-center justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div>
                            <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Capital Invested</span>
                            <span className="text-base font-bold text-white font-mono">
                              ₹{stat.totalInvested.toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Target</span>
                              <span className="font-bold text-yellow-400 font-mono">
                                ₹{stat.targetProfit.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Realized</span>
                              <span className="font-bold text-emerald-400 font-mono">
                                ₹{stat.realizedProfit.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Circular Progress Gauge / Loader */}
                        <div className="flex flex-col items-center">
                          {renderProgressCircle(stat.percentReached, 72, 6)}
                        </div>
                      </div>

                      {/* Mini Plan Badge List */}
                      {partnerPlans.length > 0 && (
                        <div className="mt-3.5 pt-3 border-t border-zinc-900/80 space-y-1.5">
                          <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold block">
                            Recent Active Plans
                          </span>
                          <div className="space-y-1">
                            {partnerPlans.slice(0, 2).map(p => {
                              const pStat = planProfitStats[p.id] || { platesSold: 0, realizedProfit: 0, percentReached: 0 };
                              return (
                                <div
                                  key={p.id}
                                  onClick={() => setViewingPlanDetails(p)}
                                  className="p-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-900 flex items-center justify-between text-xs cursor-pointer transition"
                                >
                                  <span className="text-zinc-300 truncate max-w-[170px]" title={p.planTitle}>
                                    {p.planTitle}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-mono text-emerald-400 font-bold">
                                      {pStat.percentReached}%
                                    </span>
                                    <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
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
                        className="w-full flex items-center justify-center gap-2 py-2.5 bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-400 border border-yellow-400/30 rounded-xl text-xs font-bold transition cursor-pointer"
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
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search plan or partner..."
                value={planSearchQuery}
                onChange={e => setPlanSearchQuery(e.target.value)}
                className="w-full bg-zinc-900/70 border border-zinc-800 text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-yellow-400/60"
              />
            </div>
            <button
              type="button"
              onClick={() => openInvestModalForPartner()}
              className="flex items-center gap-2 px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 text-black rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <Coins className="w-4 h-4 text-black" />
              <span>New Investment Plan</span>
            </button>
          </div>

          {filteredPlans.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-zinc-800/80 rounded-2xl bg-zinc-950/40">
              <Layers className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              <h3 className="text-base font-bold text-white">No Investment Plans Yet</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1 mb-4">
                Launch an investment plan by selecting dishes and target plates to compute the required capital and ROI.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPlans.map(plan => {
                const stat = planProfitStats[plan.id] || { platesSold: 0, realizedProfit: 0, percentReached: 0 };

                return (
                  <div
                    key={plan.id}
                    className="p-5 bg-zinc-950 border border-zinc-900 hover:border-zinc-800 rounded-2xl space-y-4 transition flex flex-col justify-between shadow-lg"
                  >
                    <div>
                      {/* Top Info */}
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-900">
                        <div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 font-bold uppercase tracking-wider inline-block mb-1">
                            Partner: {plan.partnerName}
                          </span>
                          <h3 className="text-sm font-bold text-white">{plan.planTitle}</h3>
                          <div className="flex items-center gap-3 text-xs text-zinc-500 mt-1 font-mono">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              ~{plan.estimatedDays} Days to Goal
                            </span>
                            <span>•</span>
                            <span>Target: {plan.targetPlates} Plates</span>
                          </div>
                        </div>

                        {renderProgressCircle(stat.percentReached, 60, 5)}
                      </div>

                      {/* Financial Breakdown Grid */}
                      <div className="grid grid-cols-3 gap-2.5 py-3 text-xs border-b border-zinc-900/80">
                        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                          <span className="text-[10px] text-zinc-500 block">Investment</span>
                          <span className="text-sm font-bold text-white font-mono">
                            ₹{plan.totalInvestment.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                          <span className="text-[10px] text-zinc-500 block">Target Profit</span>
                          <span className="text-sm font-bold text-yellow-400 font-mono">
                            ₹{plan.targetProfit.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                          <span className="text-[10px] text-zinc-500 block">Realized Profit</span>
                          <span className="text-sm font-bold text-emerald-400 font-mono">
                            ₹{stat.realizedProfit.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>

                      {/* Stock Ownership Indicator */}
                      <div className="pt-2 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          {plan.stockFunded ? (
                            <span className="flex items-center gap-1 text-emerald-400 font-semibold text-[11px]">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Stock Added to DB (Partner Owned)
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-zinc-500 text-[11px]">
                              <Info className="w-3.5 h-3.5" />
                              Stock Not Yet Funded
                            </span>
                          )}
                        </div>

                        <span className="text-[11px] text-zinc-500 font-mono">
                          {stat.platesSold} / {plan.targetPlates} Sold
                        </span>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-zinc-900 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setViewingPlanDetails(plan)}
                        className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Materials Breakdown</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this investment plan?')) {
                            const updated = plans.filter(p => p.id !== plan.id);
                            setPlans(updated);
                            saveStoredPlans(updated);
                            triggerToast('Plan deleted');
                          }
                        }}
                        className="text-xs text-zinc-600 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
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
          TAB 3: STOCK OWNERSHIP LEDGER
      ========================================== */}
      {activeTab === 'ownership' && (
        <div className="space-y-4">
          <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Partner Stock Ownership Audit Log</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Every inventory ingredient and packaging unit funded by a partner is linked here with live database timestamps.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-yellow-400 px-3 py-1 bg-yellow-400/10 border border-yellow-400/20 rounded-xl">
              {ownershipRecords.length} Ownership Lots
            </span>
          </div>

          {ownershipRecords.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-zinc-800/80 rounded-2xl bg-zinc-950/40">
              <Package className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              <h3 className="text-base font-bold text-white">No Stock Ownership Records</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1">
                When you create an investment plan and replenish stock, items will appear here attributed to the partner.
              </p>
            </div>
          ) : (
            <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900/70 border-b border-zinc-900 text-zinc-400 uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-3 px-4">Partner</th>
                      <th className="py-3 px-4">Item Type</th>
                      <th className="py-3 px-4">Item Name</th>
                      <th className="py-3 px-4">Quantity / Volume</th>
                      <th className="py-3 px-4">Funded Amount</th>
                      <th className="py-3 px-4">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900">
                    {ownershipRecords.map(rec => (
                      <tr key={rec.id} className="hover:bg-zinc-900/30 transition">
                        <td className="py-3 px-4 font-bold text-yellow-400 whitespace-nowrap">
                          {rec.partnerName}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.itemType === 'inventory'
                              ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                              : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                          }`}>
                            {rec.itemType === 'inventory' ? <Package className="w-3 h-3" /> : <Boxes className="w-3 h-3" />}
                            {rec.itemType.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-white font-semibold whitespace-nowrap">
                          {rec.itemName}
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-300">
                          {rec.quantity} {rec.unit}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                          ₹{rec.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-500 whitespace-nowrap">
                          {new Date(rec.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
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
              {/* Photo Upload / URL */}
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

              {/* Name */}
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

              {/* Phone & Email */}
              <div className="grid grid-cols-2 gap-3">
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

              {/* Notes */}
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

              {/* Buttons */}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-4xl p-5 md:p-7 space-y-6 shadow-2xl relative my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900 flex-shrink-0">
              <div>
                <h2 className="text-lg md:text-xl font-extrabold text-white flex items-center gap-2">
                  <Coins className="w-5 h-5 text-yellow-400" />
                  <span>Configure Investment Plan</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Select partner, check dishes, scale plates, and preview required materials & ROI
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsInvestModalOpen(false)}
                className="text-zinc-500 hover:text-white p-1 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Wizard Bar */}
            <div className="grid grid-cols-4 gap-2 text-xs font-semibold text-center flex-shrink-0">
              <div className={`p-2 rounded-xl border ${investStep >= 1 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-zinc-900/50 border-zinc-900 text-zinc-500'}`}>
                1. Select Partner
              </div>
              <div className={`p-2 rounded-xl border ${investStep >= 2 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-zinc-900/50 border-zinc-900 text-zinc-500'}`}>
                2. Select Items
              </div>
              <div className={`p-2 rounded-xl border ${investStep >= 3 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-zinc-900/50 border-zinc-900 text-zinc-500'}`}>
                3. Materials Breakdown
              </div>
              <div className={`p-2 rounded-xl border ${investStep >= 4 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' : 'bg-zinc-900/50 border-zinc-900 text-zinc-500'}`}>
                4. Projection & Fund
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

              {/* STEP 2: CATEGORY & FOOD ITEM CHECKBOX SELECTION */}
              {investStep === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-sm font-bold text-white block">
                        Select Categories or Food Items (Checkboxes)
                      </span>
                      <span className="text-xs text-zinc-400">
                        {investSelectedFoodItemIds.length} dishes currently selected
                      </span>
                    </div>

                    <div className="relative w-full sm:w-60">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="text"
                        placeholder="Filter dishes..."
                        value={investSearchTerm}
                        onChange={e => setInvestSearchTerm(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Category Sections Accordion / List */}
                  <div className="space-y-4">
                    {categories.map(cat => {
                      const catItems = foodItems.filter(i => (i.categoryIds || []).includes(cat.id));
                      const filteredCatItems = catItems.filter(i =>
                        i.name.toLowerCase().includes(investSearchTerm.toLowerCase())
                      );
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
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {filteredCatItems.map(item => {
                              const isChecked = investSelectedFoodItemIds.includes(item.id);
                              const price = item.price || (item.channelPrices?.[0]?.price || 120);

                              return (
                                <div
                                  key={item.id}
                                  onClick={() => handleToggleFoodItem(item.id, cat.id)}
                                  className={`p-2.5 rounded-lg border cursor-pointer transition flex items-center gap-2.5 ${
                                    isChecked
                                      ? 'bg-yellow-400/10 border-yellow-400/40 text-yellow-400 shadow-sm'
                                      : 'bg-zinc-900/70 border-zinc-800/80 text-zinc-300 hover:border-zinc-700'
                                  }`}
                                >
                                  {isChecked ? (
                                    <CheckSquare className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                                  ) : (
                                    <Square className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                                  )}
                                  <div className="truncate flex-1">
                                    <span className="font-bold block truncate text-white">{item.name}</span>
                                    <span className="text-[10px] text-zinc-400 font-mono">
                                      ₹{price} / plate
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 3: AGGREGATED INGREDIENT & PACKAGING MATERIALS */}
              {investStep === 3 && (
                <div className="space-y-5">
                  {/* Plate Multiplier Bar */}
                  <div className="p-4 bg-zinc-900/70 border border-zinc-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-white text-sm block">Target Plates Multiplier</span>
                      <span className="text-zinc-400 text-xs">
                        Enter target plates to scale required ingredients & packaging stock:
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5">
                        {[10, 20, 50, 100].map(cnt => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setInvestTargetPlates(cnt)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono transition cursor-pointer ${
                              investTargetPlates === cnt
                                ? 'bg-yellow-400 text-black'
                                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>

                      <input
                        type="number"
                        min="1"
                        value={investTargetPlates || ''}
                        onChange={e => setInvestTargetPlates(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-20 bg-zinc-950 border border-zinc-700 text-yellow-400 font-bold font-mono text-center rounded-lg px-2 py-1 text-sm focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Ingredients Table */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-white flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
                        <Package className="w-3.5 h-3.5 text-blue-400" />
                        <span>Required Ingredients ({currentAggregation.ingredientsList.length} items)</span>
                      </h4>
                      <span className="font-mono text-zinc-400">
                        Total Ing Cost: ₹{currentAggregation.ingredientsList.reduce((s, i) => s + i.totalEstimatedCost, 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="border border-zinc-900 rounded-xl overflow-hidden bg-zinc-950">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-zinc-900/60 text-zinc-400 font-semibold border-b border-zinc-900">
                          <tr>
                            <th className="py-2.5 px-3">Ingredient</th>
                            <th className="py-2.5 px-3">1 Plate Volume</th>
                            <th className="py-2.5 px-3">{investTargetPlates} Plates Total</th>
                            <th className="py-2.5 px-3">Standard Rate</th>
                            <th className="py-2.5 px-3 text-right">Estimated Cost</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900">
                          {currentAggregation.ingredientsList.map(ing => (
                            <tr key={ing.inventoryItemId} className="hover:bg-zinc-900/30">
                              <td className="py-2.5 px-3 font-semibold text-white">{ing.itemName}</td>
                              <td className="py-2.5 px-3 font-mono text-zinc-400">{ing.volumePerPlate} {ing.unit}</td>
                              <td className="py-2.5 px-3 font-mono text-yellow-400 font-bold">{ing.totalRequiredVolume} {ing.unit}</td>
                              <td className="py-2.5 px-3 font-mono text-zinc-500">₹{Number(ing.costPerUnit).toFixed(2)} / {ing.stdUnit}</td>
                              <td className="py-2.5 px-3 font-mono text-emerald-400 font-bold text-right">₹{ing.totalEstimatedCost.toLocaleString('en-IN')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Packaging Table */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-white flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
                        <Boxes className="w-3.5 h-3.5 text-purple-400" />
                        <span>Required Packaging ({currentAggregation.packagingList.length} items)</span>
                      </h4>
                      <span className="font-mono text-zinc-400">
                        Total Pkg Cost: ₹{currentAggregation.packagingList.reduce((s, p) => s + p.totalEstimatedCost, 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="border border-zinc-900 rounded-xl overflow-hidden bg-zinc-950">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-zinc-900/60 text-zinc-400 font-semibold border-b border-zinc-900">
                          <tr>
                            <th className="py-2.5 px-3">Packaging Container</th>
                            <th className="py-2.5 px-3">1 Plate Qty</th>
                            <th className="py-2.5 px-3">{investTargetPlates} Plates Total</th>
                            <th className="py-2.5 px-3">Rate / Pc</th>
                            <th className="py-2.5 px-3 text-right">Estimated Cost</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900">
                          {currentAggregation.packagingList.map(pkg => (
                            <tr key={pkg.packagingItemId} className="hover:bg-zinc-900/30">
                              <td className="py-2.5 px-3 font-semibold text-white">{pkg.name}</td>
                              <td className="py-2.5 px-3 font-mono text-zinc-400">{pkg.quantityPerPlate} {pkg.unitType}</td>
                              <td className="py-2.5 px-3 font-mono text-yellow-400 font-bold">{pkg.totalRequiredQuantity} {pkg.unitType}</td>
                              <td className="py-2.5 px-3 font-mono text-zinc-500">₹{Number(pkg.pricePerPiece).toFixed(2)} / Pc</td>
                              <td className="py-2.5 px-3 font-mono text-emerald-400 font-bold text-right">₹{pkg.totalEstimatedCost.toLocaleString('en-IN')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: PROJECTION, DAYS TO PROFIT & STOCK INFLOW */}
              {investStep === 4 && (
                <div className="space-y-4">
                  {/* Top Cards: Total Invested & Total Profit prominently featured */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* TOTAL INVESTED */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-yellow-500/15 via-zinc-900 to-zinc-950 border-2 border-yellow-400/40 relative overflow-hidden shadow-lg space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs uppercase font-extrabold tracking-wider text-yellow-400 flex items-center gap-1.5">
                          <Coins className="w-4 h-4 text-yellow-400" />
                          Total Invested
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-yellow-400/10 text-yellow-400 text-[10px] font-mono font-bold border border-yellow-400/20">
                          {investTargetPlates} Plates Plan
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-white font-mono tracking-tight">
                          ₹{currentAggregation.totalInvestment.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-snug">
                        Stock capital for {currentAggregation.ingredientsList.length} ingredients + {currentAggregation.packagingList.length} packaging materials.
                      </p>
                    </div>

                    {/* TOTAL PROFIT */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-zinc-900 to-zinc-950 border-2 border-emerald-400/40 relative overflow-hidden shadow-lg space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs uppercase font-extrabold tracking-wider text-emerald-400 flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4 text-emerald-400" />
                          Total Profit
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-400/10 text-emerald-400 text-[10px] font-mono font-bold border border-emerald-400/20">
                          +{currentAggregation.roiPercentage}% ROI
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-emerald-400 font-mono tracking-tight">
                          ₹{currentAggregation.targetProfit.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-snug">
                        From projected revenue of <span className="text-white font-mono font-semibold">₹{currentAggregation.projectedRevenue.toLocaleString('en-IN')}</span> across {investTargetPlates} plates.
                      </p>
                    </div>
                  </div>

                  {/* Supporting Actions & Timeline Bar */}
                  <div className="p-4 bg-zinc-900/80 border border-zinc-800 rounded-2xl space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 flex-shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">Estimated Profit Timeline:</span>
                            <span className="text-xs font-mono font-black text-yellow-400">~{currentAggregation.estimatedDays} Days</span>
                          </div>
                          <p className="text-[11px] text-zinc-400">
                            Based on historical order velocity of ~{currentAggregation.velocityPerDay} plates/day
                          </p>
                        </div>
                      </div>

                      {/* Add Inventory & Add Packaging Buttons Right in Last Step */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddInventoryModalOpen(true);
                            setInvFormCategory('');
                            setInvFormItemName('');
                            setInvFormUnitValue('');
                            setInvFormAmount('');
                          }}
                          className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 border border-yellow-400/40 hover:border-yellow-400 text-yellow-400 hover:text-yellow-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Inventory</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddPackagingModalOpen(true);
                            setPkgFormContainer('');
                            setPkgFormUnitSize('');
                            setPkgFormTotalPrice('');
                          }}
                          className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 border border-purple-400/40 hover:border-purple-400 text-purple-400 hover:text-purple-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Packaging</span>
                        </button>
                      </div>
                    </div>

                    {/* Stock Inflow Checkbox (Direct DB stock update) */}
                    <div className="p-3 bg-zinc-950/70 border border-zinc-800/80 rounded-xl flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        id="autoAddStock"
                        checked={autoAddStockToDb}
                        onChange={e => setAutoAddStockToDb(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded accent-yellow-400 bg-zinc-900 cursor-pointer"
                      />
                      <label htmlFor="autoAddStock" className="cursor-pointer space-y-0.5">
                        <span className="font-bold text-white text-xs block">
                          Fund & Add Stock Directly to Database Inventory & Packaging
                        </span>
                        <span className="text-zinc-400 block text-[11px]">
                          When confirmed, the system instantly increments stock levels in your database tables, recording {selectedPartnerForInvest?.name || 'the partner'} as the legal owner of this material lot.
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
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
                {investStep < 4 ? (
                  <button
                    type="button"
                    disabled={
                      (investStep === 1 && !investPartnerId) ||
                      (investStep === 2 && investSelectedFoodItemIds.length === 0)
                    }
                    onClick={() => setInvestStep((investStep + 1) as any)}
                    className="flex items-center gap-1.5 px-5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold rounded-xl text-xs transition cursor-pointer shadow-md shadow-yellow-500/10"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmittingInvestment}
                    onClick={handleFinalizeInvestmentPlan}
                    className="flex items-center gap-2 px-6 py-2.5 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-black font-extrabold rounded-xl text-xs transition cursor-pointer shadow-lg shadow-yellow-500/20"
                  >
                    {isSubmittingInvestment ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Updating Stock & Saving Plan...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-black" />
                        <span>Confirm & Launch Investment Plan</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          DRAWER / MODAL: VIEW PLAN DETAILS
      ========================================== */}
      {viewingPlanDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-2xl p-6 space-y-5 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-yellow-400/10 text-yellow-400 font-bold uppercase tracking-wider">
                  Partner: {viewingPlanDetails.partnerName}
                </span>
                <h3 className="text-base font-bold text-white mt-1">{viewingPlanDetails.planTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingPlanDetails(null)}
                className="text-zinc-500 hover:text-white p-1 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] uppercase">Invested</span>
                  <span className="font-bold text-white font-mono text-sm">
                    ₹{viewingPlanDetails.totalInvestment.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] uppercase">Target Profit</span>
                  <span className="font-bold text-yellow-400 font-mono text-sm">
                    ₹{viewingPlanDetails.targetProfit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800">
                  <span className="text-zinc-500 block text-[10px] uppercase">Days to Goal</span>
                  <span className="font-bold text-emerald-400 font-mono text-sm">
                    ~{viewingPlanDetails.estimatedDays} Days
                  </span>
                </div>
              </div>

              {/* Ingredients Breakdown */}
              <div className="space-y-2">
                <span className="font-bold text-white uppercase tracking-wider text-[11px] block">
                  Funded Ingredients
                </span>
                <div className="border border-zinc-900 rounded-xl overflow-hidden bg-zinc-950">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900/60 text-zinc-400 font-semibold border-b border-zinc-900">
                      <tr>
                        <th className="py-2 px-3">Item</th>
                        <th className="py-2 px-3">Total Volume</th>
                        <th className="py-2 px-3 text-right">Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 font-mono">
                      {viewingPlanDetails.ingredients.map(ing => (
                        <tr key={ing.inventoryItemId}>
                          <td className="py-2 px-3 text-white font-sans">{ing.itemName}</td>
                          <td className="py-2 px-3 text-zinc-400">{ing.totalRequiredVolume} {ing.unit}</td>
                          <td className="py-2 px-3 text-emerald-400 font-bold text-right">₹{ing.totalEstimatedCost}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Packaging Breakdown */}
              <div className="space-y-2">
                <span className="font-bold text-white uppercase tracking-wider text-[11px] block">
                  Funded Packaging
                </span>
                <div className="border border-zinc-900 rounded-xl overflow-hidden bg-zinc-950">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900/60 text-zinc-400 font-semibold border-b border-zinc-900">
                      <tr>
                        <th className="py-2 px-3">Container</th>
                        <th className="py-2 px-3">Quantity</th>
                        <th className="py-2 px-3 text-right">Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 font-mono">
                      {viewingPlanDetails.packagings.map(pkg => (
                        <tr key={pkg.packagingItemId}>
                          <td className="py-2 px-3 text-white font-sans">{pkg.name}</td>
                          <td className="py-2 px-3 text-zinc-400">{pkg.totalRequiredQuantity} {pkg.unitType}</td>
                          <td className="py-2 px-3 text-emerald-400 font-bold text-right">₹{pkg.totalEstimatedCost}</td>
                        </tr>
                      ))}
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
                        className="absolute top-0 right-0 bg-red-600 hover:bg-red-700 text-white p-0.5 rounded-bl transition"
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
            {/* Header */}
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
              {/* Custom Date Checkbox */}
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

              {/* Select Container Dropdown */}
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

              {/* Unit Size & Unit Type Grid */}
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

              {/* Total Price & Calculated Price per piece */}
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

              {/* Upload Bill (Optional) */}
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
                        className="absolute top-0.5 right-0.5 bg-black/80 text-white rounded-full p-0.5 hover:bg-red-500 transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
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
    </div>
  );
};

export default InvestMore;
