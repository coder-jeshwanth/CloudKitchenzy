import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
  ChevronRight,
  MoreVertical,
  X,
  CheckCircle2,
  Trash2,
  Edit2,
  ArrowLeft,
  Upload,
  GripVertical,
  TrendingUp,
  Sparkles,
  Check,
  Loader2,
  Download,
  Printer,
  FileSpreadsheet,
  ChefHat
} from 'lucide-react';
import {
  fetchCategoriesAndItems,
  fetchAllIncomingInventory,
  fetchDeliveryApps,
  addMenuCategory,
  fetchMenuCategories,
  renameMenuCategory,
  deleteMenuCategory,
  reorderMenuCategories,
  addFoodItem,
  updateFoodItem,
  fetchAllFoodItems,
  deleteFoodItem,
  fetchPackagingAll,
  fetchAllPackagingPurchases,
  fetchRecipes,
  fetchRecipeById,
  fetchAllOutgoingInventory,
  fetchAllRecipeTransactions
} from '../apiConfig';
import type { RecipeDto, LinkedRecipeDto } from '../apiConfig';

export const normalizeUnit = (u?: string): string => {
  if (!u) return 'Kg';
  const clean = u.trim().toLowerCase();
  if (clean === 'gm' || clean === 'g' || clean === 'grams' || clean === 'gram') return 'gm';
  if (clean === 'kg' || clean === 'kgs' || clean === 'kilogram') return 'Kg';
  if (clean === 'ml' || clean === 'millilitre') return 'ml';
  if (clean === 'litre' || clean === 'liter' || clean === 'l' || clean === 'litres') return 'Litre';
  if (clean === 'piece' || clean === 'peice' || clean === 'pc' || clean === 'pcs') return 'Piece';
  return u;
};

export const normalizeFoodType = (type?: string): 'veg' | 'non-veg' | 'egg' => {
  if (!type) return 'veg';
  const clean = String(type).toLowerCase().replace(/[-_]/g, '').trim();
  if (clean === 'nonveg') return 'non-veg';
  if (clean === 'egg') return 'egg';
  return 'veg';
};

export const calculatePlatformPrice = (targetBaseCost: number, commissionPercent: number = 0, profitPercent: number = 0): number => {
  if (targetBaseCost <= 0) return 0;
  const comm = Math.min(Math.max(Number(commissionPercent) || 0, 0), 99);
  const profit = Math.max(Number(profitPercent) || 0, 0);
  const desiredPayout = targetBaseCost * (1 + profit / 100);
  const commFactor = (100 - comm) / 100;
  return Math.ceil(desiredPayout / commFactor);
};

export const calculatePlatformProfit = (price: number, targetBaseCost: number, commissionPercent: number = 0): number => {
  if (price <= 0) return 0;
  const comm = Math.min(Math.max(Number(commissionPercent) || 0, 0), 100);
  const cut = price * (comm / 100);
  const netPayout = price - cut;
  return Math.round((netPayout - targetBaseCost) * 100) / 100;
};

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

export const calculateVolumeCost = (volume: number | '', unit: string, rate: number, stdUnit: string): number => {
  const dUnit = (stdUnit || 'kg').toLowerCase().trim();
  const sUnit = (unit || 'kg').toLowerCase().trim();
  const rawVolume = typeof volume === 'number' ? volume : parseFloat(volume as any);
  let effectiveVolume = isNaN(rawVolume) ? 0 : rawVolume;

  if (sUnit === 'gm' && dUnit === 'kg') {
    effectiveVolume = effectiveVolume / 1000;
  } else if (sUnit === 'kg' && dUnit === 'gm') {
    effectiveVolume = effectiveVolume * 1000;
  } else if (sUnit === 'ml' && (dUnit === 'litre' || dUnit === 'liter' || dUnit === 'l')) {
    effectiveVolume = effectiveVolume / 1000;
  } else if ((sUnit === 'litre' || sUnit === 'liter' || sUnit === 'l') && dUnit === 'ml') {
    effectiveVolume = effectiveVolume * 1000;
  } else if (sUnit === 'gm' && (dUnit === 'piece' || dUnit === 'peice' || dUnit === 'pc' || dUnit === 'pcs')) {
    effectiveVolume = effectiveVolume / 100;
  } else if (sUnit === 'kg' && (dUnit === 'piece' || dUnit === 'peice' || dUnit === 'pc' || dUnit === 'pcs')) {
    effectiveVolume = effectiveVolume * 10;
  }
  return Math.round(effectiveVolume * rate * 100) / 100;
};

export const convertVolumeToStd = (vol: number, fromUnit: string, stdUnit: string): number => {
  const s = (fromUnit || '').toLowerCase().trim();
  const d = (stdUnit || 'kg').toLowerCase().trim();
  if (s === d) return vol;
  if (s === 'gm' && (d === 'kg' || d === 'kilogram' || d === 'kgs')) return vol / 1000;
  if ((s === 'kg' || s === 'kilogram' || s === 'kgs') && s !== d && d === 'gm') return vol * 1000;
  if (s === 'ml' && (d === 'litre' || d === 'liter' || d === 'l' || d === 'litres')) return vol / 1000;
  if ((s === 'litre' || s === 'liter' || s === 'l' || s === 'litres') && s !== d && d === 'ml') return vol * 1000;
  if (s === 'gm' && (d === 'piece' || d === 'peice' || d === 'pc' || d === 'pcs')) return vol / 100;
  if ((s === 'kg' || s === 'kilogram' || s === 'kgs') && (d === 'piece' || d === 'peice' || d === 'pc' || d === 'pcs')) return vol * 10;
  return vol;
};

export interface IncreasedCostItem {
  id: number;
  name: string;
  category?: string;
  type: 'inventory' | 'packaging';
  previousRate: number;
  currentRate: number;
  rateDiff: number;
  percentChange: number;
  unitDisplay: string;
}

export interface AffectedFoodItemUpdate {
  item: MenuItem;
  increasedIngredients: {
    id: number;
    name: string;
    oldRate: number;
    newRate: number;
    unit: string;
  }[];
  increasedPackagings: {
    id: number;
    name: string;
    oldRate: number;
    newRate: number;
    unit: string;
  }[];
  oldCost: number;
  newCost: number;
  costDiff: number;
  percentCostIncrease: number;
  oldTargetPrice: number;
  newTargetPrice: number;
  channelPrices: {
    channelName: string;
    oldPrice: number;
    priceIncrease?: number;
    newCalculatedPrice: number;
    commissionPercentage: number;
    profitAmount: number;
  }[];
  variants?: {
    variantId?: string;
    variantName: string;
    oldCost: number;
    newCost: number;
    channelPrices: {
      channelName: string;
      oldPrice: number;
      priceIncrease?: number;
      newCalculatedPrice: number;
      commissionPercentage: number;
      profitAmount: number;
    }[];
  }[];
}

export interface MenuCategory {
  id: number;
  name: string;
  orderNumber?: number;
}

export interface LinkedIngredient {
  inventoryItemId: number;
  volume: number | '';
  unit: string;
}

export interface LinkedPackaging {
  packagingItemId: number;
  packagingItemName?: string;
  quantity: number | '';
  unitType: string;
  pricePerPiece?: number;
  cost: number;
}

export interface PackagingOption {
  id: number;
  name: string;
  unitSize: number;
  unitType: string;
  pricePerPiece: number;
  currentStock: number;
  imageUrl?: string;
}

export interface MarkupCondition {
  id: string;
  name: string;
  percentage: number | '';
}

export interface VariantIngredient {
  inventoryItemId: number;
  volume: number | '';
  unit: string;
}

export interface ItemVariant {
  id: string;
  name: string;
  packagingItemId?: number | null;
  packagingItemName?: string;
  packagingCost?: number | '';
  packagings?: LinkedPackaging[];
  prices: { [platform: string]: number | '' };
  ingredients: VariantIngredient[];
  recipes?: LinkedRecipeDto[];
}

export interface MenuItem {
  id: number;
  categoryIds: number[];
  name: string;
  description: string;
  price: string;
  isVeg: 'veg' | 'non-veg' | 'egg';
  foodType?: string;
  imageUrl?: string;
  linkedIngredients: LinkedIngredient[];
  linkedPackagings?: LinkedPackaging[];
  linkedRecipes?: LinkedRecipeDto[];
  offlinePrice: number;
  zomatoPrice: number;
  swiggyPrice: number;
  ownlyPrice: number;
  conditions: MarkupCondition[];
  variants?: ItemVariant[];
  channelPrices?: { channelName: string; price: number; commissionPercentage: number; profitAmount: number; variantId?: number }[];
  competitorPrices?: { deliveryApp: string; restaurantName: string; price: number | '' }[];
  profitAnalyses?: { channelName: string; averageMarketPrice: number; commissionPercentage: number; platformCut: number; netPayout: number; projectedProfit: number; profitMarginPercentage: number }[];
}

export interface InventoryItemOption {
  id: number;
  name: string;
  category: string;
  unit: string;
  costPerUnit: number;
}

export interface CompetitorPriceInput {
  restaurantName: string;
  price: number | '';
}

const MenuComponent: React.FC = () => {
  // State Lists
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);

  // Competitor Benchmark Prices (keyed by platform name)
  const [competitorInputs, setCompetitorInputs] = useState<{
    [platformName: string]: CompetitorPriceInput[];
  }>({});

  // Selected Category
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(0);
  const [categorySearchTerm, setCategorySearchTerm] = useState<string>('');

  // Drag and drop state for Categories reordering
  const [draggedCategoryIndex, setDraggedCategoryIndex] = useState<number | null>(null);
  const [dragOverCategoryIndex, setDragOverCategoryIndex] = useState<number | null>(null);

  // Flat Inventory Options (from DB)
  const [inventoryOptions, setInventoryOptions] = useState<InventoryItemOption[]>([]);
  const [packagingOptions, setPackagingOptions] = useState<PackagingOption[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Layout View State: adding/editing item slides in a form in place of the items list
  const [isAddingItem, setIsAddingItem] = useState<boolean>(false);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);

  // Modals
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState<boolean>(false);
  const [isEditCategoryOpen, setIsEditCategoryOpen] = useState<boolean>(false);

  // Category Forms
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [editCategoryId, setEditCategoryId] = useState<number | null>(null);
  const [editCategoryName, setEditCategoryName] = useState<string>('');

  // Item Form Fields
  const [formItemName, setFormItemName] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formFoodType, setFormFoodType] = useState<'veg' | 'non-veg' | 'egg'>('veg');
  const [formCategoryIds, setFormCategoryIds] = useState<number[]>([selectedCategoryId]);
  const [formImageUrl, setFormImageUrl] = useState<string>('');
  const [formIngredients, setFormIngredients] = useState<LinkedIngredient[]>([]);
  const [formPackagings, setFormPackagings] = useState<LinkedPackaging[]>([]);
  const [availableRecipes, setAvailableRecipes] = useState<RecipeDto[]>([]);
  const [formLinkedRecipes, setFormLinkedRecipes] = useState<LinkedRecipeDto[]>([]);
  
  // Custom Pricing Condition markups
  const [formConditions, setFormConditions] = useState<MarkupCondition[]>([]);

  // Has the user manually overridden the price?
  const [hasOverriddenPrice, setHasOverriddenPrice] = useState<boolean>(false);

  // Platforms integration synced with Settings
  const [platforms, setPlatforms] = useState<{ id: string; name: string; commission: number; profitPercentage?: number }[]>([]);

  // Variant States
  const [hasVariants, setHasVariants] = useState<boolean>(false);
  const [formVariants, setFormVariants] = useState<ItemVariant[]>([]);
  const [customPlatformPrices, setCustomPlatformPrices] = useState<{ [platformName: string]: number | '' }>({});

  // Price Increase Alert & Batch Price Update States
  const [incomingTransactions, setIncomingTransactions] = useState<any[]>([]);
  const [packagingPurchases, setPackagingPurchases] = useState<any[]>([]);
  const [increasedCostItems, setIncreasedCostItems] = useState<IncreasedCostItem[]>([]);
  const [affectedFoodItems, setAffectedFoodItems] = useState<AffectedFoodItemUpdate[]>([]);
  const [isStatsCardDismissed, setIsStatsCardDismissed] = useState<boolean>(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState<boolean>(false);
  const [previewSearchTerm, setPreviewSearchTerm] = useState<string>('');
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [customProposedPrices, setCustomProposedPrices] = useState<{ [itemId: number]: { [channelName: string]: number } }>({});
  const [customVariantPrices, setCustomVariantPrices] = useState<{ [variantKey: string]: { [channelName: string]: number } }>({});
  const [isApplyingBatchPrices, setIsApplyingBatchPrices] = useState<boolean>(false);
  const [applyProgress, setApplyProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const [ackVersion, setAckVersion] = useState<number>(0);

  // Description Autofill States
  const [isAutofillingDescription, setIsAutofillingDescription] = useState<boolean>(false);
  const [isBatchAutofilling, setIsBatchAutofilling] = useState<boolean>(false);

  // Wastage Tracking States & Toggle
  const [outgoingTransactions, setOutgoingTransactions] = useState<any[]>([]);
  const [recipeTransactions, setRecipeTransactions] = useState<any[]>([]);
  const [includeWastage, setIncludeWastage] = useState<boolean>(false);

  // Download Menu Price List States
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState<boolean>(false);
  const [selectedDownloadPlatform, setSelectedDownloadPlatform] = useState<string>('Offline');
  const [downloadCategoryScope, setDownloadCategoryScope] = useState<'all' | number>('all');

  // Helper to read acknowledged cost levels from localStorage
  const getAcknowledgedCosts = (): Record<string, number> => {
    try {
      const raw = localStorage.getItem('hungryyard_acknowledged_costs');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  // Load platforms on mount
  useEffect(() => {
    const loadPlatforms = async () => {
      try {
        const data = await fetchDeliveryApps();
        const formatted = data.map((p: any) => ({
          id: String(p.id),
          name: p.name,
          commission: p.commission !== undefined ? p.commission : (p.overallPercentage !== undefined ? p.overallPercentage : p.overallPercentrage),
          profitPercentage: p.profitPercentage !== undefined ? p.profitPercentage : 0
        }));
        setPlatforms(formatted);
      } catch (err: any) {
        console.error("Failed to load platforms from API in Menu, using local storage", err);
        const saved = localStorage.getItem('deliveryPlatforms');
        if (saved) {
          setPlatforms(JSON.parse(saved));
        } else {
          setPlatforms([
            { id: '1', name: 'Zomato', commission: 25 },
            { id: '2', name: 'Swiggy', commission: 25 },
            { id: '3', name: 'Ownly', commission: 0 }
          ]);
        }
      }
    };
    loadPlatforms();
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeCategoryDropdown, setActiveCategoryDropdown] = useState<number | null>(null);

  // Fetch Inventory and Packaging options (component-level reusable functions)
  const loadInventoryData = async () => {
    try {
      const catsData = await fetchCategoriesAndItems();
      const incomingData = await fetchAllIncomingInventory();
      setIncomingTransactions(incomingData);

      const flatOptions: InventoryItemOption[] = [];
      catsData.forEach((cat: any) => {
        if (cat.items && Array.isArray(cat.items)) {
          cat.items.forEach((item: any) => {
            const txs = incomingData.filter((tx: any) => tx.itemId === item.id);
            let costPerUnit = 40; // Default fallback cost
            let unitType = 'Kg';

            if (txs.length > 0) {
              const sorted = [...txs].sort((a: any, b: any) => b.id - a.id);
              const latest = sorted[0];
              const rateInfo = calculateStandardUnitRate(latest.unitSize, latest.unitType, latest.amount);
              costPerUnit = rateInfo.rate > 0 ? rateInfo.rate : (latest.amount / (latest.unitSize || 1));
              unitType = rateInfo.stdUnit || latest.unitType || 'Kg';
            }

            flatOptions.push({
              id: item.id,
              name: item.name,
              category: cat.name,
              unit: unitType,
              costPerUnit: costPerUnit
            });
          });
        }
      });
      setInventoryOptions(flatOptions);

      // Load wastage / expired outgoing data for wastage surcharge toggle
      const outgoing = await fetchAllOutgoingInventory().catch(() => []);
      setOutgoingTransactions(Array.isArray(outgoing) ? outgoing : []);
      const recipeTxs = await fetchAllRecipeTransactions().catch(() => []);
      setRecipeTransactions(Array.isArray(recipeTxs) ? recipeTxs : []);
    } catch (err) {
      console.error('Failed to load inventory items and costs', err);
    }
  };

  const loadPackagingData = async () => {
    try {
      const pkgs = await fetchPackagingAll();
      setPackagingOptions(pkgs.map((p: any) => ({
        id: p.id,
        name: p.name,
        unitSize: p.unitSize || 1,
        unitType: p.unitType || 'Piece',
        pricePerPiece: p.pricePerPiece || 0,
        currentStock: p.currentStock || 0,
        imageUrl: p.imageUrl
      })));
      const purchases = await fetchAllPackagingPurchases().catch(() => []);
      setPackagingPurchases(purchases || []);
    } catch (err) {
      console.error('Failed to load packaging items in Menu', err);
    }
  };

  useEffect(() => {
    loadInventoryData();
    loadPackagingData();
  }, []);

  const loadMenuAndCategories = async () => {
    try {
      const [cats, items, recs] = await Promise.all([
        fetchMenuCategories(),
        fetchAllFoodItems(),
        fetchRecipes().catch(() => [])
      ]);
      setCategories(cats);
      if (Array.isArray(recs)) {
        setAvailableRecipes(recs);
      }
      if (cats.length > 0) {
        setSelectedCategoryId(prev => (prev && cats.some((c: any) => c.id === prev) ? prev : cats[0].id));
      }

      const mapped: MenuItem[] = items.map((item: any) => {
        return {
          id: item.id,
          categoryIds: item.categoryIds || [],
          name: item.name,
          description: item.description || '',
          price: '0',
          isVeg: normalizeFoodType(item.foodType),
          imageUrl: item.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500',
          linkedIngredients: (item.linkedIngredients || []).map((ing: any) => ({
            inventoryItemId: ing.inventoryItemId,
            volume: ing.unitSize !== undefined && ing.unitSize !== null ? ing.unitSize : '',
            unit: normalizeUnit(ing.unitType) || 'Kg'
          })),
          linkedPackagings: (item.linkedPackagings || []).map((pkg: any) => ({
            packagingItemId: pkg.packagingItemId,
            packagingItemName: pkg.packagingItemName,
            quantity: pkg.quantity !== undefined && pkg.quantity !== null ? pkg.quantity : 1,
            unitType: pkg.unitType || 'Piece',
            pricePerPiece: pkg.pricePerPiece || 0,
            cost: pkg.cost || 0
          })),
          linkedRecipes: (item.linkedRecipes || []).map((r: any) => ({
            id: r.id,
            recipeId: r.recipeId,
            recipeName: r.recipeName,
            recipeUnits: r.recipeUnits !== undefined && r.recipeUnits !== null ? r.recipeUnits : 1.0,
            unit: r.unit || 'kg',
            cost: r.cost || 0
          })),
          offlinePrice: 0,
          zomatoPrice: 0,
          swiggyPrice: 0,
          ownlyPrice: 0,
          conditions: (item.conditions || []).map((c: any) => ({
            id: String(c.id || Date.now()),
            name: c.name,
            percentage: c.percentage !== undefined && c.percentage !== null ? c.percentage : ''
          })),
          variants: item.isVariant ? (item.variants || []).map((v: any) => {
            const vPrices: { [platform: string]: number | '' } = {};
            (v.channelPrices || []).forEach((cp: any) => {
              if (cp.channelName) {
                vPrices[cp.channelName] = cp.price !== undefined && cp.price !== null ? cp.price : '';
                if (cp.channelName.toLowerCase() === 'offline') {
                  vPrices['Offline'] = cp.price !== undefined && cp.price !== null ? cp.price : '';
                }
              }
            });
            const varPkgs: LinkedPackaging[] = (v.packagings && v.packagings.length > 0)
              ? v.packagings.map((pkg: any) => ({
                  packagingItemId: pkg.packagingItemId,
                  packagingItemName: pkg.packagingItemName || '',
                  quantity: pkg.quantity !== undefined && pkg.quantity !== null ? pkg.quantity : 1,
                  unitType: pkg.unitType || 'Piece',
                  pricePerPiece: pkg.pricePerPiece || 0,
                  cost: pkg.cost || 0
                }))
              : (v.packagingItemId ? [{
                  packagingItemId: v.packagingItemId,
                  packagingItemName: v.packagingItemName || '',
                  quantity: 1,
                  unitType: 'Piece',
                  pricePerPiece: typeof v.packagingCost === 'number' ? v.packagingCost : 0,
                  cost: typeof v.packagingCost === 'number' ? v.packagingCost : 0
                }] : []);

            return {
              id: String(v.id || Date.now()),
              name: v.variantName,
              packagingItemId: v.packagingItemId || (varPkgs[0]?.packagingItemId || null),
              packagingItemName: v.packagingItemName || (varPkgs[0]?.packagingItemName || ''),
              packagingCost: v.packagingCost !== undefined && v.packagingCost !== null ? v.packagingCost : '',
              packagings: varPkgs,
              prices: vPrices,
              ingredients: (v.ingredients || []).map((ing: any) => ({
                inventoryItemId: ing.inventoryItemId,
                volume: ing.unitSize !== undefined && ing.unitSize !== null ? ing.unitSize : '',
                unit: normalizeUnit(ing.unitType) || 'Kg'
              })),
              recipes: (v.linkedRecipes || v.recipes || []).map((r: any) => ({
                id: r.id,
                recipeId: r.recipeId,
                recipeName: r.recipeName,
                recipeUnits: r.recipeUnits !== undefined && r.recipeUnits !== null ? r.recipeUnits : 1.0,
                unit: r.unit || 'kg',
                cost: r.cost || 0
              }))
            };
          }) : undefined,
          channelPrices: (item.channelPrices || []).map((cp: any) => ({
            channelName: cp.channelName,
            price: cp.price,
            commissionPercentage: cp.commissionPercentage || 0,
            profitAmount: cp.profitAmount || 0,
            variantId: cp.variantId
          })),
          competitorPrices: (item.competitorPrices || []).map((cp: any) => ({
            deliveryApp: cp.deliveryApp || cp.deliveryAppName || '',
            restaurantName: cp.restaurantName || '',
            price: cp.price !== undefined && cp.price !== null ? cp.price : ''
          })),
          profitAnalyses: (item.profitAnalyses || []).map((pa: any) => ({
            channelName: pa.channelName,
            averageMarketPrice: pa.averageMarketPrice || 0,
            commissionPercentage: pa.commissionPercentage || 0,
            platformCut: pa.platformCut || 0,
            netPayout: pa.netPayout || 0,
            projectedProfit: pa.projectedProfit || 0,
            profitMarginPercentage: pa.profitMarginPercentage || 0
          }))
        };
      });
      setMenuItems(mapped);
    } catch (err) {
      console.error('Failed to load menu categories and food items', err);
    }
  };

  useEffect(() => {
    loadMenuAndCategories();
  }, []);

  // ================= PRICE INCREASE DETECTION & AFFECTED FOOD ITEMS =================
  useEffect(() => {
    if (menuItems.length === 0 || inventoryOptions.length === 0) {
      setIncreasedCostItems([]);
      setAffectedFoodItems([]);
      return;
    }

    // 1. Find increased inventory items (matches red trend in Inventory page)
    const ackCosts = getAcknowledgedCosts();
    const increasedList: IncreasedCostItem[] = [];
    const increasedInvMap = new Map<number, {
      oldRate: number;
      newRate: number;
      stdUnit: string;
      diff: number;
      percent: number;
      name: string;
    }>();

    inventoryOptions.forEach(opt => {
      const itemIncoming = incomingTransactions.filter((tx: any) => tx.itemId === opt.id);
      if (itemIncoming.length > 1) {
        const sorted = [...itemIncoming].sort((a: any, b: any) => b.id - a.id);
        const latest = sorted[0];
        const prev = sorted[1];
        const latestRateInfo = calculateStandardUnitRate(latest.unitSize, latest.unitType, latest.amount);
        const prevRateInfo = calculateStandardUnitRate(prev.unitSize, prev.unitType, prev.amount);

        if (prevRateInfo.rate > 0 && latestRateInfo.rate > 0) {
          const ackKey = `inv_${opt.id}`;
          const ackRate = ackCosts[ackKey];
          // If user previously chose to leave/keep prices at or above this rate, skip alerting unless rate rose even higher
          if (ackRate !== undefined && latestRateInfo.rate <= ackRate + 0.001) {
            return;
          }

          const diff = latestRateInfo.rate - prevRateInfo.rate;
          if (diff > 0.005) {
            const percent = ((latestRateInfo.rate - prevRateInfo.rate) / prevRateInfo.rate) * 100;
            increasedList.push({
              id: opt.id,
              name: opt.name,
              category: opt.category,
              type: 'inventory',
              previousRate: prevRateInfo.rate,
              currentRate: latestRateInfo.rate,
              rateDiff: diff,
              percentChange: percent,
              unitDisplay: `/${latestRateInfo.stdUnit}`
            });
            increasedInvMap.set(opt.id, {
              oldRate: prevRateInfo.rate,
              newRate: latestRateInfo.rate,
              stdUnit: latestRateInfo.stdUnit,
              diff,
              percent,
              name: opt.name
            });
          }
        }
      }
    });

    // 2. Find increased packaging items
    const increasedPkgMap = new Map<number, {
      oldRate: number;
      newRate: number;
      diff: number;
      percent: number;
      name: string;
      unitType: string;
    }>();

    packagingOptions.forEach(pkg => {
      const itemPurchases = packagingPurchases.filter((p: any) => p.packagingItemId === pkg.id);
      if (itemPurchases.length > 1) {
        const sorted = [...itemPurchases].sort((a: any, b: any) => b.id - a.id);
        const latest = sorted[0];
        const prev = sorted[1];
        const latestRate = latest.pricePerPiece || (latest.totalPrice && latest.unitSize ? latest.totalPrice / latest.unitSize : 0);
        const prevRate = prev.pricePerPiece || (prev.totalPrice && prev.unitSize ? prev.totalPrice / prev.unitSize : 0);

        if (prevRate > 0 && latestRate > 0) {
          const ackKey = `pkg_${pkg.id}`;
          const ackRate = ackCosts[ackKey];
          // If user previously chose to leave/keep prices at or above this rate, skip alerting unless rate rose even higher
          if (ackRate !== undefined && latestRate <= ackRate + 0.001) {
            return;
          }

          const diff = latestRate - prevRate;
          if (diff > 0.005) {
            const percent = ((latestRate - prevRate) / prevRate) * 100;
            increasedList.push({
              id: pkg.id,
              name: pkg.name,
              type: 'packaging',
              previousRate: prevRate,
              currentRate: latestRate,
              rateDiff: diff,
              percentChange: percent,
              unitDisplay: `/${pkg.unitType || 'piece'}`
            });
            increasedPkgMap.set(pkg.id, {
              oldRate: prevRate,
              newRate: latestRate,
              diff,
              percent,
              name: pkg.name,
              unitType: pkg.unitType || 'Piece'
            });
          }
        }
      }
    });

    setIncreasedCostItems(increasedList);

    if (increasedList.length === 0) {
      setAffectedFoodItems([]);
      return;
    }

    const getIngredientRate = (itemId: number, useNew: boolean) => {
      if (increasedInvMap.has(itemId)) {
        const inc = increasedInvMap.get(itemId)!;
        return { rate: useNew ? inc.newRate : inc.oldRate, stdUnit: inc.stdUnit };
      }
      const opt = inventoryOptions.find(o => o.id === itemId);
      return { rate: opt?.costPerUnit || 0, stdUnit: opt?.unit || 'Kg' };
    };

    const getPackagingRate = (pkgId: number, useNew: boolean) => {
      if (increasedPkgMap.has(pkgId)) {
        const inc = increasedPkgMap.get(pkgId)!;
        return useNew ? inc.newRate : inc.oldRate;
      }
      const opt = packagingOptions.find(o => o.id === pkgId);
      return opt?.pricePerPiece || 0;
    };

    // 3. Find affected food items linked to increased inventory or packaging
    const affectedList: AffectedFoodItemUpdate[] = [];

    menuItems.forEach(menuItem => {
      const isVar = Boolean(menuItem.variants && menuItem.variants.length > 0);

      const usedIncreasedIngredients: {
        id: number;
        name: string;
        oldRate: number;
        newRate: number;
        unit: string;
      }[] = [];

      const usedIncreasedPackagings: {
        id: number;
        name: string;
        oldRate: number;
        newRate: number;
        unit: string;
      }[] = [];

      if (!isVar) {
        (menuItem.linkedIngredients || []).forEach(ing => {
          if (increasedInvMap.has(ing.inventoryItemId)) {
            const inc = increasedInvMap.get(ing.inventoryItemId)!;
            if (!usedIncreasedIngredients.some(i => i.id === ing.inventoryItemId)) {
              usedIncreasedIngredients.push({
                id: ing.inventoryItemId,
                name: inc.name,
                oldRate: inc.oldRate,
                newRate: inc.newRate,
                unit: inc.stdUnit
              });
            }
          }
        });

        (menuItem.linkedPackagings || []).forEach(pkg => {
          if (increasedPkgMap.has(pkg.packagingItemId)) {
            const inc = increasedPkgMap.get(pkg.packagingItemId)!;
            if (!usedIncreasedPackagings.some(p => p.id === pkg.packagingItemId)) {
              usedIncreasedPackagings.push({
                id: pkg.packagingItemId,
                name: inc.name,
                oldRate: inc.oldRate,
                newRate: inc.newRate,
                unit: inc.unitType
              });
            }
          }
        });
      } else {
        (menuItem.variants || []).forEach(v => {
          (v.ingredients || []).forEach(ing => {
            if (increasedInvMap.has(ing.inventoryItemId)) {
              const inc = increasedInvMap.get(ing.inventoryItemId)!;
              if (!usedIncreasedIngredients.some(i => i.id === ing.inventoryItemId)) {
                usedIncreasedIngredients.push({
                  id: ing.inventoryItemId,
                  name: inc.name,
                  oldRate: inc.oldRate,
                  newRate: inc.newRate,
                  unit: inc.stdUnit
                });
              }
            }
          });
          (v.packagings || []).forEach(pkg => {
            if (increasedPkgMap.has(pkg.packagingItemId)) {
              const inc = increasedPkgMap.get(pkg.packagingItemId)!;
              if (!usedIncreasedPackagings.some(p => p.id === pkg.packagingItemId)) {
                usedIncreasedPackagings.push({
                  id: pkg.packagingItemId,
                  name: inc.name,
                  oldRate: inc.oldRate,
                  newRate: inc.newRate,
                  unit: inc.unitType
                });
              }
            }
          });
          if (v.packagingItemId && increasedPkgMap.has(v.packagingItemId)) {
            const inc = increasedPkgMap.get(v.packagingItemId)!;
            if (!usedIncreasedPackagings.some(p => p.id === v.packagingItemId!)) {
              usedIncreasedPackagings.push({
                id: v.packagingItemId,
                name: inc.name,
                oldRate: inc.oldRate,
                newRate: inc.newRate,
                unit: inc.unitType
              });
            }
          }
        });
      }

      if (usedIncreasedIngredients.length === 0 && usedIncreasedPackagings.length === 0) {
        return;
      }

      const itemMarkup = (menuItem.conditions || []).reduce((acc, c) => acc + (typeof c.percentage === 'number' ? c.percentage : (parseFloat(c.percentage as any) || 0)), 0);

      if (!isVar) {
        let oldIngCost = 0;
        let newIngCost = 0;
        (menuItem.linkedIngredients || []).forEach(ing => {
          const oldInfo = getIngredientRate(ing.inventoryItemId, false);
          const newInfo = getIngredientRate(ing.inventoryItemId, true);
          oldIngCost += calculateVolumeCost(ing.volume, ing.unit, oldInfo.rate, oldInfo.stdUnit);
          newIngCost += calculateVolumeCost(ing.volume, ing.unit, newInfo.rate, newInfo.stdUnit);
        });

        let oldPkgCost = 0;
        let newPkgCost = 0;
        (menuItem.linkedPackagings || []).forEach(pkg => {
          const oldRate = getPackagingRate(pkg.packagingItemId, false);
          const newRate = getPackagingRate(pkg.packagingItemId, true);
          const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1);
          oldPkgCost += qty * oldRate;
          newPkgCost += qty * newRate;
        });

        const oldCost = Math.round((oldIngCost + oldPkgCost) * 100) / 100;
        const newCost = Math.round((newIngCost + newPkgCost) * 100) / 100;
        const costDiff = Math.round((newCost - oldCost) * 100) / 100;
        const percentCostIncrease = oldCost > 0 ? (costDiff / oldCost) * 100 : 0;

        const oldTargetPrice = Math.round(oldCost * (1 + itemMarkup / 100));
        const newTargetPrice = Math.round(newCost * (1 + itemMarkup / 100));
        const targetIncrease = Math.round((newTargetPrice - oldTargetPrice) * 100) / 100;

        const channelPricesList = platforms.map(p => {
          const existingCp = (menuItem.channelPrices || []).slice().reverse().find(cp => cp.channelName && cp.channelName.toLowerCase() === p.name.toLowerCase());
          const oldPrice = (existingCp && existingCp.price > 0)
            ? existingCp.price
            : calculatePlatformPrice(oldTargetPrice, p.commission, p.profitPercentage);

          const platformIncrease = costDiff > 0
            ? calculatePlatformPrice(targetIncrease > 0 ? targetIncrease : costDiff, p.commission, p.profitPercentage)
            : 0;

          const newCalculatedPrice = oldPrice > 0
            ? oldPrice + platformIncrease
            : calculatePlatformPrice(newTargetPrice, p.commission, p.profitPercentage);

          const profit = calculatePlatformProfit(newCalculatedPrice, newTargetPrice, p.commission);

          return {
            channelName: p.name,
            oldPrice,
            priceIncrease: platformIncrease,
            newCalculatedPrice,
            commissionPercentage: Number(p.commission) || 0,
            profitAmount: profit
          };
        });

        const hasPriceIncrease = channelPricesList.some(cp => cp.newCalculatedPrice > cp.oldPrice);
        const isCostIncreased = costDiff > 0.05;

        if (isCostIncreased || hasPriceIncrease) {
          affectedList.push({
            item: menuItem,
            increasedIngredients: usedIncreasedIngredients,
            increasedPackagings: usedIncreasedPackagings,
            oldCost,
            newCost,
            costDiff,
            percentCostIncrease,
            oldTargetPrice,
            newTargetPrice,
            channelPrices: channelPricesList
          });
        }
      } else {
        let maxOldCost = 0;
        let maxNewCost = 0;
        const variantList = (menuItem.variants || []).map(v => {
          let vOldIngCost = 0;
          let vNewIngCost = 0;
          (v.ingredients || []).forEach(ing => {
            const oldInfo = getIngredientRate(ing.inventoryItemId, false);
            const newInfo = getIngredientRate(ing.inventoryItemId, true);
            vOldIngCost += calculateVolumeCost(ing.volume, ing.unit, oldInfo.rate, oldInfo.stdUnit);
            vNewIngCost += calculateVolumeCost(ing.volume, ing.unit, newInfo.rate, newInfo.stdUnit);
          });

          let vOldPkgCost = 0;
          let vNewPkgCost = 0;
          if (v.packagings && v.packagings.length > 0) {
            v.packagings.forEach(pkg => {
              const oldRate = getPackagingRate(pkg.packagingItemId, false);
              const newRate = getPackagingRate(pkg.packagingItemId, true);
              const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1);
              vOldPkgCost += qty * oldRate;
              vNewPkgCost += qty * newRate;
            });
          } else if (v.packagingItemId) {
            const oldRate = getPackagingRate(v.packagingItemId, false);
            const newRate = getPackagingRate(v.packagingItemId, true);
            vOldPkgCost += oldRate;
            vNewPkgCost += newRate;
          }

          const vOldCost = Math.round((vOldIngCost + vOldPkgCost) * 100) / 100;
          const vNewCost = Math.round((vNewIngCost + vNewPkgCost) * 100) / 100;
          if (vOldCost > maxOldCost) maxOldCost = vOldCost;
          if (vNewCost > maxNewCost) maxNewCost = vNewCost;

          const vOldTarget = Math.round(vOldCost * (1 + itemMarkup / 100));
          const vNewTarget = Math.round(vNewCost * (1 + itemMarkup / 100));
          const vCostDiff = Math.round((vNewCost - vOldCost) * 100) / 100;
          const vTargetIncrease = Math.round((vNewTarget - vOldTarget) * 100) / 100;

          const varChannels = platforms.map(p => {
            const pPriceVal = v.prices?.[p.name] !== undefined && v.prices?.[p.name] !== ''
              ? v.prices[p.name]
              : Object.entries(v.prices || {}).find(([k]) => k.toLowerCase() === p.name.toLowerCase())?.[1];
            const existingPrice = (pPriceVal !== undefined && pPriceVal !== '' && !isNaN(Number(pPriceVal)))
              ? Number(pPriceVal)
              : calculatePlatformPrice(vOldTarget, p.commission, p.profitPercentage);

            const platformIncrease = vCostDiff > 0
              ? calculatePlatformPrice(vTargetIncrease > 0 ? vTargetIncrease : vCostDiff, p.commission, p.profitPercentage)
              : 0;

            const newCalculatedPrice = existingPrice > 0
              ? existingPrice + platformIncrease
              : calculatePlatformPrice(vNewTarget, p.commission, p.profitPercentage);

            const profit = calculatePlatformProfit(newCalculatedPrice, vNewTarget, p.commission);

            return {
              channelName: p.name,
              oldPrice: existingPrice,
              priceIncrease: platformIncrease,
              newCalculatedPrice,
              commissionPercentage: Number(p.commission) || 0,
              profitAmount: profit
            };
          });

          return {
            variantId: v.id,
            variantName: v.name,
            oldCost: vOldCost,
            newCost: vNewCost,
            channelPrices: varChannels
          };
        });

        const costDiff = Math.round((maxNewCost - maxOldCost) * 100) / 100;
        const percentCostIncrease = maxOldCost > 0 ? (costDiff / maxOldCost) * 100 : 0;
        const oldTargetPrice = Math.round(maxOldCost * (1 + itemMarkup / 100));
        const newTargetPrice = Math.round(maxNewCost * (1 + itemMarkup / 100));

        const hasVariantPriceIncrease = variantList.some(v => v.channelPrices.some(cp => cp.newCalculatedPrice > cp.oldPrice));

        if (costDiff > 0.05 || hasVariantPriceIncrease) {
          affectedList.push({
            item: menuItem,
            increasedIngredients: usedIncreasedIngredients,
            increasedPackagings: usedIncreasedPackagings,
            oldCost: maxOldCost,
            newCost: maxNewCost,
            costDiff,
            percentCostIncrease,
            oldTargetPrice,
            newTargetPrice,
            channelPrices: [],
            variants: variantList
          });
        }
      }
    });

    setAffectedFoodItems(affectedList);
    setSelectedItemIds(affectedList.map(a => a.item.id));
  }, [menuItems, inventoryOptions, packagingOptions, incomingTransactions, packagingPurchases, platforms, ackVersion]);

  // Handler to leave/keep current prices without applying new updates
  // Persists current cost levels to localStorage so user won't be alerted until costs rise higher
  const handleLeavePrices = () => {
    try {
      const currentAcks = getAcknowledgedCosts();
      increasedCostItems.forEach(mat => {
        const key = mat.type === 'inventory' ? `inv_${mat.id}` : `pkg_${mat.id}`;
        currentAcks[key] = mat.currentRate;
      });
      localStorage.setItem('hungryyard_acknowledged_costs', JSON.stringify(currentAcks));
      setAckVersion(v => v + 1);
      setIsPreviewModalOpen(false);
      setIsStatsCardDismissed(true);
      if (triggerToast) {
        triggerToast('Current prices kept as is. You will only be alerted if costs rise again.');
      }
    } catch (err) {
      console.error('Failed to save acknowledged costs', err);
    }
  };

  // Handlers for proposed price changes in Preview Modal
  const handleProposedPriceChange = (itemId: number, channelName: string, value: string) => {
    const num = parseFloat(value);
    setCustomProposedPrices(prev => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || {}),
        [channelName]: isNaN(num) ? 0 : num
      }
    }));
  };

  const handleVariantProposedPriceChange = (variantKey: string, channelName: string, value: string) => {
    const num = parseFloat(value);
    setCustomVariantPrices(prev => ({
      ...prev,
      [variantKey]: {
        ...(prev[variantKey] || {}),
        [channelName]: isNaN(num) ? 0 : num
      }
    }));
  };

  // Batch Apply Prices Handler
  const handleApplyBatchPrices = async () => {
    const itemsToUpdate = affectedFoodItems.filter(a => selectedItemIds.includes(a.item.id));
    if (itemsToUpdate.length === 0) {
      triggerToast('No items selected for price update');
      return;
    }

    setIsApplyingBatchPrices(true);
    setApplyProgress({ current: 0, total: itemsToUpdate.length });
    let successCount = 0;

    try {
      for (let i = 0; i < itemsToUpdate.length; i++) {
        const affected = itemsToUpdate[i];
        setApplyProgress({ current: i + 1, total: itemsToUpdate.length });

        const isVar = Boolean(affected.item.variants && affected.item.variants.length > 0);

        // 1. Channel prices for non-variant item
        const updatedChannelPrices = !isVar ? affected.channelPrices.map(cp => {
          const proposed = customProposedPrices[affected.item.id]?.[cp.channelName] !== undefined
            ? customProposedPrices[affected.item.id][cp.channelName]
            : cp.newCalculatedPrice;
          const profit = calculatePlatformProfit(proposed, affected.newTargetPrice, cp.commissionPercentage);
          return {
            channelName: cp.channelName,
            price: proposed,
            commissionPercentage: cp.commissionPercentage,
            profitAmount: profit
          };
        }) : [];

        // 2. Updated ingredients with latest amounts
        const updatedIngredients = !isVar ? (affected.item.linkedIngredients || []).map(ing => {
          return {
            inventoryItemId: ing.inventoryItemId,
            unitSize: typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume as any) || 0),
            unitType: normalizeUnit(ing.unit),
            amount: getIngredientCost(ing)
          };
        }) : [];

        // 3. Updated packagings with latest costs
        const updatedPackagings = !isVar ? (affected.item.linkedPackagings || []).map(pkg => {
          const opt = packagingOptions.find(o => o.id === pkg.packagingItemId);
          const rate = opt ? opt.pricePerPiece : (pkg.pricePerPiece || 0);
          const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1);
          return {
            packagingItemId: pkg.packagingItemId,
            packagingItemName: pkg.packagingItemName,
            unitType: pkg.unitType,
            quantity: qty,
            pricePerPiece: rate,
            cost: Math.round(qty * rate * 100) / 100
          };
        }) : [];

        // 4. Handle variants if any
        const updatedVariants = isVar ? affected.item.variants!.map(v => {
          const vAffected = affected.variants?.find(av => av.variantName === v.name);
          const varKey = `${affected.item.id}_${v.name}`;
          const varChannelPrices = (vAffected?.channelPrices || []).map(cp => {
            const proposed = customVariantPrices[varKey]?.[cp.channelName] !== undefined
              ? customVariantPrices[varKey][cp.channelName]
              : cp.newCalculatedPrice;
            const profit = calculatePlatformProfit(proposed, vAffected?.newCost || 0, cp.commissionPercentage);
            return {
              channelName: cp.channelName,
              price: proposed,
              commissionPercentage: cp.commissionPercentage,
              profitAmount: profit
            };
          });

          return {
            variantName: v.name,
            packagingItemId: v.packagings?.[0]?.packagingItemId || v.packagingItemId || null,
            packagingItemName: v.packagings?.[0]?.packagingItemName || v.packagingItemName || '',
            packagingCost: getVariantPackagingCost(v),
            packagings: (v.packagings || []).map(pkg => {
              const opt = packagingOptions.find(o => o.id === pkg.packagingItemId);
              const rate = opt ? opt.pricePerPiece : (pkg.pricePerPiece || 0);
              const qty = typeof pkg.quantity === 'number' ? pkg.quantity : 1;
              return {
                packagingItemId: pkg.packagingItemId,
                packagingItemName: pkg.packagingItemName,
                unitType: pkg.unitType,
                quantity: qty,
                pricePerPiece: rate,
                cost: Math.round(qty * rate * 100) / 100
              };
            }),
            channelPrices: varChannelPrices,
            ingredients: (v.ingredients || []).map(ing => ({
              inventoryItemId: ing.inventoryItemId,
              unitSize: typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume as any) || 0),
              unitType: normalizeUnit(ing.unit),
              amount: getIngredientCost(ing)
            }))
          };
        }) : [];

        const payload = {
          name: affected.item.name,
          description: affected.item.description || '',
          foodType: normalizeFoodType(affected.item.foodType || affected.item.isVeg),
          categoryIds: affected.item.categoryIds || [],
          imageUrl: affected.item.imageUrl || '',
          isVariant: isVar,
          linkedIngredients: !isVar ? updatedIngredients : [],
          linkedPackagings: !isVar ? updatedPackagings : [],
          variants: isVar ? updatedVariants : [],
          conditions: (affected.item.conditions || []).map(c => ({
            name: c.name,
            percentage: typeof c.percentage === 'number' ? c.percentage : (parseFloat(c.percentage as any) || 0)
          })),
          channelPrices: updatedChannelPrices,
          competitorPrices: (affected.item.competitorPrices || []).map(cp => ({
            deliveryApp: cp.deliveryApp,
            restaurantName: cp.restaurantName,
            price: typeof cp.price === 'number' ? cp.price : parseFloat(cp.price as any) || 0
          })),
          profitAnalyses: affected.item.profitAnalyses || []
        };

        await updateFoodItem(affected.item.id, payload, null);
        successCount++;
      }

      triggerToast(`Successfully updated prices for ${successCount} food items!`);
      setIsPreviewModalOpen(false);
      setCustomProposedPrices({});
      setCustomVariantPrices({});
      await loadMenuAndCategories();
      await loadInventoryData();
      await loadPackagingData();
    } catch (err: any) {
      console.error('Failed to batch update prices', err);
      triggerToast(err.message || 'Error occurred while updating prices');
    } finally {
      setIsApplyingBatchPrices(false);
    }
  };

  // Compute base cost of linked ingredients in the active form with unit conversion
  const getRawCostOfIngredients = (ingredientsList: { inventoryItemId: number; volume: number | ''; unit: string }[]) => {
    let cost = 0;
    ingredientsList.forEach((ing) => {
      const opt = inventoryOptions.find(o => o.id === ing.inventoryItemId);
      if (opt) {
        cost += calculateVolumeCost(ing.volume, ing.unit, opt.costPerUnit, opt.unit);
      }
    });
    return Math.round(cost * 100) / 100;
  };

  const getIngredientCost = (ing: { inventoryItemId: number; volume: number | ''; unit: string }) => {
    const opt = inventoryOptions.find(o => o.id === ing.inventoryItemId);
    if (!opt) return 0;
    return calculateVolumeCost(ing.volume, ing.unit, opt.costPerUnit, opt.unit);
  };

  const getPackagingCostTotal = (packagingsList: LinkedPackaging[]) => {
    let cost = 0;
    packagingsList.forEach((pkg) => {
      const opt = packagingOptions.find(o => o.id === pkg.packagingItemId);
      const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 0);
      const rate = opt ? opt.pricePerPiece : (pkg.pricePerPiece || 0);
      cost += qty * rate;
    });
    return Math.round(cost * 100) / 100;
  };

  const getVariantPackagingCost = (v: ItemVariant) => {
    if (v.packagings && v.packagings.length > 0) {
      return getPackagingCostTotal(v.packagings);
    }
    return typeof v.packagingCost === 'number' ? v.packagingCost : (parseFloat(v.packagingCost as any) || 0);
  };

  const getTotalLinkedRecipesCost = () => {
    const sum = formLinkedRecipes.reduce((acc, r) => acc + (r.cost || 0), 0);
    return Math.round(sum * 100) / 100;
  };

  const getVariantRecipesCost = (v: ItemVariant) => {
    const sum = (v.recipes || []).reduce((acc, r) => acc + (r.cost || 0), 0);
    return Math.round(sum * 100) / 100;
  };

  // ---- Wastage Surcharge Helpers ----
  // Compute average wastage/expired cost per standardised unit for an inventory item.
  const getWastageRatePerStdUnit = (inventoryItemId: number): number => {
    const wastageTypes = ['wastage', 'expired'];
    const txs = outgoingTransactions.filter(
      (tx: any) => tx.itemId === inventoryItemId && wastageTypes.includes((tx.transactionType || '').toLowerCase().trim())
    );
    if (txs.length === 0) return 0;
    let totalAmount = 0;
    let totalVolume = 0;
    const opt = inventoryOptions.find(o => o.id === inventoryItemId);
    const targetUnit = opt?.unit || 'Kg';

    txs.forEach((tx: any) => {
      const vol = Number(tx.unitSize) || 0;
      const amt = Number(tx.amount) || 0;
      if (vol <= 0 || amt <= 0) return;
      const convertedVol = convertVolumeToStd(vol, tx.unitType || targetUnit, targetUnit);
      if (convertedVol > 0) {
        totalVolume += convertedVol;
        totalAmount += amt;
      }
    });
    return totalVolume > 0 ? (totalAmount / totalVolume) : 0;
  };

  // Compute wastage surcharge for a list of ingredient links (same structure as formIngredients / variant.ingredients)
  const getWastageSurchargeForIngredients = (
    ingredientsList: { inventoryItemId: number; volume: number | ''; unit: string }[]
  ): number => {
    let surcharge = 0;
    ingredientsList.forEach((ing) => {
      const opt = inventoryOptions.find(o => o.id === ing.inventoryItemId);
      if (!opt) return;
      const wastageRatePerStdUnit = getWastageRatePerStdUnit(ing.inventoryItemId);
      if (wastageRatePerStdUnit === 0) return;
      surcharge += calculateVolumeCost(ing.volume, ing.unit, wastageRatePerStdUnit, opt.unit);
    });
    return Math.round(surcharge * 100) / 100;
  };

  // Compute wastage surcharge for a list of linked recipes
  const getWastageSurchargeForRecipes = (
    recipesList: { recipeId: number; recipeUnits: number | ''; cost?: number }[]
  ): number => {
    let surcharge = 0;
    recipesList.forEach((r) => {
      const txs = recipeTransactions.filter(
        (tx: any) => tx.recipeId === r.recipeId && (tx.transactionType || '').toUpperCase() === 'WASTAGE'
      );
      if (txs.length === 0) return;
      let totalUnits = 0;
      let totalAmount = 0;
      txs.forEach((tx: any) => {
        const u = Number(tx.units) || 0;
        const a = Number(tx.amount) || 0;
        if (u > 0 && a > 0) {
          totalUnits += u;
          totalAmount += a;
        }
      });
      if (totalUnits === 0) return;
      const wastageRatePerUnit = totalAmount / totalUnits;
      const usedUnits = typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits as any) || 0);
      surcharge += usedUnits * wastageRatePerUnit;
    });
    return Math.round(surcharge * 100) / 100;
  };

  // Total wastage surcharge for the current non-variant item form
  const getWastageSurcharge = (): number => {
    if (!includeWastage) return 0;
    const ingSurcharge = getWastageSurchargeForIngredients(formIngredients);
    const recSurcharge = !hasVariants ? getWastageSurchargeForRecipes(formLinkedRecipes) : 0;
    return Math.round((ingSurcharge + recSurcharge) * 100) / 100;
  };

  // Wastage surcharge for a specific variant
  const getVariantWastageSurcharge = (v: ItemVariant): number => {
    if (!includeWastage) return 0;
    const ingSurcharge = getWastageSurchargeForIngredients(v.ingredients || []);
    const recSurcharge = getWastageSurchargeForRecipes(v.recipes || []);
    return Math.round((ingSurcharge + recSurcharge) * 100) / 100;
  };
  // ---- End Wastage Surcharge Helpers ----

  const getVariantRawCost = (v: ItemVariant) => {
    const vIngCost = getRawCostOfIngredients(v.ingredients || []);
    const vPkgCost = getVariantPackagingCost(v);
    const recipeCost = getVariantRecipesCost(v);
    const baseVariantCost = Math.round((vIngCost + vPkgCost + recipeCost) * 100) / 100;
    if (includeWastage) {
      return Math.round((baseVariantCost + getVariantWastageSurcharge(v)) * 100) / 100;
    }
    return baseVariantCost;
  };

  const getCalculatedBaseCost = () => {
    const rawIngs = getRawCostOfIngredients(formIngredients);
    const rawPkg = !hasVariants ? getPackagingCostTotal(formPackagings) : 0;
    const recipeCost = !hasVariants ? getTotalLinkedRecipesCost() : 0;
    const base = Math.round((rawIngs + rawPkg + recipeCost) * 100) / 100;
    if (includeWastage) {
      return Math.round((base + getWastageSurcharge()) * 100) / 100;
    }
    return base;
  };

  // Compute calculated target prices
  const wastageSurcharge = getWastageSurcharge();
  const baseCost = getCalculatedBaseCost();
  const totalMarkupPercent = formConditions.reduce((acc, c) => acc + (typeof c.percentage === 'number' ? c.percentage : (parseFloat(c.percentage as any) || 0)), 0);
  const calculatedTargetPrice = Math.round(baseCost * (1 + totalMarkupPercent / 100));

  // Compute markup amount display for any condition percentage
  const getConditionAmountDisplay = (percentage: number | '') => {
    const pct = typeof percentage === 'number' ? percentage : (parseFloat(percentage as any) || 0);
    if (pct === 0) return '₹0';

    if (!hasVariants) {
      const amt = Math.round(baseCost * (pct / 100) * 100) / 100;
      return `+₹${amt}`;
    } else {
      if (formVariants.length === 0) {
        const amt = Math.round(baseCost * (pct / 100) * 100) / 100;
        return `+₹${amt}`;
      }
      const costs = formVariants.map(v => getVariantRawCost(v));
      const minCost = Math.min(...costs);
      const maxCost = Math.max(...costs);
      const minAmt = Math.round(minCost * (pct / 100) * 100) / 100;
      const maxAmt = Math.round(maxCost * (pct / 100) * 100) / 100;
      return minAmt === maxAmt ? `+₹${minAmt}` : `+₹${minAmt} - +₹${maxAmt}`;
    }
  };

  // Sync prices automatically unless manually overridden by the user
  useEffect(() => {
    if (!hasOverriddenPrice && !hasVariants) {
      const dynamicPrices: { [name: string]: number | '' } = {};
      platforms.forEach(p => {
        const platformPrice = calculatePlatformPrice(calculatedTargetPrice, p.commission, p.profitPercentage);
        dynamicPrices[p.name] = platformPrice > 0 ? platformPrice : '';
      });
      setCustomPlatformPrices(dynamicPrices);
    }
  }, [calculatedTargetPrice, hasOverriddenPrice, hasVariants, platforms]);

  // Sync variant prices automatically if ingredients or packaging change, unless overridden manually
  useEffect(() => {
    if (!hasOverriddenPrice && hasVariants) {
      setFormVariants(prevVariants => {
        const updated = prevVariants.map(v => {
          const vCost = getVariantRawCost(v);
          const vTargetPrice = Math.round(vCost * (1 + totalMarkupPercent / 100));
          
          const prices: { [platform: string]: number | '' } = {};
          platforms.forEach(p => {
            const platformPrice = calculatePlatformPrice(vTargetPrice, p.commission, p.profitPercentage);
            prices[p.name] = platformPrice > 0 ? platformPrice : '';
          });

          return { ...v, prices };
        });

        const isDifferent = JSON.stringify(prevVariants.map(v => v.prices)) !== JSON.stringify(updated.map(v => v.prices));
        return isDifferent ? updated : prevVariants;
      });
    }
  }, [hasOverriddenPrice, hasVariants, formIngredients, includeWastage, formVariants.map(v => `${getVariantPackagingCost(v)}-${(v.ingredients || []).map(i => `${i.inventoryItemId}:${i.volume}`).join('|')}-${(v.recipes || []).map(r => `${r.recipeId}:${r.recipeUnits}:${r.cost}`).join('|')}`).join(';'), totalMarkupPercent, platforms]);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filteredCategories = categories.filter(cat =>
    cat.name.toLowerCase().includes(categorySearchTerm.toLowerCase())
  );

  const getItemsForCategory = (catId: number) => {
    return menuItems.filter(item => item.categoryIds.includes(catId));
  };

  // List of available platforms for download
  const availableDownloadPlatforms = React.useMemo(() => {
    const set = new Set<string>();
    set.add('Offline');
    platforms.forEach(p => {
      if (p.name && p.name.trim()) set.add(p.name.trim());
    });
    ['Zomato', 'Swiggy', 'Ownly'].forEach(partner => {
      set.add(partner);
    });
    return Array.from(set);
  }, [platforms]);

  // Helper to compute / resolve the exact platform price for an item or variant
  const getResolvedPlatformPrice = (item: MenuItem, variant?: ItemVariant, platformName: string = 'Offline'): number => {
    const targetPlatformLower = platformName.trim().toLowerCase();
    const isOffline = targetPlatformLower === 'offline' || targetPlatformLower === 'in-store' || targetPlatformLower === 'instore';

    if (variant) {
      // 1. Check variant's explicit prices map
      if (variant.prices) {
        const foundEntry = Object.entries(variant.prices).find(
          ([pName]) => pName.trim().toLowerCase() === targetPlatformLower
        );
        if (foundEntry && foundEntry[1] !== undefined && foundEntry[1] !== '' && !isNaN(Number(foundEntry[1]))) {
          const num = Number(foundEntry[1]);
          if (num > 0) return num;
        }
      }

      // 2. Check item.channelPrices for this variant
      if (item.channelPrices && item.channelPrices.length > 0) {
        const cp = (item.channelPrices || [])
          .slice()
          .reverse()
          .find(c => c.channelName?.trim().toLowerCase() === targetPlatformLower && String(c.variantId) === String(variant.id));
        if (cp && Number(cp.price) > 0) {
          return Number(cp.price);
        }
      }

      // 3. Dynamic markup calculation from variant cost
      const vCost = getVariantRawCost(variant);
      const itemMarkup = (item.conditions || []).reduce((acc, c) => acc + (typeof c.percentage === 'number' ? c.percentage : (parseFloat(c.percentage as any) || 0)), 0);
      const vTargetPrice = Math.round(vCost * (1 + itemMarkup / 100));

      const matchedPlat = platforms.find(p => p.name.trim().toLowerCase() === targetPlatformLower);
      const comm = matchedPlat?.commission || 0;
      const profitPct = matchedPlat?.profitPercentage || 0;
      const calculated = calculatePlatformPrice(vTargetPrice, comm, profitPct);
      if (calculated > 0) return calculated;
      if (vTargetPrice > 0) return vTargetPrice;
      return 0;
    }

    // Non-variant Item:
    // 1. Check item.channelPrices
    if (item.channelPrices && item.channelPrices.length > 0) {
      const cp = (item.channelPrices || [])
        .slice()
        .reverse()
        .find(c => c.channelName?.trim().toLowerCase() === targetPlatformLower && !c.variantId);
      if (cp && Number(cp.price) > 0) {
        return Number(cp.price);
      }
    }

    // 2. Check direct platform property on item
    if (isOffline) {
      if (typeof item.offlinePrice === 'number' && item.offlinePrice > 0) return item.offlinePrice;
      const parsedPrice = parseFloat(String(item.price || '').replace(/[^\d.]/g, ''));
      if (!isNaN(parsedPrice) && parsedPrice > 0) return parsedPrice;
    } else if (targetPlatformLower === 'zomato') {
      if (typeof item.zomatoPrice === 'number' && item.zomatoPrice > 0) return item.zomatoPrice;
    } else if (targetPlatformLower === 'swiggy') {
      if (typeof item.swiggyPrice === 'number' && item.swiggyPrice > 0) return item.swiggyPrice;
    } else if (targetPlatformLower === 'ownly') {
      if (typeof item.ownlyPrice === 'number' && item.ownlyPrice > 0) return item.ownlyPrice;
    }

    // 3. Calculate dynamically from base ingredients & packaging cost
    const itemIngCost = getRawCostOfIngredients(item.linkedIngredients || []);
    const itemPkgCost = getPackagingCostTotal(item.linkedPackagings || []);
    const rawBaseCost = Math.round((itemIngCost + itemPkgCost) * 100) / 100;
    const itemMarkup = (item.conditions || []).reduce((acc, c) => acc + (typeof c.percentage === 'number' ? c.percentage : (parseFloat(c.percentage as any) || 0)), 0);
    const targetPrice = Math.round(rawBaseCost * (1 + itemMarkup / 100));

    const matchedPlat = platforms.find(p => p.name.trim().toLowerCase() === targetPlatformLower);
    const comm = matchedPlat?.commission || 0;
    const profitPct = matchedPlat?.profitPercentage || 0;
    const calculated = calculatePlatformPrice(targetPrice, comm, profitPct);
    if (calculated > 0) return calculated;
    if (targetPrice > 0) return targetPrice;
    const fallbackPrice = parseFloat(String(item.price || '').replace(/[^\d.]/g, ''));
    return !isNaN(fallbackPrice) && fallbackPrice > 0 ? fallbackPrice : 0;
  };

  // Compute category-wise printable groups based on selected platform and category scope
  const printableCategoryGroups = React.useMemo(() => {
    const targetCategories = downloadCategoryScope === 'all'
      ? categories
      : categories.filter(c => c.id === downloadCategoryScope);

    const groups: {
      categoryId: number;
      categoryName: string;
      rows: {
        id: string;
        slNo: number;
        imageUrl?: string;
        itemName: string;
        isVeg: 'veg' | 'non-veg' | 'egg';
        variantName: string;
        price: number;
        categoryName: string;
      }[];
    }[] = [];

    const processedItemIds = new Set<number>();

    targetCategories.forEach(cat => {
      const catItems = menuItems.filter(item => (item.categoryIds || []).includes(cat.id));
      if (catItems.length === 0) return;

      const sortedCatItems = [...catItems].sort((a, b) => a.name.localeCompare(b.name));
      const rows: {
        id: string;
        slNo: number;
        imageUrl?: string;
        itemName: string;
        isVeg: 'veg' | 'non-veg' | 'egg';
        variantName: string;
        price: number;
        categoryName: string;
      }[] = [];

      let catCounter = 1;
      sortedCatItems.forEach(item => {
        processedItemIds.add(item.id);
        if (item.variants && item.variants.length > 0) {
          item.variants.forEach(variant => {
            rows.push({
              id: `${cat.id}-${item.id}-var-${variant.id}`,
              slNo: catCounter++,
              imageUrl: item.imageUrl,
              itemName: item.name,
              isVeg: normalizeFoodType(item.isVeg),
              variantName: variant.name || '-',
              price: getResolvedPlatformPrice(item, variant, selectedDownloadPlatform),
              categoryName: cat.name
            });
          });
        } else {
          rows.push({
            id: `${cat.id}-${item.id}`,
            slNo: catCounter++,
            imageUrl: item.imageUrl,
            itemName: item.name,
            isVeg: normalizeFoodType(item.isVeg),
            variantName: '-',
            price: getResolvedPlatformPrice(item, undefined, selectedDownloadPlatform),
            categoryName: cat.name
          });
        }
      });

      if (rows.length > 0) {
        groups.push({
          categoryId: cat.id,
          categoryName: cat.name,
          rows
        });
      }
    });

    if (downloadCategoryScope === 'all') {
      const uncategorizedItems = menuItems.filter(item => !processedItemIds.has(item.id));
      if (uncategorizedItems.length > 0) {
        const sortedUncat = [...uncategorizedItems].sort((a, b) => a.name.localeCompare(b.name));
        const uncatRows: typeof groups[0]['rows'] = [];
        let counter = 1;
        sortedUncat.forEach(item => {
          if (item.variants && item.variants.length > 0) {
            item.variants.forEach(variant => {
              uncatRows.push({
                id: `uncat-${item.id}-var-${variant.id}`,
                slNo: counter++,
                imageUrl: item.imageUrl,
                itemName: item.name,
                isVeg: normalizeFoodType(item.isVeg),
                variantName: variant.name || '-',
                price: getResolvedPlatformPrice(item, variant, selectedDownloadPlatform),
                categoryName: 'Other'
              });
            });
          } else {
            uncatRows.push({
              id: `uncat-${item.id}`,
              slNo: counter++,
              imageUrl: item.imageUrl,
              itemName: item.name,
              isVeg: normalizeFoodType(item.isVeg),
              variantName: '-',
              price: getResolvedPlatformPrice(item, undefined, selectedDownloadPlatform),
              categoryName: 'Other'
            });
          }
        });
        if (uncatRows.length > 0) {
          groups.push({
            categoryId: -1,
            categoryName: 'Other',
            rows: uncatRows
          });
        }
      }
    }

    return groups;
  }, [categories, menuItems, downloadCategoryScope, selectedDownloadPlatform, platforms, inventoryOptions, packagingOptions]);

  // Flattened printable rows for count and CSV export
  const printableRows = React.useMemo(() => {
    return printableCategoryGroups.flatMap(g => g.rows);
  }, [printableCategoryGroups]);

  // CSV Export Handler
  const handleDownloadCSV = () => {
    const headers = ['Category', 'Sl.No', 'Food Item Name', 'Variant Name', 'Price (INR)', 'Food Type', 'Image URL'];
    const rows = printableRows.map(r => [
      `"${r.categoryName.replace(/"/g, '""')}"`,
      r.slNo,
      `"${r.itemName.replace(/"/g, '""')}"`,
      `"${r.variantName.replace(/"/g, '""')}"`,
      r.price,
      `"${r.isVeg}"`,
      `"${(r.imageUrl || '').replace(/"/g, '""')}"`
    ]);
    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Menu_${selectedDownloadPlatform.replace(/\\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Dedicated Isolated Print Handler (ensures instant preview and flawless multi-page flow)
  const handlePrintMenu = () => {
    const printContainer = document.getElementById('menu-price-print');
    if (!printContainer) return;

    // Remove any previously created print iframe
    const oldIframe = document.getElementById('menu-print-iframe');
    if (oldIframe) {
      try {
        document.body.removeChild(oldIframe);
      } catch {}
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'menu-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.top = '0';
    iframe.style.left = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.border = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Menu</title>
          <style>
            @page {
              margin: 0;
              size: portrait;
            }
            * {
              box-sizing: border-box;
            }
            body {
              margin: 0;
              padding: 12mm 15mm;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              background: #ffffff;
              color: #000000;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            table {
              width: 100%;
              border-collapse: collapse;
            }
            tr {
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            .menu-print-cat-header {
              page-break-after: avoid !important;
              break-after: avoid !important;
            }
            th, td {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            img {
              display: block;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          </style>
        </head>
        <body>
          ${printContainer.innerHTML}
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        try {
          const frame = document.getElementById('menu-print-iframe');
          if (frame) document.body.removeChild(frame);
        } catch {}
      }, 2000);
    }, 250);
  };

  // Category Actions
  const handleAddCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    try {
      await addMenuCategory(newCategoryName.trim());
      const data = await fetchMenuCategories();
      setCategories(data);
      if (data.length > 0) {
        setSelectedCategoryId(data[data.length - 1].id);
      }
      setNewCategoryName('');
      setIsAddCategoryOpen(false);
      triggerToast('Category added successfully');
    } catch (err: any) {
      triggerToast(err.message || 'Failed to add category');
    }
  };

  const handleEditCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCategoryName.trim() || editCategoryId === null) return;

    try {
      await renameMenuCategory(editCategoryId, editCategoryName.trim());
      const data = await fetchMenuCategories();
      setCategories(data);
      setIsEditCategoryOpen(false);
      setEditCategoryName('');
      setEditCategoryId(null);
      triggerToast('Category renamed successfully');
    } catch (err: any) {
      triggerToast(err.message || 'Failed to rename category');
    }
  };

  const handleDeleteCategory = async (catId: number) => {
    if (confirm('Are you sure you want to delete this category?')) {
      try {
        await deleteMenuCategory(catId);
        const data = await fetchMenuCategories();
        setCategories(data);
        if (selectedCategoryId === catId) {
          if (data.length > 0) {
            setSelectedCategoryId(data[0].id);
          } else {
            setSelectedCategoryId(0);
          }
        }
        triggerToast('Category deleted successfully');
      } catch (err: any) {
        triggerToast(err.message || 'Failed to delete category');
      }
    }
    setActiveCategoryDropdown(null);
  };

  // Drag and Drop Categories Reordering Handlers
  const handleCategoryDragStart = (e: React.DragEvent, id: number, index: number) => {
    setDraggedCategoryIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(id));
  };

  const handleCategoryDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCategoryIndex !== index) {
      setDragOverCategoryIndex(index);
    }
  };

  const handleCategoryDrop = async (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedCategoryIndex === null || draggedCategoryIndex === targetIndex) {
      setDraggedCategoryIndex(null);
      setDragOverCategoryIndex(null);
      return;
    }

    let updatedCategories: MenuCategory[];
    if (categorySearchTerm.trim()) {
      const movedItem = filteredCategories[draggedCategoryIndex];
      const targetItem = filteredCategories[targetIndex];
      if (!movedItem || !targetItem) {
        setDraggedCategoryIndex(null);
        setDragOverCategoryIndex(null);
        return;
      }
      const realOldIndex = categories.findIndex(c => c.id === movedItem.id);
      const realNewIndex = categories.findIndex(c => c.id === targetItem.id);
      if (realOldIndex === -1 || realNewIndex === -1) {
        setDraggedCategoryIndex(null);
        setDragOverCategoryIndex(null);
        return;
      }
      updatedCategories = [...categories];
      const [removed] = updatedCategories.splice(realOldIndex, 1);
      updatedCategories.splice(realNewIndex, 0, removed);
    } else {
      updatedCategories = [...categories];
      const [movedItem] = updatedCategories.splice(draggedCategoryIndex, 1);
      updatedCategories.splice(targetIndex, 0, movedItem);
    }

    // Immediately update frontend state for snappy feedback
    setCategories(updatedCategories);
    setDraggedCategoryIndex(null);
    setDragOverCategoryIndex(null);

    // Sync to database
    try {
      const categoryIds = updatedCategories.map(c => c.id);
      await reorderMenuCategories(categoryIds);
      triggerToast('Category order updated');
    } catch (err: any) {
      triggerToast(err.message || 'Failed to update category order');
      loadMenuAndCategories();
    }
  };

  const handleCategoryDragEnd = () => {
    setDraggedCategoryIndex(null);
    setDragOverCategoryIndex(null);
  };

  // Image Upload trigger handler
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImageFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setFormImageUrl(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Link Inventories Actions
  const addIngredientRow = () => {
    // Pick an inventory option that is NOT already in formIngredients
    const existingIds = new Set(formIngredients.map(ing => ing.inventoryItemId));
    const availableOpt = inventoryOptions.find(o => !existingIds.has(o.id)) || inventoryOptions[0];
    const defaultId = availableOpt?.id || 0;
    const defaultUnit = availableOpt?.unit || 'Kg';

    const newIng: LinkedIngredient = { inventoryItemId: defaultId, volume: '', unit: defaultUnit };
    setFormIngredients([...formIngredients, newIng]);

    // Sync to all variants without corrupting existing variant ingredients
    if (hasVariants) {
      const updatedVariants = formVariants.map(v => {
        const existingIngs = [...(v.ingredients || [])];
        const alreadyExists = existingIngs.some(vi => vi.inventoryItemId === defaultId);
        if (!alreadyExists) {
          existingIngs.push({ inventoryItemId: defaultId, volume: '' as number | '', unit: defaultUnit });
        }
        return {
          ...v,
          ingredients: existingIngs
        };
      });
      setFormVariants(updatedVariants);
    }
  };

  const removeIngredientRow = (index: number) => {
    const targetIng = formIngredients[index];
    if (!targetIng) return;
    setFormIngredients(formIngredients.filter((_, idx) => idx !== index));

    // Sync to all variants
    if (hasVariants && targetIng) {
      const updatedVariants = formVariants.map(v => ({
        ...v,
        ingredients: (v.ingredients || []).filter(ing => ing.inventoryItemId !== targetIng.inventoryItemId)
      }));
      setFormVariants(updatedVariants);
    }
  };

  const updateIngredient = (index: number, key: keyof LinkedIngredient, val: any) => {
    const targetIng = formIngredients[index];
    if (!targetIng) return;
    const oldId = targetIng.inventoryItemId;

    const updated = formIngredients.map((ing, idx) => {
      if (idx === index) {
        let updatedIng = { ...ing, [key]: val };
        if (key === 'inventoryItemId') {
          const opt = inventoryOptions.find(o => o.id === val);
          updatedIng.unit = normalizeUnit(opt?.unit || 'Kg');
          updatedIng.volume = '';
        }
        return updatedIng;
      }
      return ing;
    });
    setFormIngredients(updated);

    // Sync to all variants if they changed the item ID
    if (hasVariants && key === 'inventoryItemId' && oldId !== val) {
      const opt = inventoryOptions.find(o => o.id === val);
      const newUnit = normalizeUnit(opt?.unit || 'Kg');
      const updatedVariants = formVariants.map(v => {
        const existingIngs = [...(v.ingredients || [])];
        // Find ONLY the target entry for oldId and update only that entry
        const targetIdx = existingIngs.findIndex(vi => vi.inventoryItemId === oldId);
        if (targetIdx >= 0) {
          existingIngs[targetIdx] = {
            ...existingIngs[targetIdx],
            inventoryItemId: val,
            unit: newUnit,
            volume: '' // Reset volume only for the newly selected item
          };
        } else if (!existingIngs.some(vi => vi.inventoryItemId === val)) {
          existingIngs.push({
            inventoryItemId: val,
            unit: newUnit,
            volume: ''
          });
        }
        return { ...v, ingredients: existingIngs };
      });
      setFormVariants(updatedVariants);
    }
  };

  // Variant Packaging actions
  const addVariantPackaging = (vIdx: number) => {
    const defaultPkg = packagingOptions[0];
    const defaultId = defaultPkg?.id || 0;
    const defaultUnit = defaultPkg?.unitType || 'Piece';
    const defaultRate = defaultPkg?.pricePerPiece || 0;

    const newPkg: LinkedPackaging = {
      packagingItemId: defaultId,
      packagingItemName: defaultPkg?.name || '',
      quantity: 1,
      unitType: defaultUnit,
      pricePerPiece: defaultRate,
      cost: defaultRate
    };

    setFormVariants(prev => prev.map((v, idx) => {
      if (idx !== vIdx) return v;
      const currentPkgs = v.packagings ? [...v.packagings, newPkg] : [newPkg];
      const totalPkgCost = getPackagingCostTotal(currentPkgs);
      return {
        ...v,
        packagings: currentPkgs,
        packagingCost: totalPkgCost,
        packagingItemId: currentPkgs[0]?.packagingItemId || null,
        packagingItemName: currentPkgs[0]?.packagingItemName || ''
      };
    }));
  };

  const removeVariantPackaging = (vIdx: number, pkgIdx: number) => {
    setFormVariants(prev => prev.map((v, idx) => {
      if (idx !== vIdx) return v;
      const currentPkgs = (v.packagings || []).filter((_, pIdx) => pIdx !== pkgIdx);
      const totalPkgCost = getPackagingCostTotal(currentPkgs);
      return {
        ...v,
        packagings: currentPkgs,
        packagingCost: totalPkgCost,
        packagingItemId: currentPkgs[0]?.packagingItemId || null,
        packagingItemName: currentPkgs[0]?.packagingItemName || ''
      };
    }));
  };

  const updateVariantPackaging = (vIdx: number, pkgIdx: number, key: keyof LinkedPackaging, val: any) => {
    setFormVariants(prev => prev.map((v, idx) => {
      if (idx !== vIdx) return v;
      const currentPkgs = (v.packagings || []).map((pkg, pIdx) => {
        if (pIdx !== pkgIdx) return pkg;
        let updatedPkg = { ...pkg, [key]: val };
        if (key === 'packagingItemId') {
          const opt = packagingOptions.find(o => o.id === val);
          updatedPkg.packagingItemName = opt?.name || '';
          updatedPkg.unitType = opt?.unitType || 'Piece';
          updatedPkg.pricePerPiece = opt?.pricePerPiece || 0;
          const qty = typeof updatedPkg.quantity === 'number' ? updatedPkg.quantity : (parseFloat(updatedPkg.quantity as any) || 0);
          updatedPkg.cost = Math.round(qty * (opt?.pricePerPiece || 0) * 100) / 100;
        } else if (key === 'quantity') {
          const opt = packagingOptions.find(o => o.id === updatedPkg.packagingItemId);
          const qty = typeof val === 'number' ? val : (parseFloat(val as any) || 0);
          const rate = opt ? opt.pricePerPiece : (updatedPkg.pricePerPiece || 0);
          updatedPkg.cost = Math.round(qty * rate * 100) / 100;
        }
        return updatedPkg;
      });
      const totalPkgCost = getPackagingCostTotal(currentPkgs);
      return {
        ...v,
        packagings: currentPkgs,
        packagingCost: totalPkgCost,
        packagingItemId: currentPkgs[0]?.packagingItemId || null,
        packagingItemName: currentPkgs[0]?.packagingItemName || ''
      };
    }));
  };

  // Markup Conditions actions
  const addConditionRow = () => {
    const newId = Date.now().toString();
    setFormConditions([...formConditions, { id: newId, name: '', percentage: '' }]);
  };

  const removeConditionRow = (id: string) => {
    setFormConditions(formConditions.filter(c => c.id !== id));
  };

  const updateCondition = (id: string, field: keyof MarkupCondition, val: any) => {
    const updated = formConditions.map(c =>
      c.id === id ? { ...c, [field]: val } : c
    );
    setFormConditions(updated);
  };

  // Packaging Materials actions (Non-variant items)
  const addPackagingRow = () => {
    const defaultPkg = packagingOptions[0];
    const defaultId = defaultPkg?.id || 0;
    const defaultUnit = defaultPkg?.unitType || 'Piece';
    const defaultRate = defaultPkg?.pricePerPiece || 0;
    setFormPackagings([...formPackagings, { packagingItemId: defaultId, packagingItemName: defaultPkg?.name || '', quantity: 1, unitType: defaultUnit, pricePerPiece: defaultRate, cost: defaultRate }]);
  };

  const removePackagingRow = (index: number) => {
    setFormPackagings(formPackagings.filter((_, idx) => idx !== index));
  };

  const updatePackagingRow = (index: number, key: keyof LinkedPackaging, val: any) => {
    const updated = formPackagings.map((pkg, idx) => {
      if (idx === index) {
        let updatedPkg = { ...pkg, [key]: val };
        if (key === 'packagingItemId') {
          const opt = packagingOptions.find(o => o.id === val);
          updatedPkg.packagingItemName = opt?.name || '';
          updatedPkg.unitType = opt?.unitType || 'Piece';
          updatedPkg.pricePerPiece = opt?.pricePerPiece || 0;
          const qty = typeof updatedPkg.quantity === 'number' ? updatedPkg.quantity : (parseFloat(updatedPkg.quantity as any) || 0);
          updatedPkg.cost = Math.round(qty * (opt?.pricePerPiece || 0) * 100) / 100;
        } else if (key === 'quantity') {
          const opt = packagingOptions.find(o => o.id === updatedPkg.packagingItemId);
          const qty = typeof val === 'number' ? val : (parseFloat(val as any) || 0);
          const rate = opt ? opt.pricePerPiece : (updatedPkg.pricePerPiece || 0);
          updatedPkg.cost = Math.round(qty * rate * 100) / 100;
        }
        return updatedPkg;
      }
      return pkg;
    });
    setFormPackagings(updated);
  };

  // Linked Recipe actions
  const addLinkedRecipeRow = () => {
    if (availableRecipes.length === 0) {
      triggerToast('No recipes found. Please formulate a recipe in Recipe Engine first.');
      return;
    }
    const existingIds = new Set(formLinkedRecipes.map(r => r.recipeId));
    const defaultRecipe = availableRecipes.find(r => !existingIds.has(r.id)) || availableRecipes[0];
    const defaultUnit = (defaultRecipe.unit || 'kg').toLowerCase().trim();
    const unitRate = defaultRecipe.costPerUnit || (defaultRecipe.yieldVolume ? defaultRecipe.totalCost / defaultRecipe.yieldVolume : defaultRecipe.totalCost) || 0;
    const newRecipe: LinkedRecipeDto = {
      recipeId: defaultRecipe.id,
      recipeName: defaultRecipe.name,
      recipeUnits: 1.0,
      unit: defaultUnit,
      cost: Math.round(unitRate * 100) / 100
    };
    setFormLinkedRecipes([...formLinkedRecipes, newRecipe]);
  };

  const removeLinkedRecipeRow = (index: number) => {
    setFormLinkedRecipes(formLinkedRecipes.filter((_, idx) => idx !== index));
  };

  const updateLinkedRecipeRow = (index: number, key: 'recipeId' | 'recipeUnits' | 'unit', val: any) => {
    const updated = formLinkedRecipes.map((r, idx) => {
      if (idx === index) {
        const updatedRow = { ...r };
        if (key === 'recipeId') {
          const rec = availableRecipes.find(item => item.id === Number(val));
          updatedRow.recipeId = Number(val);
          updatedRow.recipeName = rec ? rec.name : '';
          updatedRow.unit = rec?.unit ? rec.unit.toLowerCase().trim() : 'kg';
          const units = typeof updatedRow.recipeUnits === 'number' ? updatedRow.recipeUnits : (parseFloat(updatedRow.recipeUnits as any) || 1.0);
          const rate = rec ? (rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0) : 0;
          updatedRow.cost = Math.round(units * rate * 100) / 100;
        } else if (key === 'recipeUnits') {
          updatedRow.recipeUnits = val;
          const units = val === '' ? 0 : (parseFloat(val as any) || 0);
          const rec = availableRecipes.find(item => item.id === updatedRow.recipeId);
          const currentUnit = (updatedRow.unit || rec?.unit || 'kg').toLowerCase().trim();
          const baseUnit = (rec?.unit || 'kg').toLowerCase().trim();
          let effectiveUnits = units;
          if ((baseUnit === 'kg' || baseUnit === 'kilogram') && (currentUnit === 'gm' || currentUnit === 'g')) {
            effectiveUnits = units / 1000;
          } else if ((baseUnit === 'litre' || baseUnit === 'liter') && (currentUnit === 'ml' || currentUnit === 'millilitre')) {
            effectiveUnits = units / 1000;
          }
          const rate = rec ? (rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0) : 0;
          updatedRow.cost = Math.round(effectiveUnits * rate * 100) / 100;
        } else if (key === 'unit') {
          updatedRow.unit = val;
          const units = typeof updatedRow.recipeUnits === 'number' ? updatedRow.recipeUnits : (parseFloat(updatedRow.recipeUnits as any) || 0);
          const rec = availableRecipes.find(item => item.id === updatedRow.recipeId);
          const currentUnit = (val || 'kg').toLowerCase().trim();
          const baseUnit = (rec?.unit || 'kg').toLowerCase().trim();
          let effectiveUnits = units;
          if ((baseUnit === 'kg' || baseUnit === 'kilogram') && (currentUnit === 'gm' || currentUnit === 'g')) {
            effectiveUnits = units / 1000;
          } else if ((baseUnit === 'litre' || baseUnit === 'liter') && (currentUnit === 'ml' || currentUnit === 'millilitre')) {
            effectiveUnits = units / 1000;
          }
          const rate = rec ? (rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0) : 0;
          updatedRow.cost = Math.round(effectiveUnits * rate * 100) / 100;
        }
        return updatedRow;
      }
      return r;
    });
    setFormLinkedRecipes(updated);
  };

  // Variant Recipe actions
  const addVariantRecipeRow = (vIdx: number) => {
    if (availableRecipes.length === 0) {
      triggerToast('No recipes found. Please formulate a recipe in Recipe Engine first.');
      return;
    }
    const currentVariant = formVariants[vIdx];
    const existingIds = new Set((currentVariant?.recipes || []).map(r => r.recipeId));
    const defaultRecipe = availableRecipes.find(r => !existingIds.has(r.id)) || availableRecipes[0];
    const defaultUnit = (defaultRecipe.unit || 'kg').toLowerCase().trim();
    const unitRate = defaultRecipe.costPerUnit || (defaultRecipe.yieldVolume ? defaultRecipe.totalCost / defaultRecipe.yieldVolume : defaultRecipe.totalCost) || 0;
    const newRecipe: LinkedRecipeDto = {
      recipeId: defaultRecipe.id,
      recipeName: defaultRecipe.name,
      recipeUnits: 1.0,
      unit: defaultUnit,
      cost: Math.round(unitRate * 100) / 100
    };
    const updatedVariants = formVariants.map((v, idx) => {
      if (idx === vIdx) {
        return {
          ...v,
          recipes: [...(v.recipes || []), newRecipe]
        };
      }
      return v;
    });
    setFormVariants(updatedVariants);
  };

  const removeVariantRecipeRow = (vIdx: number, rIdx: number) => {
    const updatedVariants = formVariants.map((v, idx) => {
      if (idx === vIdx) {
        return {
          ...v,
          recipes: (v.recipes || []).filter((_, i) => i !== rIdx)
        };
      }
      return v;
    });
    setFormVariants(updatedVariants);
  };

  const updateVariantRecipeRow = (vIdx: number, rIdx: number, key: 'recipeId' | 'recipeUnits' | 'unit', val: any) => {
    const updatedVariants = formVariants.map((v, idx) => {
      if (idx !== vIdx) return v;
      const updatedRecipes = (v.recipes || []).map((r, i) => {
        if (i !== rIdx) return r;
        const updatedRow = { ...r };
        if (key === 'recipeId') {
          const rec = availableRecipes.find(item => item.id === Number(val));
          updatedRow.recipeId = Number(val);
          updatedRow.recipeName = rec ? rec.name : '';
          updatedRow.unit = rec?.unit ? rec.unit.toLowerCase().trim() : 'kg';
          const units = typeof updatedRow.recipeUnits === 'number' ? updatedRow.recipeUnits : (parseFloat(updatedRow.recipeUnits as any) || 1.0);
          const rate = rec ? (rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0) : 0;
          updatedRow.cost = Math.round(units * rate * 100) / 100;
        } else if (key === 'recipeUnits') {
          updatedRow.recipeUnits = val;
          const units = val === '' ? 0 : (parseFloat(val as any) || 0);
          const rec = availableRecipes.find(item => item.id === updatedRow.recipeId);
          const currentUnit = (updatedRow.unit || rec?.unit || 'kg').toLowerCase().trim();
          const baseUnit = (rec?.unit || 'kg').toLowerCase().trim();
          let effectiveUnits = units;
          if ((baseUnit === 'kg' || baseUnit === 'kilogram') && (currentUnit === 'gm' || currentUnit === 'g')) {
            effectiveUnits = units / 1000;
          } else if ((baseUnit === 'litre' || baseUnit === 'liter') && (currentUnit === 'ml' || currentUnit === 'millilitre')) {
            effectiveUnits = units / 1000;
          }
          const rate = rec ? (rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0) : 0;
          updatedRow.cost = Math.round(effectiveUnits * rate * 100) / 100;
        } else if (key === 'unit') {
          updatedRow.unit = val;
          const units = typeof updatedRow.recipeUnits === 'number' ? updatedRow.recipeUnits : (parseFloat(updatedRow.recipeUnits as any) || 0);
          const rec = availableRecipes.find(item => item.id === updatedRow.recipeId);
          const currentUnit = (val || 'kg').toLowerCase().trim();
          const baseUnit = (rec?.unit || 'kg').toLowerCase().trim();
          let effectiveUnits = units;
          if ((baseUnit === 'kg' || baseUnit === 'kilogram') && (currentUnit === 'gm' || currentUnit === 'g')) {
            effectiveUnits = units / 1000;
          } else if ((baseUnit === 'litre' || baseUnit === 'liter') && (currentUnit === 'ml' || currentUnit === 'millilitre')) {
            effectiveUnits = units / 1000;
          }
          const rate = rec ? (rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0) : 0;
          updatedRow.cost = Math.round(effectiveUnits * rate * 100) / 100;
        }
        return updatedRow;
      });
      return { ...v, recipes: updatedRecipes };
    });
    setFormVariants(updatedVariants);
  };

  // Competitor Inputs Actions
  const updateCompetitorInput = (platformName: string, index: number, field: 'restaurantName' | 'price', value: any) => {
    setCompetitorInputs(prev => {
      const currentList: CompetitorPriceInput[] = prev[platformName] ? [...prev[platformName]] : [
        { restaurantName: '', price: '' },
        { restaurantName: '', price: '' },
        { restaurantName: '', price: '' }
      ];
      while (currentList.length < 3) {
        currentList.push({ restaurantName: '', price: '' });
      }
      currentList[index] = { ...currentList[index], [field]: value };
      return { ...prev, [platformName]: currentList };
    });
  };

  const applyAveragePriceToChannel = (platformName: string, avgVal: number) => {
    if (avgVal <= 0) return;
    setHasOverriddenPrice(true);
    const rounded = Math.round(avgVal);
    setCustomPlatformPrices(prev => ({ ...prev, [platformName]: rounded }));
    triggerToast(`Applied average price ₹${rounded} to ${platformName}`);
  };

  // Open Add Item View
  const handleOpenAddItem = () => {
    setEditingItemId(null);
    setFormItemName('');
    setFormDescription('');
    setFormFoodType('veg');
    setFormCategoryIds(selectedCategoryId ? [selectedCategoryId] : (categories[0] ? [categories[0].id] : []));
    setFormImageUrl('');
    setSelectedImageFile(null);
    setFormIngredients([]);
    setFormPackagings([]);
    setFormLinkedRecipes([]);
    setCustomPlatformPrices({});
    setFormConditions([]);
    setCompetitorInputs({});
    setHasOverriddenPrice(false);
    setHasVariants(false);
    setFormVariants([]);
    setIncludeWastage(false);
    setIsAddingItem(true);
  };

  // Open Edit/View Item
  const handleOpenEditItem = (item: MenuItem) => {
    setEditingItemId(item.id);
    setFormItemName(item.name || '');
    setFormDescription(item.description || '');
    setFormFoodType(normalizeFoodType(item.isVeg || item.foodType));
    setFormCategoryIds(item.categoryIds && item.categoryIds.length > 0 ? item.categoryIds : [selectedCategoryId]);
    setFormImageUrl(item.imageUrl || '');
    setSelectedImageFile(null);

    // Set linked recipes
    setFormLinkedRecipes((item.linkedRecipes || []).map(r => ({
      id: r.id,
      recipeId: r.recipeId,
      recipeName: r.recipeName,
      recipeUnits: r.recipeUnits !== undefined && r.recipeUnits !== null ? r.recipeUnits : 1.0,
      unit: r.unit || 'kg',
      cost: r.cost || 0
    })));

    const isVar = Boolean(item.variants && item.variants.length > 0);
    setHasVariants(isVar);

    // Set ingredients & packagings
    if (!isVar) {
      setFormIngredients((item.linkedIngredients || []).map(ing => ({
        inventoryItemId: ing.inventoryItemId,
        volume: ing.volume,
        unit: normalizeUnit(ing.unit)
      })));

      setFormPackagings((item.linkedPackagings || []).map(p => ({
        packagingItemId: p.packagingItemId,
        packagingItemName: p.packagingItemName || '',
        quantity: p.quantity !== undefined ? p.quantity : 1,
        unitType: p.unitType || 'Piece',
        pricePerPiece: p.pricePerPiece || 0,
        cost: p.cost || 0
      })));

      // Load Channel Prices for non-variant item
      if (item.channelPrices && item.channelPrices.length > 0) {
        let hasCustomPrice = false;
        const platPricesMap: { [platform: string]: number | '' } = {};
        item.channelPrices.forEach(cp => {
          platPricesMap[cp.channelName] = cp.price;
          if (cp.price > 0) hasCustomPrice = true;
        });
        setCustomPlatformPrices(platPricesMap);
        setHasOverriddenPrice(hasCustomPrice);
      } else {
        setCustomPlatformPrices({});
        setHasOverriddenPrice(false);
      }
    } else {
      setFormPackagings([]);
      // Collect unique ingredients from all variants
      const allIngsMap = new Map<number, LinkedIngredient>();
      (item.variants || []).forEach(v => {
        (v.ingredients || []).forEach(vi => {
          if (!allIngsMap.has(vi.inventoryItemId)) {
            allIngsMap.set(vi.inventoryItemId, {
              inventoryItemId: vi.inventoryItemId,
              volume: vi.volume,
              unit: normalizeUnit(vi.unit)
            });
          }
        });
      });
      setFormIngredients(Array.from(allIngsMap.values()));
      setCustomPlatformPrices({});
    }

    // Set variants
    if (isVar && item.variants) {
      let hasCustomPrices = false;
      const loadedVariants = item.variants.map(v => {
        if (v.prices && Object.values(v.prices).some(p => p !== '' && p !== undefined && p !== null && Number(p) > 0)) {
          hasCustomPrices = true;
        }
        const varPkgs: LinkedPackaging[] = (v.packagings && v.packagings.length > 0)
          ? v.packagings.map(pkg => ({
              packagingItemId: pkg.packagingItemId,
              packagingItemName: pkg.packagingItemName || '',
              quantity: pkg.quantity !== undefined && pkg.quantity !== null ? pkg.quantity : 1,
              unitType: pkg.unitType || 'Piece',
              pricePerPiece: pkg.pricePerPiece || 0,
              cost: pkg.cost || 0
            }))
          : (v.packagingItemId ? [{
              packagingItemId: v.packagingItemId,
              packagingItemName: v.packagingItemName || '',
              quantity: 1,
              unitType: 'Piece',
              pricePerPiece: typeof v.packagingCost === 'number' ? v.packagingCost : 0,
              cost: typeof v.packagingCost === 'number' ? v.packagingCost : 0
            }] : []);

        return {
          id: v.id,
          name: v.name,
          packagingItemId: v.packagingItemId || (varPkgs[0]?.packagingItemId || null),
          packagingItemName: v.packagingItemName || (varPkgs[0]?.packagingItemName || ''),
          packagingCost: v.packagingCost !== undefined && v.packagingCost !== null ? v.packagingCost : '',
          packagings: varPkgs,
          prices: v.prices || {},
          ingredients: (v.ingredients || []).map(vi => ({
            inventoryItemId: vi.inventoryItemId,
            volume: vi.volume,
            unit: normalizeUnit(vi.unit)
          })),
          recipes: (v.recipes || (v as any).linkedRecipes || []).map((r: any) => ({
            id: r.id,
            recipeId: r.recipeId,
            recipeName: r.recipeName || '',
            recipeUnits: r.recipeUnits !== undefined && r.recipeUnits !== null ? r.recipeUnits : 1.0,
            unit: r.unit || 'kg',
            cost: r.cost !== undefined && r.cost !== null ? r.cost : 0
          }))
        };
      });
      setFormVariants(loadedVariants);
      setHasOverriddenPrice(hasCustomPrices);
    } else {
      setFormVariants([]);
    }

    // Set conditions
    if (item.conditions && item.conditions.length > 0) {
      setFormConditions(item.conditions.map(c => ({
        id: c.id,
        name: c.name,
        percentage: c.percentage
      })));
    } else {
      setFormConditions([]);
    }

    // Set competitor inputs
    const compMap: { [platform: string]: CompetitorPriceInput[] } = {};
    if (item.competitorPrices && item.competitorPrices.length > 0) {
      item.competitorPrices.forEach(cp => {
        if (!compMap[cp.deliveryApp]) {
          compMap[cp.deliveryApp] = [];
        }
        compMap[cp.deliveryApp].push({
          restaurantName: cp.restaurantName,
          price: cp.price
        });
      });
    }
    setCompetitorInputs(compMap);
    setIncludeWastage(false);
    setIsAddingItem(true);
  };

  // Helper to construct description text from ingredients, recipes, and variant specifications
  const buildAutofillDescription = async (
    targetIngredients: (LinkedIngredient | VariantIngredient)[],
    targetRecipes: LinkedRecipeDto[],
    isVariant: boolean,
    variants: ItemVariant[]
  ): Promise<string> => {
    let activeIngs: (LinkedIngredient | VariantIngredient)[] = [];
    let activeRecs: LinkedRecipeDto[] = [];
    let variantLabel = '';

    // If item has variants, prioritize the first variant's ingredients and recipes as requested
    if (isVariant && variants && variants.length > 0) {
      const firstVariant = variants[0];
      if (firstVariant.name && firstVariant.name.trim()) {
        variantLabel = ` (${firstVariant.name.trim()})`;
      }
      activeIngs = (firstVariant.ingredients && firstVariant.ingredients.length > 0)
        ? firstVariant.ingredients
        : targetIngredients;
      activeRecs = (firstVariant.recipes && firstVariant.recipes.length > 0)
        ? firstVariant.recipes
        : targetRecipes;
    } else {
      activeIngs = targetIngredients || [];
      activeRecs = targetRecipes || [];
    }

    const sections: string[] = [];

    // Helper to format volume numbers nicely (e.g. 1.0 -> 1, 0.5 -> 0.5)
    const formatVol = (v: any): string => {
      if (v === '' || v === null || v === undefined) return '';
      const num = typeof v === 'number' ? v : parseFloat(v);
      if (isNaN(num)) return String(v);
      return Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100);
    };

    // 1. Process Standalone Ingredients: name + volume + volume type (unit)
    const validIngParts: string[] = [];
    activeIngs.forEach(ing => {
      const inv = inventoryOptions.find(o => o.id === ing.inventoryItemId);
      const name = inv?.name || (ing as any).name || (ing as any).ingredientName;
      if (!name) return;

      const volStr = formatVol(ing.volume);
      const unitStr = ing.unit || inv?.unit || '';

      if (volStr) {
        validIngParts.push(`${name} (${volStr} ${unitStr})`.trim());
      } else {
        validIngParts.push(name);
      }
    });

    if (validIngParts.length > 0) {
      sections.push(`Ingredients${variantLabel}: ${validIngParts.join(', ')}`);
    }

    // 2. Process Linked Recipes: recipe name + (inside recipe: inventory name + volume + unit)
    for (const r of activeRecs) {
      let rec = availableRecipes.find(item => item.id === r.recipeId);
      // If recipe details or its ingredients are not cached, fetch on demand
      if (!rec || !rec.ingredients || rec.ingredients.length === 0) {
        try {
          const fetched = await fetchRecipeById(r.recipeId);
          if (fetched) {
            rec = fetched;
            setAvailableRecipes(prev => {
              const existingIdx = prev.findIndex(item => item.id === fetched.id);
              if (existingIdx >= 0) {
                const copy = [...prev];
                copy[existingIdx] = fetched;
                return copy;
              }
              return [...prev, fetched];
            });
          }
        } catch (e) {
          // Continue with whatever info is present
        }
      }

      const recipeName = r.recipeName || rec?.name || 'Recipe';
      const recUnitsStr = formatVol(r.recipeUnits);
      const recUnit = r.unit || rec?.unit || '';
      const recAmountStr = recUnitsStr ? `${recUnitsStr} ${recUnit}`.trim() : '';

      const recIngs = rec?.ingredients || [];
      const recIngParts: string[] = [];

      recIngs.forEach(ing => {
        const ingName = ing.ingredientName || inventoryOptions.find(o => o.id === ing.inventoryItemId)?.name;
        if (!ingName) return;

        const vol = (ing.consumedUnits !== undefined && ing.consumedUnits !== null && ing.consumedUnits > 0)
          ? ing.consumedUnits
          : (ing.startingStock || '');
        const volStr = formatVol(vol);
        const unit = ing.unit || '';

        if (volStr) {
          recIngParts.push(`${ingName} (${volStr} ${unit})`.trim());
        } else {
          recIngParts.push(ingName);
        }
      });

      let recLine = `Recipe: ${recipeName}`;
      if (recAmountStr) {
        recLine += ` (${recAmountStr})`;
      }
      if (recIngParts.length > 0) {
        recLine += ` - ${recIngParts.join(', ')}`;
      }
      sections.push(recLine);
    }

    return sections.join('\n');
  };

  // Handler for Autofill Description button inside Food Item Details form
  const handleAutofillDescription = async () => {
    try {
      setIsAutofillingDescription(true);
      const generated = await buildAutofillDescription(
        formIngredients,
        formLinkedRecipes,
        hasVariants,
        formVariants
      );

      if (!generated.trim()) {
        triggerToast('No ingredients or recipes found. Please add ingredients or recipes first.');
        return;
      }

      setFormDescription(generated);
      triggerToast('Description autofilled from ingredients and recipe!');
    } catch (err: any) {
      console.error('Failed to autofill description:', err);
      triggerToast('Failed to autofill description.');
    } finally {
      setIsAutofillingDescription(false);
    }
  };

  // Handler for Batch Autofill Descriptions for all items in the current category
  const handleBatchAutofillDescriptions = async () => {
    if (!selectedCategory) return;
    const itemsToUpdate = activeItems.filter(item => {
      const hasIngs = (item.linkedIngredients && item.linkedIngredients.length > 0) ||
        (item.variants && item.variants.some(v => v.ingredients && v.ingredients.length > 0));
      const hasRecs = (item.linkedRecipes && item.linkedRecipes.length > 0) ||
        (item.variants && item.variants.some(v => v.recipes && v.recipes.length > 0));
      return hasIngs || hasRecs;
    });

    if (itemsToUpdate.length === 0) {
      triggerToast('No items with ingredients or recipes found in this category.');
      return;
    }

    const confirmMsg = `Autofill descriptions for ${itemsToUpdate.length} item(s) in "${selectedCategory.name}" based on their ingredients and recipes?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      setIsBatchAutofilling(true);
      let updatedCount = 0;

      for (const item of itemsToUpdate) {
        const desc = await buildAutofillDescription(
          item.linkedIngredients || [],
          item.linkedRecipes || [],
          Boolean(item.variants && item.variants.length > 0),
          item.variants || []
        );

        if (desc.trim()) {
          const payload = {
            name: item.name,
            description: desc.trim(),
            foodType: normalizeFoodType(item.isVeg || item.foodType),
            categoryIds: item.categoryIds || [selectedCategory.id],
            imageUrl: item.imageUrl,
            isVariant: Boolean(item.variants && item.variants.length > 0),
            linkedIngredients: (item.linkedIngredients || []).map(ing => ({
              inventoryItemId: ing.inventoryItemId,
              unitSize: typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume as any) || 0),
              unitType: normalizeUnit(ing.unit),
              amount: getIngredientCost(ing)
            })),
            linkedPackagings: (item.linkedPackagings || []).map(pkg => ({
              packagingItemId: pkg.packagingItemId,
              packagingItemName: pkg.packagingItemName,
              unitType: pkg.unitType,
              quantity: typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1),
              pricePerPiece: pkg.pricePerPiece,
              cost: pkg.cost
            })),
            linkedRecipes: (item.linkedRecipes || []).map(r => ({
              recipeId: r.recipeId,
              recipeName: r.recipeName,
              recipeUnits: typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits as any) || 1.0),
              unit: r.unit || 'kg',
              cost: r.cost || 0
            })),
            variants: (item.variants || []).map(v => ({
              variantName: v.name,
              ingredients: (v.ingredients || []).map(vi => ({
                inventoryItemId: vi.inventoryItemId,
                unitSize: typeof vi.volume === 'number' ? vi.volume : (parseFloat(vi.volume as any) || 0),
                unitType: normalizeUnit(vi.unit),
                amount: getIngredientCost(vi)
              })),
              recipes: (v.recipes || []).map((r: any) => ({
                recipeId: r.recipeId,
                recipeName: r.recipeName,
                recipeUnits: typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits as any) || 1.0),
                unit: r.unit || 'kg',
                cost: r.cost || 0
              })),
              packagings: (v.packagings || []).map(pkg => ({
                packagingItemId: pkg.packagingItemId,
                packagingItemName: pkg.packagingItemName,
                quantity: typeof pkg.quantity === 'number' ? pkg.quantity : 1,
                unitType: pkg.unitType || 'Piece',
                pricePerPiece: pkg.pricePerPiece || 0,
                cost: pkg.cost || 0
              }))
            }))
          };
          await updateFoodItem(item.id, payload, null);
          updatedCount++;
        }
      }

      await loadMenuAndCategories();
      triggerToast(`Successfully autofilled descriptions for ${updatedCount} item(s)!`);
    } catch (err: any) {
      console.error('Batch autofill error:', err);
      triggerToast('Error during batch autofill.');
    } finally {
      setIsBatchAutofilling(false);
    }
  };

  // Save Food Item Form Submit
  const handleItemFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formItemName.trim()) return;
    if (formCategoryIds.length === 0) {
      alert('Please map to at least one category.');
      return;
    }

    try {
      // Collect valid competitor prices
      const competitorPricesList: { deliveryApp: string; restaurantName: string; price: number }[] = [];
      Object.entries(competitorInputs).forEach(([platformName, list]) => {
        list.forEach(item => {
          const pVal = typeof item.price === 'number' ? item.price : parseFloat(item.price as string);
          if (item.restaurantName && item.restaurantName.trim() && !isNaN(pVal) && pVal > 0) {
            competitorPricesList.push({
              deliveryApp: platformName,
              restaurantName: item.restaurantName.trim(),
              price: pVal
            });
          }
        });
      });

      // Construct non-variant channel prices (purely dynamic from platforms)
      const channelPricesPayload: { channelName: string; price: number; commissionPercentage: number; profitAmount: number }[] = [];
      if (!hasVariants) {
        platforms.forEach(p => {
          const autoPrice = calculatePlatformPrice(calculatedTargetPrice, p.commission, p.profitPercentage);
          const platPriceVal = customPlatformPrices[p.name];
          const platPriceNum = typeof platPriceVal === 'number' ? platPriceVal : parseFloat(platPriceVal as string);
          const finalPrice = !isNaN(platPriceNum) && platPriceNum > 0
            ? platPriceNum
            : (autoPrice > 0 ? autoPrice : 0);

          if (finalPrice > 0) {
            const cut = finalPrice * ((Number(p.commission) || 0) / 100);
            const netPayout = finalPrice - cut;
            const profit = Math.round((netPayout - calculatedTargetPrice) * 100) / 100;
            channelPricesPayload.push({
              channelName: p.name,
              price: finalPrice,
              commissionPercentage: Number(p.commission) || 0,
              profitAmount: profit
            });
          }
        });
      }

      // Construct profit analyses list
      const profitAnalysesList: {
        channelName: string;
        averageMarketPrice: number;
        commissionPercentage: number;
        platformCut: number;
        netPayout: number;
        projectedProfit: number;
        profitMarginPercentage: number;
      }[] = [];

      platforms.forEach(p => {
        const inputs = competitorInputs[p.name] || [];
        const validInputs = inputs.filter(item => {
          const pVal = typeof item.price === 'number' ? item.price : parseFloat(item.price as string);
          return item.restaurantName && item.restaurantName.trim() && !isNaN(pVal) && pVal > 0;
        });

        if (validInputs.length > 0) {
          const sum = validInputs.reduce((acc, item) => acc + (typeof item.price === 'number' ? item.price : (parseFloat(item.price as string) || 0)), 0);
          const avgMarket = Math.round(sum / validInputs.length);
          const platformCut = Math.round(avgMarket * (p.commission / 100));
          const netPayout = avgMarket - platformCut;
          const costWithMarkup = calculatedTargetPrice > 0 ? calculatedTargetPrice : 1;
          const projectedProfit = Math.round(netPayout - costWithMarkup);
          const profitMargin = costWithMarkup > 0 ? Math.round(((netPayout - costWithMarkup) / costWithMarkup) * 100) : 0;

          profitAnalysesList.push({
            channelName: p.name,
            averageMarketPrice: avgMarket,
            commissionPercentage: p.commission,
            platformCut: platformCut,
            netPayout: netPayout,
            projectedProfit: projectedProfit,
            profitMarginPercentage: profitMargin
          });
        }
      });

      const payload = {
        name: formItemName.trim(),
        description: formDescription.trim(),
        foodType: normalizeFoodType(formFoodType),
        categoryIds: formCategoryIds,
        imageUrl: formImageUrl,
        isVariant: hasVariants,
        linkedIngredients: !hasVariants ? formIngredients.map(ing => ({
          inventoryItemId: ing.inventoryItemId,
          unitSize: typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume as any) || 0),
          unitType: normalizeUnit(ing.unit),
          amount: getIngredientCost(ing)
        })) : [],
        linkedPackagings: !hasVariants ? formPackagings.map(pkg => ({
          packagingItemId: pkg.packagingItemId,
          packagingItemName: pkg.packagingItemName,
          unitType: pkg.unitType,
          quantity: typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1),
          pricePerPiece: pkg.pricePerPiece,
          cost: pkg.cost
        })) : [],
        linkedRecipes: !hasVariants ? formLinkedRecipes.map(r => {
          const rec = availableRecipes.find(item => item.id === r.recipeId);
          return {
            recipeId: r.recipeId,
            recipeName: r.recipeName,
            recipeUnits: typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits as any) || 1.0),
            unit: r.unit || rec?.unit || 'kg',
            cost: r.cost || 0
          };
        }) : [],
        variants: hasVariants ? formVariants.map(v => {
          const vRawCost = getVariantRawCost(v);
          const vTargetPrice = Math.round(vRawCost * (1 + totalMarkupPercent / 100));
          const varChannelPrices: { channelName: string; price: number; commissionPercentage: number; profitAmount: number }[] = [];
          
          platforms.forEach(p => {
            const pPriceVal = v.prices[p.name] !== undefined
              ? v.prices[p.name]
              : Object.entries(v.prices).find(([k]) => k.toLowerCase() === p.name.toLowerCase())?.[1];
            const pPrice = typeof pPriceVal === 'number' ? pPriceVal : parseFloat(pPriceVal as string);
            if (!isNaN(pPrice) && pPrice > 0) {
              const comm = Number(p.commission) || 0;
              const profit = calculatePlatformProfit(pPrice, vTargetPrice, comm);
              varChannelPrices.push({
                channelName: p.name,
                price: pPrice,
                commissionPercentage: comm,
                profitAmount: profit
              });
            }
          });

          return {
            variantName: v.name,
            packagingItemId: v.packagings?.[0]?.packagingItemId || v.packagingItemId || null,
            packagingItemName: v.packagings?.[0]?.packagingItemName || v.packagingItemName || '',
            packagingCost: getVariantPackagingCost(v),
            packagings: (v.packagings || []).map(pkg => ({
              packagingItemId: pkg.packagingItemId,
              packagingItemName: pkg.packagingItemName,
              unitType: pkg.unitType,
              quantity: typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1),
              pricePerPiece: pkg.pricePerPiece,
              cost: pkg.cost
            })),
            channelPrices: varChannelPrices,
            ingredients: v.ingredients.map(ing => ({
              inventoryItemId: ing.inventoryItemId,
              unitSize: typeof ing.volume === 'number' ? ing.volume : (parseFloat(ing.volume as any) || 0),
              unitType: normalizeUnit(ing.unit),
              amount: getIngredientCost(ing)
            })),
            linkedRecipes: (v.recipes || []).map(r => {
              const rec = availableRecipes.find(item => item.id === r.recipeId);
              return {
                recipeId: r.recipeId,
                recipeName: r.recipeName,
                recipeUnits: typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits as any) || 1.0),
                unit: r.unit || rec?.unit || 'kg',
                cost: r.cost || 0
              };
            })
          };
        }) : [],
        conditions: formConditions.map(c => ({
          name: c.name,
          percentage: typeof c.percentage === 'number' ? c.percentage : (parseFloat(c.percentage as any) || 0)
        })),
        channelPrices: channelPricesPayload,
        competitorPrices: competitorPricesList,
        profitAnalyses: profitAnalysesList
      };

      if (editingItemId) {
        await updateFoodItem(editingItemId, payload, selectedImageFile);
        triggerToast('Food item updated successfully');
      } else {
        await addFoodItem(payload, selectedImageFile);
        triggerToast('Food item created successfully');
      }

      // Refresh items
      await loadMenuAndCategories();
      
      // Reset Form & Return to list view
      setEditingItemId(null);
      setFormItemName('');
      setFormDescription('');
      setFormFoodType('veg');
      setFormImageUrl('');
      setSelectedImageFile(null);
      setFormIngredients([]);
      setFormPackagings([]);
      setFormLinkedRecipes([]);
      setCustomPlatformPrices({});
      setFormConditions([]);
      setCompetitorInputs({});
      setHasOverriddenPrice(false);
      setHasVariants(false);
      setFormVariants([]);
      setIsAddingItem(false);
    } catch (err: any) {
      triggerToast(err.message || 'Failed to save food item');
    }
  };

  // Category checkbox handler
  const handleCategoryCheckboxChange = (catId: number, isChecked: boolean) => {
    if (isChecked) {
      setFormCategoryIds([...formCategoryIds, catId]);
    } else {
      setFormCategoryIds(formCategoryIds.filter(id => id !== catId));
    }
  };

  const selectedCategory = categories.find(c => c.id === selectedCategoryId);
  const activeItems = getItemsForCategory(selectedCategoryId);
  const filteredPreviewItems = affectedFoodItems.filter(a =>
    a.item.name.toLowerCase().includes(previewSearchTerm.toLowerCase())
  );

  return (
    <div className="relative w-full space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-zinc-900 border border-yellow-500/30 text-white px-4 py-3 rounded-lg shadow-xl">
          <CheckCircle2 className="w-5 h-5 text-yellow-400" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* ================= TOP FULL-WIDTH STATS CARD (PRICE INCREASE ALERT) ================= */}
      {!isStatsCardDismissed && affectedFoodItems.length > 0 && (
        <div className="w-full bg-gradient-to-r from-rose-950/40 via-zinc-950 to-zinc-950 border border-rose-800/50 hover:border-rose-700/80 rounded-2xl p-5 shadow-2xl relative overflow-hidden transition-all duration-300">
          <div className="absolute top-0 right-0 w-96 h-full bg-rose-500/5 blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
            {/* Left Info Section */}
            <div className="space-y-3 flex-1 min-w-0">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 flex-shrink-0 shadow-inner mt-0.5 sm:mt-0">
                  <TrendingUp className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-base font-extrabold text-white tracking-wide">
                      Inventory & Packaging Price Increase Alert
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-mono font-bold">
                      {affectedFoodItems.length} {affectedFoodItems.length === 1 ? 'Food Item' : 'Food Items'} Affected
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Recent purchases show increased costs for ingredients or packaging materials linked to your recipes. Update menu prices to preserve target margins.
                  </p>
                </div>
              </div>

              {/* Increased Materials Chips */}
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <span className="text-xs font-semibold text-zinc-400">Increased Materials:</span>
                {increasedCostItems.map((mat) => (
                  <div
                    key={`${mat.type}-${mat.id}`}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-zinc-900/90 border border-rose-800/40 text-xs font-medium text-zinc-300 shadow-sm"
                  >
                    <span className="font-bold text-white">{mat.name}</span>
                    <span className="text-zinc-400 font-mono text-[11px]">
                      ₹{mat.previousRate.toFixed(2)}{mat.unitDisplay} → ₹{mat.currentRate.toFixed(2)}{mat.unitDisplay}
                    </span>
                    <span className="text-rose-400 font-mono font-bold bg-rose-950/90 px-1.5 py-0.2 rounded text-[10px] border border-rose-800/60">
                      +₹{mat.rateDiff.toFixed(2)} (+{mat.percentChange.toFixed(0)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Actions Section */}
            <div className="flex items-center gap-2.5 w-full lg:w-auto justify-end flex-shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleLeavePrices}
                className="px-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                title="Keep current prices and stop notifying for these cost levels"
              >
                <span>Leave Current Prices</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedItemIds(affectedFoodItems.map(a => a.item.id));
                  setIsPreviewModalOpen(true);
                }}
                className="flex-1 lg:flex-initial px-5 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold text-xs md:text-sm rounded-xl transition flex items-center justify-center gap-2 shadow-xl hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-black stroke-[2.5]" />
                <span>Review & Apply New Prices</span>
                <ChevronRight className="w-4 h-4 text-black stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={() => setIsStatsCardDismissed(true)}
                className="p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 transition cursor-pointer"
                title="Temporarily hide banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Two Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start relative overflow-hidden">
        
        {/* Left Column: Categories List (Always Visible) */}
        <div className="lg:col-span-4 bg-zinc-950 border border-zinc-900 rounded-2xl p-4 flex flex-col min-h-[calc(100vh-140px)]">
          
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-zinc-900 mb-4">
            <h3 className="text-base font-bold text-white tracking-wide">
              Categories ({categories.length})
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setDownloadCategoryScope('all');
                  setIsDownloadModalOpen(true);
                }}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-yellow-400 transition cursor-pointer border border-zinc-800/80"
                title="Download / Print Menu Prices"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsAddCategoryOpen(true)}
                className="text-sm font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1.5 focus:outline-none cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Category
              </button>
            </div>
          </div>

          {/* Search bar for categories */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search category..."
              value={categorySearchTerm}
              onChange={(e) => setCategorySearchTerm(e.target.value)}
              className="w-full bg-zinc-900/60 border border-zinc-900 text-white rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-yellow-400/50 transition"
            />
          </div>

          {/* Categories List (Draggable reordering) */}
          <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[calc(100vh-280px)] pr-1">
            {filteredCategories.length === 0 ? (
              <div className="text-center py-8 text-zinc-500 text-sm">
                No categories found.
              </div>
            ) : (
              filteredCategories.map((cat, idx) => {
                const isActive = cat.id === selectedCategoryId;
                const count = getItemsForCategory(cat.id).length;
                const isDragging = draggedCategoryIndex === idx;
                const isDragOver = dragOverCategoryIndex === idx;

                return (
                  <div
                    key={cat.id}
                    draggable={!categorySearchTerm.trim()}
                    onDragStart={(e) => handleCategoryDragStart(e, cat.id, idx)}
                    onDragOver={(e) => handleCategoryDragOver(e, idx)}
                    onDrop={(e) => handleCategoryDrop(e, idx)}
                    onDragEnd={handleCategoryDragEnd}
                    className={`group w-full flex items-center justify-between px-3.5 py-3 rounded-xl transition text-left select-none ${
                      isDragging
                        ? 'opacity-40 border-2 border-dashed border-yellow-400 bg-zinc-900/60 scale-[0.98]'
                        : isDragOver
                        ? 'border-t-2 border-yellow-400 bg-zinc-900/80 shadow-lg'
                        : isActive
                        ? 'bg-zinc-900 text-yellow-400 border border-zinc-800'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-900/40 border border-transparent'
                    }`}
                    onClick={() => {
                      setSelectedCategoryId(cat.id);
                      setFormCategoryIds([cat.id]);
                      if (isAddingItem || editingItemId !== null) {
                        setIsAddingItem(false);
                        setEditingItemId(null);
                        setFormItemName('');
                        setFormDescription('');
                        setFormFoodType('veg');
                        setFormImageUrl('');
                        setSelectedImageFile(null);
                        setFormIngredients([]);
                        setFormPackagings([]);
                        setCustomPlatformPrices({});
                        setFormConditions([]);
                        setCompetitorInputs({});
                        setHasOverriddenPrice(false);
                        setHasVariants(false);
                        setFormVariants([]);
                      }
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                      <div 
                        className="p-0.5 text-zinc-600 group-hover:text-yellow-400/80 cursor-grab active:cursor-grabbing transition-colors flex-shrink-0"
                        title="Drag to reorder category"
                      >
                        <GripVertical className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-semibold select-none truncate">
                        {cat.name} ({count})
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveCategoryDropdown(activeCategoryDropdown === cat.id ? null : cat.id);
                        }}
                        className="p-1 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-white transition focus:outline-none cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {/* Dropdown Menu */}
                      {activeCategoryDropdown === cat.id && (
                        <div className="absolute right-0 top-7 w-36 bg-zinc-950 border border-zinc-800 rounded-lg shadow-2xl py-1 z-30">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditCategoryId(cat.id);
                              setEditCategoryName(cat.name);
                              setIsEditCategoryOpen(true);
                              setActiveCategoryDropdown(null);
                            }}
                            className="w-full px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900 hover:text-white transition flex items-center gap-1.5 text-left focus:outline-none cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            Rename
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCategory(cat.id);
                            }}
                            className="w-full px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300 transition flex items-center gap-1.5 text-left focus:outline-none cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* Right Column: Items Panel OR Add Item Form Slide-in */}
        <div className="lg:col-span-8 bg-zinc-950 border border-zinc-900 rounded-2xl p-6 min-h-[calc(100vh-140px)] flex flex-col relative transition-all duration-300">
          
          {!isAddingItem ? (
            /* ================= VIEW: ITEMS LIST ================= */
            <>
              {selectedCategory ? (
                <>
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-900 mb-4">
                    <h2 className="text-lg font-bold text-white tracking-wide">
                      {selectedCategory.name} ({activeItems.length})
                    </h2>
                  </div>

                  {/* Actions Row */}
                  <div className="flex items-center justify-between gap-4 mb-6 text-sm font-semibold flex-wrap">
                    <button
                      onClick={handleOpenAddItem}
                      className="text-yellow-400 hover:text-yellow-300 hover:underline transition flex items-center gap-1.5 focus:outline-none cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add New Item
                    </button>

                    {activeItems.length > 0 && (
                      <button
                        type="button"
                        onClick={handleBatchAutofillDescriptions}
                        disabled={isBatchAutofilling}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-yellow-400 bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 rounded-xl transition cursor-pointer disabled:opacity-50 active:scale-95 shadow-sm"
                        title="Autofill descriptions for all items in this category based on ingredients & recipes"
                      >
                        {isBatchAutofilling ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>Autofill All Descriptions</span>
                      </button>
                    )}
                  </div>

                  {/* Food Items list rendering */}
                  <div className="flex-1 space-y-4 overflow-y-auto max-h-[calc(100vh-280px)] pr-1 animate-fade-in">
                    {activeItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-16 text-zinc-500">
                        <p className="text-sm">No food items added in this category.</p>
                        <button
                          onClick={handleOpenAddItem}
                          className="mt-3 px-4 py-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-yellow-400 rounded-xl text-sm font-bold transition cursor-pointer"
                        >
                          Create First Item
                        </button>
                      </div>
                    ) : (
                      activeItems.map((item) => {
                        const itemMarkup = (item.conditions || []).reduce((acc, c) => acc + (typeof c.percentage === 'number' ? c.percentage : (parseFloat(c.percentage as any) || 0)), 0);
                        const isVar = Boolean(item.variants && item.variants.length > 0);
                        const offlinePlatform = platforms.find(p => p.name.toLowerCase() === 'offline');
                        const offlineProfitPct = offlinePlatform?.profitPercentage || 0;

                        let displayPrice = item.price || '₹0';
                        if (!isVar) {
                          const offCp = (item.channelPrices || []).slice().reverse().find(cp => cp.channelName && cp.channelName.toLowerCase() === 'offline');
                          if (offCp && Number(offCp.price) > 0) {
                            displayPrice = `₹${offCp.price}`;
                          } else {
                            const itemIngCost = getRawCostOfIngredients(item.linkedIngredients || []);
                            const itemPkgCost = getPackagingCostTotal(item.linkedPackagings || []);
                            const rawBaseCost = Math.round((itemIngCost + itemPkgCost) * 100) / 100;
                            const targetPrice = Math.round(rawBaseCost * (1 + itemMarkup / 100));
                            const calculatedOffline = calculatePlatformPrice(targetPrice, 0, offlineProfitPct);
                            displayPrice = calculatedOffline > 0 ? `₹${calculatedOffline}` : (targetPrice > 0 ? `₹${targetPrice}` : `₹0`);
                          }
                        } else if (item.variants && item.variants.length > 0) {
                          const variantPrices: number[] = [];
                          item.variants.forEach(v => {
                            const offPriceRaw = v.prices?.['Offline'] !== undefined && v.prices?.['Offline'] !== '' 
                              ? v.prices['Offline'] 
                              : (v.prices?.['offline'] !== undefined && v.prices?.['offline'] !== '' ? v.prices['offline'] : null);
                            const offPriceNum = offPriceRaw !== null ? Number(offPriceRaw) : NaN;
                            if (!isNaN(offPriceNum) && offPriceNum > 0) {
                              variantPrices.push(offPriceNum);
                            } else {
                              const vRawCost = getVariantRawCost(v);
                              const vTargetPrice = Math.round(vRawCost * (1 + itemMarkup / 100));
                              const calcOffline = calculatePlatformPrice(vTargetPrice, 0, offlineProfitPct);
                              if (calcOffline > 0) variantPrices.push(calcOffline);
                              else if (vTargetPrice > 0) variantPrices.push(vTargetPrice);
                            }
                          });
                          if (variantPrices.length > 0) {
                            const minP = Math.min(...variantPrices);
                            const maxP = Math.max(...variantPrices);
                            displayPrice = minP === maxP ? `₹${minP}` : `₹${minP} - ₹${maxP}`;
                          }
                        }

                        return (
                          <div
                            key={item.id}
                            onClick={() => handleOpenEditItem(item)}
                            className="flex items-center justify-between p-4 bg-zinc-950/40 hover:bg-zinc-900/60 border border-zinc-900/80 hover:border-yellow-400/50 rounded-2xl transition-all duration-200 group cursor-pointer shadow-sm hover:shadow-md"
                          >
                            <div className="flex items-center gap-4 flex-1 min-w-0">
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-16 h-16 rounded-xl object-cover bg-zinc-900 border border-zinc-800 flex-shrink-0 group-hover:scale-105 transition-transform duration-200"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                                }}
                              />

                              <div className="space-y-1.5 min-w-0">
                                <div className="flex items-center gap-2">
                                  {/* Veg / Non-Veg / Egg indicator */}
                                  {normalizeFoodType(item.isVeg) === 'veg' && (
                                    <div className="w-4 h-4 border border-emerald-600 flex items-center justify-center bg-emerald-950/20 p-0.5 rounded-sm flex-shrink-0" title="Vegetarian">
                                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                                    </div>
                                  )}
                                  {normalizeFoodType(item.isVeg) === 'non-veg' && (
                                    <div className="w-4 h-4 border border-rose-600 flex items-center justify-center bg-rose-950/20 p-0.5 rounded-sm flex-shrink-0" title="Non-Vegetarian">
                                      <div className="w-2 h-2 rounded-full bg-rose-500" />
                                    </div>
                                  )}
                                  {normalizeFoodType(item.isVeg) === 'egg' && (
                                    <div className="w-4 h-4 border border-amber-500 flex items-center justify-center bg-amber-950/20 p-0.5 rounded-sm flex-shrink-0" title="Contains Egg">
                                      <div className="w-2 h-2 rounded-full bg-amber-400" />
                                    </div>
                                  )}
                                  <h4 className="text-sm font-bold text-white group-hover:text-yellow-400 transition truncate">
                                    {item.name}
                                  </h4>
                                </div>
                                
                                <div className="space-y-0.5">
                                  <p className="text-sm font-bold text-zinc-300">
                                    {displayPrice}
                                  </p>
                                  {item.description && (
                                    <p className="text-xs text-zinc-400 line-clamp-1 italic max-w-md">
                                      {item.description}
                                    </p>
                                  )}
                                  {item.variants && item.variants.length > 0 && (
                                    <p className="text-xs text-zinc-400 font-semibold truncate">
                                      Variants: {item.variants.map(v => v.name).join(', ')}
                                    </p>
                                  )}
                                </div>
                                
                                {item.linkedIngredients.length > 0 && (
                                  <span className="inline-block text-xs text-yellow-400 bg-yellow-400/10 px-2.5 py-0.5 border border-yellow-400/20 rounded font-medium">
                                    Linked Ingredients: {item.linkedIngredients.length}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 pl-3">
                              <button
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  if (confirm(`Remove "${item.name}"?`)) {
                                    try {
                                      await deleteFoodItem(item.id);
                                      await loadMenuAndCategories();
                                      triggerToast('Item removed successfully');
                                    } catch (err: any) {
                                      triggerToast(err.message || 'Failed to remove item');
                                    }
                                  }
                                }}
                                className="p-2 hover:bg-zinc-800 rounded-xl text-zinc-500 hover:text-red-400 transition opacity-0 group-hover:opacity-100 focus:outline-none cursor-pointer"
                                title="Delete Item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                              <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-yellow-400 group-hover:translate-x-1 transition-all" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-zinc-500">
                  <p className="text-sm">Select a category to view menu items.</p>
                </div>
              )}
            </>
          ) : (
            /* ================= VIEW: SLIDE-IN ADD/EDIT FOOD ITEM FORM ================= */
            <div className="flex-1 flex flex-col animate-slide-in-right">
              {/* Back Header */}
              <div className="flex items-center justify-between pb-3 border-b border-zinc-900 mb-5">
                <button
                  onClick={() => {
                    setIsAddingItem(false);
                    setEditingItemId(null);
                  }}
                  className="flex items-center gap-2 text-sm font-semibold text-zinc-400 hover:text-white transition focus:outline-none cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Menu List
                </button>
                <h3 className="text-base font-bold text-white tracking-wide">
                  {editingItemId ? 'Edit Food Item Details' : 'Add Food Item Details'}
                </h3>
              </div>

              {/* Form Scrollable Area */}
              <form onSubmit={handleItemFormSubmit} className="flex-1 space-y-6 overflow-y-auto max-h-[calc(100vh-260px)] pr-1 pb-4">
                
                {/* 1. Item Name */}
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Classic French Fries"
                    value={formItemName}
                    onChange={(e) => setFormItemName(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400/50"
                  />
                </div>

                {/* 2. Description */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                      Description
                    </label>
                    <button
                      type="button"
                      onClick={handleAutofillDescription}
                      disabled={isAutofillingDescription}
                      className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-yellow-400 bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 rounded-xl transition cursor-pointer disabled:opacity-50 active:scale-95 shadow-sm"
                      title="Autofill description from ingredients and recipe"
                    >
                      {isAutofillingDescription ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>Autofill Description</span>
                    </button>
                  </div>
                  <textarea
                    placeholder="Enter detailed description of the food item..."
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    rows={4}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400/50 resize-none font-normal leading-relaxed"
                  />
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Click "Autofill Description" to auto-populate from ingredients, recipe inventories, and variant specs.
                  </p>
                </div>

                {/* 3. Food Type Selection: Veg, Non-Veg, Egg */}
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Food Type
                  </label>
                  <div className="flex gap-4">
                    {([
                      { id: 'veg' as const, label: 'VEG', color: 'border-emerald-500 text-emerald-400 bg-emerald-500/10' },
                      { id: 'non-veg' as const, label: 'NON VEG', color: 'border-rose-500 text-rose-400 bg-rose-500/10' },
                      { id: 'egg' as const, label: 'EGG', color: 'border-amber-400 text-amber-400 bg-amber-400/10' }
                    ] as const).map((type) => {
                      const isSelected = normalizeFoodType(formFoodType) === type.id;
                      return (
                        <button
                          key={type.id}
                          type="button"
                          onClick={() => setFormFoodType(type.id)}
                          className={`flex-1 py-2.5 px-3 border rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                            isSelected
                              ? `${type.color} ring-1 ring-yellow-400/30 shadow-sm`
                              : 'bg-transparent border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
                          }`}
                        >
                          <span className={`w-2.5 h-2.5 rounded-full ${
                            type.id === 'veg' ? 'bg-emerald-500' : type.id === 'non-veg' ? 'bg-rose-500' : 'bg-amber-400'
                          }`} />
                          {type.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Menu Category mapping checkboxes */}
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Menu Categories Linkage
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 p-3 bg-zinc-900/30 border border-zinc-900 rounded-xl">
                    {categories.map((cat) => {
                      const isChecked = formCategoryIds.includes(cat.id);
                      return (
                        <label
                          key={cat.id}
                          className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer select-none py-1 hover:text-white transition"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => handleCategoryCheckboxChange(cat.id, e.target.checked)}
                            className="w-4 h-4 rounded border-zinc-800 accent-yellow-400 bg-zinc-900 focus:ring-0 cursor-pointer"
                          />
                          {cat.name}
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Styled Swiggy/Zomato style image upload area */}
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Item Photos
                  </label>
                  <div className="flex gap-4 items-center">
                    {/* Image Preview Box */}
                    <div className="w-24 h-24 rounded-xl border border-zinc-900 bg-zinc-900 flex items-center justify-center overflow-hidden">
                      {formImageUrl ? (
                        <img src={formImageUrl} alt="Food Preview" className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-xs text-zinc-500 font-medium">No Preview</div>
                      )}
                    </div>

                    {/* Upload Interactive Container */}
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 h-24 border border-dashed border-blue-500/40 hover:border-blue-500/70 bg-blue-500/5 hover:bg-blue-500/10 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Upload className="w-5 h-5 text-blue-500" />
                      <span className="text-sm font-bold text-blue-500">Upload</span>
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/*"
                        onChange={handleImageFileChange}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>

                {/* 5.5 Variants Definition (Placed before Link Inventories) */}
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-900 mb-3">
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                      Variants (Sizes / Portions)
                    </label>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hasVariants}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setHasVariants(checked);
                            if (checked && formVariants.length === 0) {
                              const newIngredients = formIngredients.map(ing => ({
                                inventoryItemId: ing.inventoryItemId,
                                volume: 0,
                                unit: ing.unit
                              }));
                              const initialPrices: { [platform: string]: number | '' } = {};
                              platforms.forEach(p => {
                                initialPrices[p.name] = '';
                              });
                              const defaultPkg = packagingOptions[0];
                              const defaultId = defaultPkg?.id || 0;
                              const defaultUnit = defaultPkg?.unitType || 'Piece';
                              const defaultRate = defaultPkg?.pricePerPiece || 0;
                              const initPkgs: LinkedPackaging[] = packagingOptions.length > 0 ? [{
                                packagingItemId: defaultId,
                                packagingItemName: defaultPkg?.name || '',
                                quantity: 1,
                                unitType: defaultUnit,
                                pricePerPiece: defaultRate,
                                cost: defaultRate
                              }] : [];

                              setFormVariants([
                                {
                                  id: '1',
                                  name: '',
                                  packagings: initPkgs,
                                  prices: initialPrices,
                                  ingredients: newIngredients,
                                  recipes: []
                                }
                              ]);
                            }
                          }}
                          className="w-3.5 h-3.5 rounded accent-yellow-400 bg-zinc-900 cursor-pointer"
                        />
                        This Item Has Variants
                      </label>
                      {hasVariants && (
                        <button
                          type="button"
                          onClick={() => {
                            const newId = Date.now().toString();
                            const newIngredients = formIngredients.map(ing => ({
                              inventoryItemId: ing.inventoryItemId,
                              volume: 0,
                              unit: ing.unit
                            }));
                            const newPrices: { [platform: string]: number | '' } = {};
                            platforms.forEach(p => {
                              newPrices[p.name] = '';
                            });
                            const defaultPkg = packagingOptions[0];
                            const defaultId = defaultPkg?.id || 0;
                            const defaultUnit = defaultPkg?.unitType || 'Piece';
                            const defaultRate = defaultPkg?.pricePerPiece || 0;
                            const initPkgs: LinkedPackaging[] = packagingOptions.length > 0 ? [{
                              packagingItemId: defaultId,
                              packagingItemName: defaultPkg?.name || '',
                              quantity: 1,
                              unitType: defaultUnit,
                              pricePerPiece: defaultRate,
                              cost: defaultRate
                            }] : [];

                            const newVar: ItemVariant = {
                              id: newId,
                              name: '',
                              packagings: initPkgs,
                              prices: newPrices,
                              ingredients: newIngredients,
                              recipes: []
                            };
                            setFormVariants([...formVariants, newVar]);
                          }}
                          className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1 focus:outline-none cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Variant Option
                        </button>
                      )}
                    </div>
                  </div>

                  {hasVariants && (
                    <div className="space-y-4 mb-5">
                      {formVariants.map((v, vIdx) => {
                        const totalPkgCost = getVariantPackagingCost(v);
                        return (
                          <div key={v.id} className="p-4 bg-zinc-900/40 border border-zinc-900 rounded-2xl space-y-3 animate-fade-in shadow-sm">
                            
                            {/* Top row: Variant Name, Pkg Total Badge, Delete Variant */}
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 justify-between">
                              <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                                <span className="text-xs font-bold text-zinc-500 font-mono">#{vIdx + 1}</span>
                                <input
                                  type="text"
                                  required
                                  placeholder="Variant Name (e.g. 5 pieces, 8 pieces, Full)"
                                  value={v.name}
                                  onChange={(e) => {
                                    const updated = formVariants.map((item, idx) =>
                                      idx === vIdx ? { ...item, name: e.target.value } : item
                                    );
                                    setFormVariants(updated);
                                  }}
                                  className="flex-1 bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2 text-sm font-semibold focus:outline-none focus:border-yellow-400/50"
                                />
                              </div>

                              <div className="flex items-center gap-3">
                                {getVariantRecipesCost(v) > 0 && (
                                  <span className="text-xs text-cyan-400 font-extrabold bg-cyan-400/10 border border-cyan-400/20 px-3 py-1.5 rounded-xl font-mono">
                                    Recipe: ₹{getVariantRecipesCost(v).toFixed(2)}
                                  </span>
                                )}
                                <span className="text-xs text-yellow-400 font-extrabold bg-yellow-400/10 border border-yellow-400/20 px-3 py-1.5 rounded-xl font-mono">
                                  Pkg Total: ₹{totalPkgCost.toFixed(2)}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setFormVariants(formVariants.filter((_, idx) => idx !== vIdx));
                                  }}
                                  className="p-2 hover:bg-red-500/10 text-zinc-500 hover:text-red-400 rounded-xl transition border border-transparent hover:border-red-500/20 cursor-pointer"
                                  title="Delete Variant"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Packaging Materials for this Variant */}
                            <div className="p-3 bg-zinc-950/70 border border-zinc-900 rounded-xl space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                                  Packaging Materials for {v.name || `Variant ${vIdx + 1}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => addVariantPackaging(vIdx)}
                                  className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1 cursor-pointer focus:outline-none"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add Packaging</span>
                                </button>
                              </div>

                              {(!v.packagings || v.packagings.length === 0) ? (
                                <div className="flex items-center justify-between py-2 text-xs text-zinc-500">
                                  <span>No packaging container linked to this variant.</span>
                                  <button
                                    type="button"
                                    onClick={() => addVariantPackaging(vIdx)}
                                    className="text-xs text-yellow-400 hover:underline font-semibold cursor-pointer"
                                  >
                                    + Link Packaging
                                  </button>
                                </div>
                              ) : (
                                <div className="space-y-2 pt-1">
                                  {v.packagings.map((pkg, pIdx) => {
                                    return (
                                      <div key={pIdx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-zinc-900/60 border border-zinc-800/80 p-2 rounded-xl text-xs">
                                        {/* Container dropdown */}
                                        <select
                                          value={pkg.packagingItemId}
                                          onChange={(e) => updateVariantPackaging(vIdx, pIdx, 'packagingItemId', parseInt(e.target.value))}
                                          className="flex-1 min-w-[160px] bg-zinc-950 border border-zinc-800 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
                                        >
                                          {packagingOptions.map(p => (
                                            <option key={p.id} value={p.id}>
                                              {p.name} (₹{p.pricePerPiece.toFixed(2)} / {p.unitType})
                                            </option>
                                          ))}
                                        </select>

                                        {/* Quantity input */}
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-zinc-500">Qty:</span>
                                          <input
                                            type="number"
                                            step="any"
                                            min="0.1"
                                            value={pkg.quantity}
                                            onChange={(e) => updateVariantPackaging(vIdx, pIdx, 'quantity', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                                            className="w-14 bg-zinc-950 border border-zinc-800 text-white rounded-lg px-2 py-1 text-xs text-center font-bold font-mono focus:outline-none"
                                          />
                                          <span className="text-zinc-400 font-medium">{pkg.unitType || 'Piece'}</span>
                                        </div>

                                        {/* Subtotal cost badge */}
                                        <span className="font-mono font-bold text-yellow-400 bg-yellow-400/10 px-2.5 py-1 rounded-lg border border-yellow-400/20">
                                          ₹{(pkg.cost || 0).toFixed(2)}
                                        </span>

                                        {/* Delete packaging item */}
                                        <button
                                          type="button"
                                          onClick={() => removeVariantPackaging(vIdx, pIdx)}
                                          className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                                          title="Remove packaging item"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Linked Recipes for this Variant */}
                            <div className="p-3 bg-zinc-950/70 border border-zinc-900 rounded-xl space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <ChefHat className="w-3.5 h-3.5 text-yellow-400" />
                                  <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                                    Linked Recipes for {v.name || `Variant ${vIdx + 1}`}
                                  </span>
                                  <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-full bg-zinc-900 text-zinc-500 border border-zinc-800">
                                    Optional
                                  </span>
                                  {getVariantRecipesCost(v) > 0 && (
                                    <span className="text-[11px] bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-2 py-0.5 rounded font-bold font-mono">
                                      Recipe Total: ₹{getVariantRecipesCost(v).toFixed(2)}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => addVariantRecipeRow(vIdx)}
                                  className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1 cursor-pointer focus:outline-none"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add Recipe</span>
                                </button>
                              </div>

                              {(!v.recipes || v.recipes.length === 0) ? (
                                <div className="flex items-center justify-between py-2 text-xs text-zinc-500">
                                  <span>No recipe linked to this variant. (Optional)</span>
                                  <button
                                    type="button"
                                    onClick={() => addVariantRecipeRow(vIdx)}
                                    className="text-xs text-yellow-400 hover:underline font-semibold cursor-pointer"
                                  >
                                    + Link Recipe
                                  </button>
                                </div>
                              ) : (
                                <div className="space-y-2 pt-1">
                                  {v.recipes.map((r, rIdx) => {
                                    return (
                                      <div key={rIdx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-zinc-900/60 border border-zinc-800/80 p-2 rounded-xl text-xs">
                                        {/* Recipe dropdown */}
                                        <select
                                          value={r.recipeId}
                                          onChange={(e) => updateVariantRecipeRow(vIdx, rIdx, 'recipeId', parseInt(e.target.value))}
                                          className="flex-1 min-w-[160px] bg-zinc-950 border border-zinc-800 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
                                        >
                                          {availableRecipes.map(rec => {
                                            const rate = rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0;
                                            const unitLabel = rec.unit || 'kg';
                                            return (
                                              <option key={rec.id} value={rec.id}>
                                                {rec.name} (Rate: ₹{rate.toFixed(2)} / {unitLabel})
                                              </option>
                                            );
                                          })}
                                        </select>

                                        {/* Quantity & Unit input */}
                                        <div className="flex items-center gap-1.5 bg-zinc-950 px-2 py-1 rounded-lg border border-zinc-800">
                                          <input
                                            type="number"
                                            step="any"
                                            min="0.001"
                                            placeholder="1"
                                            value={r.recipeUnits !== undefined ? r.recipeUnits : 1.0}
                                            onChange={(e) => updateVariantRecipeRow(vIdx, rIdx, 'recipeUnits', e.target.value)}
                                            className="w-14 bg-transparent text-xs text-cyan-400 font-black focus:outline-none text-center font-mono"
                                          />
                                          {(() => {
                                            const rec = availableRecipes.find((item) => item.id === r.recipeId);
                                            const baseUnit = (rec?.unit || 'kg').toLowerCase().trim();
                                            const currentUnit = (r.unit || rec?.unit || 'kg').toLowerCase().trim();

                                            if (baseUnit === 'kg' || baseUnit === 'kilogram' || baseUnit === 'gm' || baseUnit === 'grams') {
                                              return (
                                                <select
                                                  value={currentUnit === 'gm' || currentUnit === 'g' ? 'gm' : 'kg'}
                                                  onChange={(e) => updateVariantRecipeRow(vIdx, rIdx, 'unit', e.target.value)}
                                                  className="bg-zinc-900 border border-zinc-800 text-yellow-400 font-bold rounded px-1.5 py-0.5 text-[11px] focus:outline-none cursor-pointer uppercase"
                                                >
                                                  <option value="kg">KG</option>
                                                  <option value="gm">gm</option>
                                                </select>
                                              );
                                            } else if (baseUnit === 'litre' || baseUnit === 'liter' || baseUnit === 'l' || baseUnit === 'ml') {
                                              return (
                                                <select
                                                  value={currentUnit === 'ml' ? 'ml' : 'litre'}
                                                  onChange={(e) => updateVariantRecipeRow(vIdx, rIdx, 'unit', e.target.value)}
                                                  className="bg-zinc-900 border border-zinc-800 text-yellow-400 font-bold rounded px-1.5 py-0.5 text-[11px] focus:outline-none cursor-pointer uppercase"
                                                >
                                                  <option value="litre">Litre</option>
                                                  <option value="ml">ml</option>
                                                </select>
                                              );
                                            } else if (baseUnit === 'piece' || baseUnit === 'pc' || baseUnit === 'pcs') {
                                              return (
                                                <span className="text-[11px] text-yellow-400 font-bold uppercase px-1">
                                                  Piece
                                                </span>
                                              );
                                            } else {
                                              return (
                                                <span className="text-[11px] text-yellow-400 font-bold uppercase px-1">
                                                  {rec?.unit || r.unit || 'unit'}
                                                </span>
                                              );
                                            }
                                          })()}
                                        </div>

                                        {/* Subtotal cost badge */}
                                        <span className="font-mono font-bold text-yellow-400 bg-yellow-400/10 px-2.5 py-1 rounded-lg border border-yellow-400/20 whitespace-nowrap min-w-[60px] text-right">
                                          ₹{r.cost || 0}
                                        </span>

                                        {/* Delete recipe item */}
                                        <button
                                          type="button"
                                          onClick={() => removeVariantRecipeRow(vIdx, rIdx)}
                                          className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                                          title="Remove recipe from variant"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 6. Link Inventories section */}
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-900 mb-3">
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                      Link Inventories (Ingredients)
                    </label>
                    <button
                      type="button"
                      onClick={addIngredientRow}
                      className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1 focus:outline-none cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Ingredient
                    </button>
                  </div>

                  <div className="space-y-2">
                    {formIngredients.length === 0 ? (
                      <div className="text-center py-4 bg-zinc-900/10 border border-dashed border-zinc-900 rounded-xl text-sm text-zinc-400">
                        No stock items linked. Recipe base costing will default to ₹0.
                      </div>
                    ) : (
                      formIngredients.map((ing, idx) => {
                        const selectedOpt = inventoryOptions.find(o => o.id === ing.inventoryItemId);
                        const itemCategories = Array.from(new Set(inventoryOptions.map(o => o.category)));
                        const currentCat = selectedOpt?.category || itemCategories[0] || '';
                        const itemsInCategory = inventoryOptions.filter(o => o.category === currentCat);

                        return (
                          <div
                            key={idx}
                            className="flex flex-wrap md:flex-nowrap items-center gap-2 p-2 bg-zinc-900/30 border border-zinc-900 rounded-xl"
                          >
                            {/* Stock Category select */}
                            <select
                              value={currentCat}
                              onChange={(e) => {
                                const newCatOpts = inventoryOptions.filter(o => o.category === e.target.value);
                                if (newCatOpts.length > 0) {
                                  updateIngredient(idx, 'inventoryItemId', newCatOpts[0].id);
                                }
                              }}
                              className="w-1/3 bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2.5 py-2 text-sm focus:outline-none cursor-pointer"
                            >
                              {itemCategories.map(catName => (
                                <option key={catName} value={catName}>{catName}</option>
                              ))}
                            </select>

                            {/* Stock Item select */}
                            <select
                              value={ing.inventoryItemId}
                              onChange={(e) => updateIngredient(idx, 'inventoryItemId', parseInt(e.target.value))}
                              className="w-1/3 bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2.5 py-2 text-sm focus:outline-none cursor-pointer"
                            >
                              {itemsInCategory.map(itemOpt => (
                                <option key={itemOpt.id} value={itemOpt.id}>{itemOpt.name}</option>
                              ))}
                            </select>

                            {/* Input for Volume (Only if item does NOT have variants) */}
                            {!hasVariants && (
                              <div className="flex items-center gap-1.5 flex-1">
                                <input
                                  type="number"
                                  step="any"
                                  required
                                  min="0.001"
                                  placeholder="Qty"
                                  value={ing.volume || ''}
                                  onChange={(e) => updateIngredient(idx, 'volume', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                                  className="w-16 bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-sm focus:outline-none text-center font-bold"
                                />
                                
                                {/* Dynamic Unit Selector */}
                                {(() => {
                                  const uLower = (selectedOpt?.unit || 'Kg').toLowerCase();
                                  if (uLower === 'kg') {
                                    return (
                                      <select
                                        value={ing.unit}
                                        onChange={(e) => updateIngredient(idx, 'unit', e.target.value)}
                                        className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-xs focus:outline-none cursor-pointer font-semibold uppercase"
                                      >
                                        <option value="Kg">KG</option>
                                        <option value="gm">gm</option>
                                      </select>
                                    );
                                  } else if (uLower === 'piece' || uLower === 'peice' || uLower === 'pc' || uLower === 'pcs') {
                                    return (
                                      <select
                                        value={ing.unit}
                                        onChange={(e) => updateIngredient(idx, 'unit', e.target.value)}
                                        className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-xs focus:outline-none cursor-pointer font-semibold uppercase"
                                      >
                                        <option value="Piece">Piece</option>
                                        <option value="gm">gm</option>
                                        <option value="Kg">KG</option>
                                      </select>
                                    );
                                  } else if (uLower === 'litre' || uLower === 'litres' || uLower === 'l') {
                                    return (
                                      <select
                                        value={ing.unit}
                                        onChange={(e) => updateIngredient(idx, 'unit', e.target.value)}
                                        className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-xs focus:outline-none cursor-pointer font-semibold uppercase"
                                      >
                                        <option value="Litre">Litre</option>
                                        <option value="ml">ml</option>
                                      </select>
                                    );
                                  } else {
                                    return (
                                      <span className="text-xs text-zinc-400 font-semibold uppercase px-2">
                                        {selectedOpt?.unit || 'Kg'}
                                      </span>
                                    );
                                  }
                                })()}
                                <span className="text-sm font-bold text-yellow-400 pl-1.5 whitespace-nowrap">
                                  ₹{getIngredientCost(ing)}
                                </span>
                              </div>
                            )}

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => removeIngredientRow(idx)}
                              className="p-1.5 hover:bg-zinc-800 text-zinc-500 hover:text-red-400 rounded-lg transition focus:outline-none"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })
                    )}

                    {/* Configure Quantities Per Variant */}
                    {hasVariants && formVariants.length > 0 && formIngredients.length > 0 && (
                      <div className="mt-5 space-y-4 border-t border-zinc-900 pt-4">
                        <span className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                          Ingredient Quantities Per Variant
                        </span>
                        
                        {formVariants.map((v, vIdx) => {
                          return (
                            <div key={v.id} className="p-3.5 bg-zinc-900/10 border border-zinc-900 rounded-xl space-y-3">
                              <span className="text-sm font-bold text-yellow-400">
                                {v.name || `Variant ${vIdx + 1}`}
                              </span>

                              <div className="space-y-2">
                                {formIngredients.map((ing) => {
                                  const opt = inventoryOptions.find(o => o.id === ing.inventoryItemId);
                                  if (!opt) return null;

                                  const varIngIdx = (v.ingredients || []).findIndex(vi => vi.inventoryItemId === ing.inventoryItemId);
                                  const varIng = varIngIdx >= 0
                                    ? v.ingredients[varIngIdx]
                                    : { inventoryItemId: ing.inventoryItemId, volume: '' as number | '', unit: ing.unit };

                                  return (
                                    <div key={ing.inventoryItemId} className="flex items-center justify-between text-sm p-2.5 bg-zinc-900/30 rounded-lg">
                                      <span className="text-zinc-200 font-semibold">{opt.name}</span>
                                      
                                      <div className="flex items-center gap-2">
                                        <input
                                          type="number"
                                          step="any"
                                          required
                                          min="0.001"
                                          placeholder="Qty"
                                          value={varIng.volume !== undefined && varIng.volume !== null && varIng.volume !== '' ? varIng.volume : ''}
                                          onChange={(e) => {
                                            const raw = e.target.value;
                                            const val = raw === '' ? '' : (parseFloat(raw) || 0);
                                            const updatedVariants = formVariants.map((item, idx) => {
                                              if (idx !== vIdx) return item;
                                              const ings = [...(item.ingredients || [])];
                                              const targetIdx = ings.findIndex(vi => vi.inventoryItemId === ing.inventoryItemId);
                                              if (targetIdx >= 0) {
                                                ings[targetIdx] = { ...ings[targetIdx], volume: val };
                                              } else {
                                                ings.push({ inventoryItemId: ing.inventoryItemId, volume: val, unit: ing.unit });
                                              }
                                              return { ...item, ingredients: ings };
                                            });
                                            setFormVariants(updatedVariants);
                                          }}
                                          className="w-16 bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1 text-sm focus:outline-none text-center font-bold"
                                        />

                                        {/* Custom Unit Selector inside variant details */}
                                        {(() => {
                                          const uLower = (opt.unit || 'Kg').toLowerCase();
                                          const handleUnitChange = (newUnit: string) => {
                                            const updatedVariants = formVariants.map((item, idx) => {
                                              if (idx !== vIdx) return item;
                                              const ings = [...(item.ingredients || [])];
                                              const targetIdx = ings.findIndex(vi => vi.inventoryItemId === ing.inventoryItemId);
                                              if (targetIdx >= 0) {
                                                ings[targetIdx] = { ...ings[targetIdx], unit: newUnit };
                                              } else {
                                                ings.push({ inventoryItemId: ing.inventoryItemId, volume: '', unit: newUnit });
                                              }
                                              return { ...item, ingredients: ings };
                                            });
                                            setFormVariants(updatedVariants);
                                          };

                                          if (uLower === 'kg') {
                                            return (
                                              <select
                                                value={varIng.unit}
                                                onChange={(e) => handleUnitChange(e.target.value)}
                                                className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1 text-xs focus:outline-none cursor-pointer font-semibold uppercase"
                                              >
                                                <option value="Kg">KG</option>
                                                <option value="gm">gm</option>
                                              </select>
                                            );
                                          } else if (uLower === 'piece' || uLower === 'peice' || uLower === 'pc' || uLower === 'pcs') {
                                            return (
                                              <select
                                                value={varIng.unit}
                                                onChange={(e) => handleUnitChange(e.target.value)}
                                                className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1 text-xs focus:outline-none cursor-pointer font-semibold uppercase"
                                              >
                                                <option value="Piece">Piece</option>
                                                <option value="gm">gm</option>
                                                <option value="Kg">KG</option>
                                              </select>
                                            );
                                          } else if (uLower === 'litre' || uLower === 'litres' || uLower === 'l') {
                                            return (
                                              <select
                                                value={varIng.unit}
                                                onChange={(e) => handleUnitChange(e.target.value)}
                                                className="bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1 text-xs focus:outline-none cursor-pointer font-semibold uppercase"
                                              >
                                                <option value="Litre">Litre</option>
                                                <option value="ml">ml</option>
                                              </select>
                                            );
                                          } else {
                                            return (
                                              <span className="text-xs text-zinc-400 font-semibold uppercase px-2">
                                                {opt.unit || 'Kg'}
                                              </span>
                                            );
                                          }
                                        })()}
                                        <span className="text-sm font-bold text-yellow-400 pl-1.5 whitespace-nowrap">
                                          ₹{getIngredientCost(varIng)}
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
                    )}

                  </div>
                </div>

                {/* 6.2 Link Recipes Section (Optional - Directly after Ingredients, only when item has NO variants) */}
                {!hasVariants && (
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-900 mb-3">
                      <div className="flex items-center gap-2">
                        <ChefHat className="w-4 h-4 text-yellow-400" />
                        <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                          Linked Recipes
                        </label>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-zinc-900 text-zinc-400 border border-zinc-800">
                          Optional
                        </span>
                        {formLinkedRecipes.length > 0 && (
                          <span className="text-xs bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-2 py-0.5 rounded font-bold">
                            Total Recipe Cost: ₹{getTotalLinkedRecipesCost()}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={addLinkedRecipeRow}
                        className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1 focus:outline-none cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Recipe
                      </button>
                    </div>

                    <div className="space-y-2">
                      {formLinkedRecipes.length === 0 ? (
                        <div className="text-center py-4 bg-zinc-900/10 border border-dashed border-zinc-900 rounded-xl text-xs text-zinc-500">
                          No recipes linked. (Optional — You can link recipes to automatically record sold transactions & deduct recipe units when this item is ordered).
                        </div>
                      ) : (
                        formLinkedRecipes.map((r, idx) => {
                          return (
                            <div
                              key={idx}
                              className="flex flex-wrap md:flex-nowrap items-center gap-2.5 p-2.5 bg-zinc-900/30 border border-zinc-900 rounded-xl"
                            >
                              <select
                                value={r.recipeId}
                                onChange={(e) => updateLinkedRecipeRow(idx, 'recipeId', parseInt(e.target.value))}
                                className="flex-1 min-w-[200px] bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2.5 py-2 text-xs focus:outline-none cursor-pointer font-medium"
                              >
                                {availableRecipes.map((rec) => {
                                  const rate = rec.costPerUnit || (rec.yieldVolume ? rec.totalCost / rec.yieldVolume : rec.totalCost) || 0;
                                  const unitLabel = rec.unit || 'kg';
                                  return (
                                    <option key={rec.id} value={rec.id}>
                                      {rec.name} (Rate: ₹{rate.toFixed(2)} / {unitLabel})
                                    </option>
                                  );
                                })}
                              </select>

                              <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1.5 bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800">
                                  <input
                                    type="number"
                                    step="any"
                                    min="0.001"
                                    placeholder="1"
                                    value={r.recipeUnits !== undefined ? r.recipeUnits : 1.0}
                                    onChange={(e) => updateLinkedRecipeRow(idx, 'recipeUnits', e.target.value)}
                                    className="w-14 bg-transparent text-xs text-cyan-400 font-black focus:outline-none text-center font-mono"
                                  />
                                  {(() => {
                                    const rec = availableRecipes.find((item) => item.id === r.recipeId);
                                    const baseUnit = (rec?.unit || 'kg').toLowerCase().trim();
                                    const currentUnit = (r.unit || rec?.unit || 'kg').toLowerCase().trim();

                                    if (baseUnit === 'kg' || baseUnit === 'kilogram' || baseUnit === 'gm' || baseUnit === 'grams') {
                                      return (
                                        <select
                                          value={currentUnit === 'gm' || currentUnit === 'g' ? 'gm' : 'kg'}
                                          onChange={(e) => updateLinkedRecipeRow(idx, 'unit', e.target.value)}
                                          className="bg-zinc-950 border border-zinc-800 text-yellow-400 font-bold rounded px-1.5 py-0.5 text-[11px] focus:outline-none cursor-pointer uppercase"
                                        >
                                          <option value="kg">KG</option>
                                          <option value="gm">gm</option>
                                        </select>
                                      );
                                    } else if (baseUnit === 'litre' || baseUnit === 'liter' || baseUnit === 'l' || baseUnit === 'ml') {
                                      return (
                                        <select
                                          value={currentUnit === 'ml' ? 'ml' : 'litre'}
                                          onChange={(e) => updateLinkedRecipeRow(idx, 'unit', e.target.value)}
                                          className="bg-zinc-950 border border-zinc-800 text-yellow-400 font-bold rounded px-1.5 py-0.5 text-[11px] focus:outline-none cursor-pointer uppercase"
                                        >
                                          <option value="litre">Litre</option>
                                          <option value="ml">ml</option>
                                        </select>
                                      );
                                    } else if (baseUnit === 'piece' || baseUnit === 'pc' || baseUnit === 'pcs') {
                                      return (
                                        <span className="text-[11px] text-yellow-400 font-bold uppercase px-1">
                                          Piece
                                        </span>
                                      );
                                    } else {
                                      return (
                                        <span className="text-[11px] text-yellow-400 font-bold uppercase px-1">
                                          {rec?.unit || r.unit || 'unit'}
                                        </span>
                                      );
                                    }
                                  })()}
                                </div>

                                <span className="text-xs font-bold text-yellow-400 whitespace-nowrap min-w-[60px] text-right font-mono">
                                  ₹{r.cost || 0}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => removeLinkedRecipeRow(idx)}
                                  className="p-1.5 hover:bg-zinc-800 text-zinc-500 hover:text-red-400 rounded-lg transition focus:outline-none cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* 6.5 Link Packaging Materials section (Only if item does NOT have variants) */}
                {!hasVariants && (
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-900 mb-3">
                      <div className="flex items-center gap-2">
                        <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                          Packaging Materials
                        </label>
                        {formPackagings.length > 0 && (
                          <span className="text-xs bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-2 py-0.5 rounded font-bold">
                            Total Packaging: ₹{getPackagingCostTotal(formPackagings)}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={addPackagingRow}
                        className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1 focus:outline-none cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Packaging
                      </button>
                    </div>

                    <div className="space-y-2">
                      {formPackagings.length === 0 ? (
                        <div className="text-center py-4 bg-zinc-900/10 border border-dashed border-zinc-900 rounded-xl text-sm text-zinc-400">
                          No packaging materials linked. Packaging cost will default to ₹0.
                        </div>
                      ) : (
                        formPackagings.map((pkg, idx) => {
                          return (
                            <div
                              key={idx}
                              className="flex flex-wrap md:flex-nowrap items-center gap-2 p-2 bg-zinc-900/30 border border-zinc-900 rounded-xl"
                            >
                              <select
                                value={pkg.packagingItemId}
                                onChange={(e) => updatePackagingRow(idx, 'packagingItemId', parseInt(e.target.value))}
                                className="flex-1 min-w-[180px] bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2.5 py-2 text-sm focus:outline-none cursor-pointer"
                              >
                                {packagingOptions.map(p => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} (₹{p.pricePerPiece.toFixed(2)} / {p.unitType})
                                  </option>
                                ))}
                              </select>

                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  step="any"
                                  required
                                  min="1"
                                  placeholder="Qty"
                                  value={pkg.quantity || ''}
                                  onChange={(e) => updatePackagingRow(idx, 'quantity', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                                  className="w-16 bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-sm focus:outline-none text-center font-bold"
                                />
                                <span className="text-xs text-zinc-400 font-semibold uppercase px-1">
                                  {pkg.unitType || 'Piece'}
                                </span>
                                <span className="text-sm font-bold text-yellow-400 pl-1.5 whitespace-nowrap">
                                  ₹{pkg.cost || 0}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => removePackagingRow(idx)}
                                className="p-1.5 hover:bg-zinc-800 text-zinc-500 hover:text-red-400 rounded-lg transition focus:outline-none"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* 7. Pricing Section with Dynamic Markups */}
                <div className="p-5 bg-zinc-950/40 border border-zinc-900/85 rounded-2xl space-y-6 shadow-sm">
                  <div className="flex flex-wrap justify-between items-center pb-3 border-b border-zinc-900/60 mb-2 gap-2">
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                      Pricing & Markup Calculator
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-white">
                        Target Price: <span className="text-yellow-400">
                          {hasVariants ? (() => {
                            if (formVariants.length === 0) return '₹0';
                            const costs = formVariants.map(v => getVariantRawCost(v));
                            const targets = costs.map(c => Math.round(c * (1 + totalMarkupPercent / 100)));
                            const minTarget = Math.min(...targets);
                            const maxTarget = Math.max(...targets);
                            if (minTarget === maxTarget) return `₹${minTarget}`;
                            return `₹${minTarget} - ₹${maxTarget}`;
                          })() : `₹${calculatedTargetPrice}`}
                        </span>
                      </span>
                      {!hasVariants && (
                        <div className="text-xs font-semibold text-zinc-400 flex flex-wrap items-center gap-1 bg-zinc-900/60 border border-zinc-800/80 px-2.5 py-1 rounded-lg">
                          <span>Ing: <span className="text-zinc-200 font-bold">₹{getRawCostOfIngredients(formIngredients)}</span></span>
                          <span>+</span>
                          <span>Pkg: <span className="text-zinc-200 font-bold">₹{getPackagingCostTotal(formPackagings)}</span></span>
                          <span>+</span>
                          <span>Cond: <span className="text-yellow-400 font-bold">₹{Math.round(baseCost * (totalMarkupPercent / 100) * 100) / 100}</span> <span className="text-zinc-400 text-[11px]">({totalMarkupPercent}%)</span></span>
                          <span>=</span>
                          <span className="text-white font-bold">Total: ₹{calculatedTargetPrice}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Adjust Condition Markups */}
                  <div className="space-y-3.5">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Condition Markups</span>
                      <button
                        type="button"
                        onClick={addConditionRow}
                        className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1 focus:outline-none cursor-pointer"
                      >
                        + Add Condition
                      </button>
                    </div>

                    {formConditions.map((cond) => (
                      <div key={cond.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 bg-zinc-950/40 border border-zinc-900 p-2.5 rounded-xl transition hover:border-zinc-800/80">
                        <input
                          type="text"
                          required
                          placeholder="Condition (e.g. Rent)"
                          value={cond.name}
                          onChange={(e) => updateCondition(cond.id, 'name', e.target.value)}
                          className="flex-1 min-w-[120px] bg-zinc-900/40 border border-zinc-800/80 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400/40 focus:ring-1 focus:ring-yellow-400/10 transition"
                        />
                        <div className="flex items-center gap-2 bg-zinc-900/40 border border-zinc-800/80 rounded-lg px-3 py-2">
                          <input
                            type="number"
                            required
                            placeholder=""
                            value={cond.percentage || ''}
                            onChange={(e) => updateCondition(cond.id, 'percentage', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                            className="w-14 bg-transparent text-white focus:outline-none text-right font-bold text-sm"
                          />
                          <span className="text-sm text-zinc-400 font-bold">%</span>
                        </div>
                        <div className="px-3 py-2 bg-yellow-400/10 border border-yellow-400/20 rounded-lg text-yellow-400 font-bold text-sm whitespace-nowrap min-w-[85px] text-center" title="Calculated Markup Amount">
                          {getConditionAmountDisplay(cond.percentage)}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeConditionRow(cond.id)}
                          className="p-2 hover:bg-zinc-900 text-zinc-500 hover:text-red-400 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Calculations breakdown */}
                  <div className="mt-2 p-4 bg-zinc-950/80 border border-zinc-900 rounded-xl space-y-3.5 text-sm text-zinc-300 shadow-inner">
                    <div className="flex justify-between items-center py-0.5 border-b border-zinc-900/50 pb-2">
                      <span className="font-semibold text-zinc-400">Total Markup:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-yellow-400 text-sm">
                          {getConditionAmountDisplay(totalMarkupPercent)}
                        </span>
                        <span className="font-bold text-white text-base">({totalMarkupPercent}%)</span>
                      </div>
                    </div>
                    {includeWastage && !hasVariants && wastageSurcharge > 0 && (
                      <div className="flex justify-between items-center py-0.5 border-b border-zinc-900/50 pb-2">
                        <span className="font-semibold text-amber-400">Average Wastage Surcharge:</span>
                        <span className="font-bold text-amber-400 text-sm font-mono">+₹{wastageSurcharge}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-zinc-400">Calculated base cost + markup:</span>
                      <span className="font-bold text-yellow-400 text-base">
                        {hasVariants ? (() => {
                          if (formVariants.length === 0) return '₹0';
                          const costs = formVariants.map(v => getVariantRawCost(v));
                          const targets = costs.map(c => Math.round(c * (1 + totalMarkupPercent / 100)));
                          const minTarget = Math.min(...targets);
                          const maxTarget = Math.max(...targets);
                          if (minTarget === maxTarget) return `₹${minTarget}`;
                          return `₹${minTarget} - ₹${maxTarget}`;
                        })() : `₹${calculatedTargetPrice}`}
                      </span>
                    </div>
                  </div>

                  {/* Channel Prices display (If item HAS variants) */}
                  {hasVariants && (
                    <div className="space-y-4 pt-2 border-t border-zinc-900 mt-4 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Variants Pricing List</span>
                        <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={hasOverriddenPrice}
                            onChange={(e) => setHasOverriddenPrice(e.target.checked)}
                            className="w-3.5 h-3.5 rounded accent-yellow-400 bg-zinc-900 cursor-pointer"
                          />
                          Manual Override
                        </label>
                      </div>

                      <div className="space-y-3">
                        {formVariants.map((v, vIdx) => {
                          const vIngCost = getRawCostOfIngredients(v.ingredients || []);
                          const vPkgCost = getVariantPackagingCost(v);
                          const vRecCost = getVariantRecipesCost(v);
                          const vWstgCost = includeWastage ? getVariantWastageSurcharge(v) : 0;
                          const vTotalCost = Math.round((vIngCost + vPkgCost + vRecCost + vWstgCost) * 100) / 100;
                          const vCondAmount = Math.round(vTotalCost * (totalMarkupPercent / 100) * 100) / 100;
                          const vTargetPrice = Math.round(vTotalCost * (1 + totalMarkupPercent / 100));

                          const triggerVariantAutoPricing = () => {
                            const updatedPrices: { [platform: string]: number | '' } = {};
                            platforms.forEach(p => {
                              const platformPrice = calculatePlatformPrice(vTargetPrice, p.commission, p.profitPercentage);
                              updatedPrices[p.name] = platformPrice > 0 ? platformPrice : '';
                            });

                            const updated = formVariants.map((item, idx) =>
                              idx === vIdx ? { ...item, prices: updatedPrices } : item
                            );
                            setFormVariants(updated);
                          };

                          return (
                            <div key={v.id} className="p-3.5 bg-zinc-950 border border-zinc-900 rounded-xl space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-zinc-900/60">
                                <div className="flex items-center gap-3 flex-wrap">
                                  <span className="text-sm font-bold text-yellow-400 whitespace-nowrap">
                                    {v.name || `Variant ${vIdx + 1}`}
                                  </span>
                                  <div className="text-xs font-semibold text-zinc-400 flex flex-wrap items-center gap-1.5 bg-zinc-900/60 border border-zinc-800/80 px-2.5 py-1 rounded-lg">
                                    <span>Ing: <span className="text-zinc-200 font-bold">₹{vIngCost}</span></span>
                                    <span>+</span>
                                    <span>Pkg: <span className="text-zinc-200 font-bold">₹{vPkgCost}</span></span>
                                    {vRecCost > 0 && (
                                      <>
                                        <span>+</span>
                                        <span>Rec: <span className="text-cyan-400 font-bold">₹{vRecCost}</span></span>
                                      </>
                                    )}
                                    {includeWastage && vWstgCost > 0 && (
                                      <>
                                        <span>+</span>
                                        <span>Wstg: <span className="text-amber-400 font-bold">₹{vWstgCost}</span></span>
                                      </>
                                    )}
                                    <span>+</span>
                                    <span>Cond: <span className="text-yellow-400 font-bold">₹{vCondAmount}</span> <span className="text-zinc-400 text-[11px]">({totalMarkupPercent}%)</span></span>
                                    <span>=</span>
                                    <span className="text-white font-bold">Total: ₹{vTargetPrice}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <button
                                    type="button"
                                    onClick={triggerVariantAutoPricing}
                                    className="text-xs text-yellow-400 font-bold border border-yellow-400/20 bg-yellow-400/5 hover:bg-yellow-400/10 px-3 py-1.5 rounded-lg transition cursor-pointer flex-shrink-0 whitespace-nowrap"
                                  >
                                    Auto Calculate
                                  </button>
                                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer whitespace-nowrap bg-zinc-900/60 border border-zinc-800/80 px-2.5 py-1.5 rounded-lg hover:border-yellow-400/40 transition">
                                    <input
                                      type="checkbox"
                                      checked={includeWastage}
                                      onChange={(e) => setIncludeWastage(e.target.checked)}
                                      className="w-3.5 h-3.5 rounded accent-yellow-400 bg-zinc-900 cursor-pointer"
                                    />
                                    <span className={includeWastage ? "text-yellow-400 font-semibold" : ""}>Add Wastage Amount</span>
                                    {includeWastage && vWstgCost > 0 && (
                                      <span className="text-[11px] text-amber-300 font-mono font-bold">(+₹{vWstgCost})</span>
                                    )}
                                  </label>
                                </div>
                              </div>

                              {/* Pricing Grid columns for this variant (purely dynamic from platforms) */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                {platforms.map(p => {
                                  const platPriceRaw = v.prices[p.name];
                                  const platPriceNum = typeof platPriceRaw === 'number' ? platPriceRaw : parseFloat(platPriceRaw as any);
                                  const hasValidPrice = !isNaN(platPriceNum) && platPriceNum > 0;
                                  const comm = Number(p.commission) || 0;
                                  const profit = hasValidPrice ? calculatePlatformProfit(platPriceNum, vTargetPrice, comm) : null;
                                  const marginPct = (hasValidPrice && profit !== null && platPriceNum > 0)
                                    ? parseFloat(((profit / platPriceNum) * 100).toFixed(2))
                                    : null;

                                  return (
                                    <div key={p.id} className="flex flex-col justify-end">
                                      <div className="h-5 flex items-center justify-between mb-1.5 gap-1.5 whitespace-nowrap min-w-0">
                                        <span className="text-[11px] text-zinc-300 font-bold uppercase tracking-tight truncate" title={`${p.name} (${comm}% comm${p.profitPercentage ? `, +${p.profitPercentage}% profit` : ''})`}>
                                          {p.name} ({comm}%){p.profitPercentage ? ` (+${p.profitPercentage}%)` : ''}
                                        </span>
                                        {profit !== null ? (
                                          <span className={`text-[11px] font-bold shrink-0 whitespace-nowrap ${profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                            Profit: ₹{profit}{marginPct !== null ? ` (${marginPct}%)` : ''}
                                          </span>
                                        ) : (
                                          <span className="text-zinc-500 text-[11px] font-semibold shrink-0 whitespace-nowrap">Profit: —</span>
                                        )}
                                      </div>
                                      <input
                                        type="number"
                                        disabled={!hasOverriddenPrice}
                                        value={v.prices[p.name] !== undefined ? v.prices[p.name] : ''}
                                        placeholder=""
                                        onChange={(e) => {
                                          const raw = e.target.value;
                                          const val = raw === '' ? '' : (parseFloat(raw) || 0);
                                          const updated = formVariants.map((item, idx) => {
                                            if (idx === vIdx) {
                                              return { ...item, prices: { ...item.prices, [p.name]: val as any } };
                                            }
                                            return item;
                                          });
                                          setFormVariants(updated);
                                        }}
                                        className="w-full bg-zinc-900 border border-zinc-800 disabled:opacity-50 text-white rounded-lg px-3 py-2 text-sm focus:outline-none text-center font-bold font-mono shadow-inner"
                                      />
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

                  {/* Channel Prices display (purely dynamic from platforms) */}
                  {!hasVariants && (
                    <div className="space-y-3 pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-zinc-900/60">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider whitespace-nowrap">
                            Channel Prices (Adjustable)
                          </span>
                          <div className="text-xs font-semibold text-zinc-400 flex flex-wrap items-center gap-1.5 bg-zinc-900/60 border border-zinc-800/80 px-2.5 py-1 rounded-lg">
                            <span>Ing: <span className="text-zinc-200 font-bold">₹{getRawCostOfIngredients(formIngredients)}</span></span>
                            <span>+</span>
                            <span>Pkg: <span className="text-zinc-200 font-bold">₹{getPackagingCostTotal(formPackagings)}</span></span>
                            {getTotalLinkedRecipesCost() > 0 && (
                              <>
                                <span>+</span>
                                <span>Rec: <span className="text-cyan-400 font-bold">₹{getTotalLinkedRecipesCost()}</span></span>
                              </>
                            )}
                            {includeWastage && wastageSurcharge > 0 && (
                              <>
                                <span>+</span>
                                <span>Wstg: <span className="text-amber-400 font-bold">₹{wastageSurcharge}</span></span>
                              </>
                            )}
                            <span>+</span>
                            <span>Cond: <span className="text-yellow-400 font-bold">₹{Math.round(baseCost * (totalMarkupPercent / 100) * 100) / 100}</span> <span className="text-zinc-400 text-[11px]">({totalMarkupPercent}%)</span></span>
                            <span>=</span>
                            <span className="text-white font-bold">Total: ₹{calculatedTargetPrice}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const dynamicPrices: { [name: string]: number | '' } = {};
                              platforms.forEach(p => {
                                const platformPrice = calculatePlatformPrice(calculatedTargetPrice, p.commission, p.profitPercentage);
                                dynamicPrices[p.name] = platformPrice > 0 ? platformPrice : '';
                              });
                              setCustomPlatformPrices(dynamicPrices);
                              triggerToast('Auto-calculated channel prices from target cost');
                            }}
                            className="text-xs text-yellow-400 font-bold border border-yellow-400/20 bg-yellow-400/5 hover:bg-yellow-400/10 px-3 py-1.5 rounded-lg transition cursor-pointer flex-shrink-0 whitespace-nowrap"
                          >
                            Auto Calculate
                          </button>

                          <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer whitespace-nowrap bg-zinc-900/60 border border-zinc-800/80 px-2.5 py-1.5 rounded-lg hover:border-yellow-400/40 transition">
                            <input
                              type="checkbox"
                              checked={includeWastage}
                              onChange={(e) => setIncludeWastage(e.target.checked)}
                              className="w-3.5 h-3.5 rounded accent-yellow-400 bg-zinc-900 cursor-pointer"
                            />
                            <span className={includeWastage ? "text-yellow-400 font-semibold" : ""}>Add Wastage Amount</span>
                            {includeWastage && wastageSurcharge > 0 && (
                              <span className="text-[11px] text-amber-300 font-mono font-bold">(+₹{wastageSurcharge})</span>
                            )}
                          </label>

                          <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={hasOverriddenPrice}
                              onChange={(e) => setHasOverriddenPrice(e.target.checked)}
                              className="w-3.5 h-3.5 rounded accent-yellow-400 bg-zinc-900 cursor-pointer"
                            />
                            Manual Override
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {platforms.map(p => {
                          const comm = Number(p.commission) || 0;
                          const autoPrice = calculatePlatformPrice(calculatedTargetPrice, comm, p.profitPercentage);
                          const val = customPlatformPrices[p.name] !== undefined 
                            ? customPlatformPrices[p.name] 
                            : (autoPrice > 0 ? autoPrice : '');

                          const platPriceNum = typeof val === 'number' ? val : parseFloat(val as any);
                          const hasValidPrice = !isNaN(platPriceNum) && platPriceNum > 0;
                          const profit = hasValidPrice ? calculatePlatformProfit(platPriceNum, calculatedTargetPrice, comm) : null;
                          const marginPct = (hasValidPrice && profit !== null && platPriceNum > 0)
                            ? parseFloat(((profit / platPriceNum) * 100).toFixed(2))
                            : null;

                          return (
                            <div key={p.id} className="flex flex-col justify-end">
                              <div className="h-5 flex items-center justify-between mb-1.5 gap-1.5 whitespace-nowrap min-w-0">
                                <span className="text-[11px] text-zinc-300 font-bold uppercase tracking-tight truncate" title={`${p.name} (${comm}% comm${p.profitPercentage ? `, +${p.profitPercentage}% profit` : ''})`}>
                                  {p.name} ({comm}%){p.profitPercentage ? ` (+${p.profitPercentage}%)` : ''}
                                </span>
                                {profit !== null ? (
                                  <span className={`text-[11px] font-bold shrink-0 whitespace-nowrap ${profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                    Profit: ₹{profit}{marginPct !== null ? ` (${marginPct}%)` : ''}
                                  </span>
                                ) : (
                                  <span className="text-zinc-500 text-[11px] font-semibold shrink-0 whitespace-nowrap">Profit: —</span>
                                )}
                              </div>
                              <input
                                type="number"
                                value={customPlatformPrices[p.name] !== undefined ? customPlatformPrices[p.name] : ''}
                                placeholder=""
                                disabled={!hasOverriddenPrice}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setCustomPlatformPrices(prev => ({
                                    ...prev,
                                    [p.name]: raw === '' ? '' : (parseFloat(raw) || 0)
                                  }));
                                }}
                                className="w-full bg-zinc-900 disabled:bg-zinc-950/80 border border-zinc-800 disabled:border-zinc-900 text-white rounded-lg px-3 py-2 text-sm focus:outline-none text-center font-bold font-mono shadow-inner"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                </div>

                {/* 8. Competitor Price Benchmark & Profit Analysis Section */}
                <div className="p-5 bg-zinc-950/40 border border-zinc-900/85 rounded-2xl space-y-6 shadow-sm">
                  <div className="flex justify-between items-center pb-3 border-b border-zinc-900/60 mb-2">
                    <div>
                      <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                        Competitor Price Benchmark & Profit Analysis
                      </label>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Enter 3 competitor restaurant prices for each food delivery app to calculate the market average price, estimated platform cut, and your projected profit percentage.
                      </p>
                    </div>
                  </div>

                  {platforms.length === 0 ? (
                    <div className="text-sm text-zinc-500 text-center py-4">
                      No delivery platforms configured. Please configure delivery platforms in Settings.
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {platforms.map(p => {
                        const platformCompetitors = competitorInputs[p.name] || [
                          { restaurantName: '', price: '' },
                          { restaurantName: '', price: '' },
                          { restaurantName: '', price: '' }
                        ];

                        // Calculate valid competitor prices
                        const validPrices = platformCompetitors
                          .map(c => typeof c.price === 'number' ? c.price : parseFloat(c.price as string))
                          .filter(val => !isNaN(val) && val > 0);

                        const count = validPrices.length;
                        const avgCompetitorPrice = count > 0 ? Math.round((validPrices.reduce((a, b) => a + b, 0) / count) * 100) / 100 : 0;
                        const commPercent = Number(p.commission) || 0;
                        
                        // Platform deduction
                        const platformCut = Math.round((avgCompetitorPrice * (commPercent / 100)) * 100) / 100;
                        // Net realization
                        const netPayout = Math.round((avgCompetitorPrice - platformCut) * 100) / 100;
                        // Calculated Base cost + markup
                        const cost = calculatedTargetPrice > 0 ? calculatedTargetPrice : 1;
                        // Projected profit
                        const profitAmt = count > 0 ? Math.round((netPayout - cost) * 100) / 100 : 0;
                        // Profit margin percentage
                        const profitMarginPct = count > 0 ? Math.round(((netPayout - cost) / cost) * 1000) / 10 : 0;

                        return (
                          <div key={p.id} className="p-4 bg-zinc-950 border border-zinc-900 rounded-xl space-y-4">
                            {/* Platform Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-900/60">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-yellow-400">{p.name}</span>
                                <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 font-semibold rounded-md">
                                  Commission: {p.commission}%
                                </span>
                              </div>
                              {!hasVariants && avgCompetitorPrice > 0 && (
                                <button
                                  type="button"
                                  onClick={() => applyAveragePriceToChannel(p.name, avgCompetitorPrice)}
                                  className="text-xs font-bold text-black bg-yellow-400 hover:bg-yellow-300 px-3 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer"
                                >
                                  Apply Avg Price (₹{Math.round(avgCompetitorPrice)})
                                </button>
                              )}
                            </div>

                            {/* 3 Competitor Restaurant Inputs */}
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider px-1">
                                <span className="col-span-1">#</span>
                                <span className="col-span-7">Competitor Restaurant Name</span>
                                <span className="col-span-4 text-right">Menu Price (₹)</span>
                              </div>

                              {[0, 1, 2].map((idx) => {
                                const row = platformCompetitors[idx] || { restaurantName: '', price: '' };
                                return (
                                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                                    <span className="col-span-1 text-xs font-bold text-zinc-400 text-center">
                                      {idx + 1}
                                    </span>
                                    <div className="col-span-7">
                                      <input
                                        type="text"
                                        placeholder={`e.g. Restaurant ${idx + 1}`}
                                        value={row.restaurantName}
                                        onChange={(e) => updateCompetitorInput(p.name, idx, 'restaurantName', e.target.value)}
                                        className="w-full bg-zinc-900/60 border border-zinc-800 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400/40 transition"
                                      />
                                    </div>
                                    <div className="col-span-4">
                                      <input
                                        type="number"
                                        step="any"
                                        placeholder="₹ 0"
                                        value={row.price}
                                        onChange={(e) => updateCompetitorInput(p.name, idx, 'price', e.target.value === '' ? '' : parseFloat(e.target.value))}
                                        className="w-full bg-zinc-900/60 border border-zinc-800 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400/40 text-right font-bold transition"
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Analytics Summary Box */}
                            <div className="p-3 bg-zinc-900/50 border border-zinc-800/80 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                              <div>
                                <span className="block text-[10px] text-zinc-400 font-bold uppercase mb-0.5">Average Market Price</span>
                                <span className="text-sm font-bold text-white">
                                  {count > 0 ? `₹${avgCompetitorPrice}` : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-zinc-400 font-bold uppercase mb-0.5">Platform Cut ({p.commission}%)</span>
                                <span className="text-sm font-bold text-red-400">
                                  {count > 0 ? `-₹${platformCut}` : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-zinc-400 font-bold uppercase mb-0.5">Net Payout</span>
                                <span className="text-sm font-bold text-zinc-200">
                                  {count > 0 ? `₹${netPayout}` : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-zinc-400 font-bold uppercase mb-0.5">Projected Profit</span>
                                <span className={`text-sm font-extrabold ${profitAmt >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                  {count > 0 ? `₹${profitAmt} (${profitMarginPct}%)` : '—'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Form submit button */}
                <button
                  type="submit"
                  className="w-full py-3 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition cursor-pointer"
                >
                  {editingItemId ? 'Update Food Item' : 'Create Food Item'}
                </button>
              </form>
            </div>
          )}

        </div>

      </div>

      {/* Add Category Modal */}
      {isAddCategoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900 mb-5">
              <h3 className="text-base font-bold text-white">Create Category</h3>
              <button onClick={() => setIsAddCategoryOpen(false)} className="text-zinc-400 hover:text-white transition">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Desserts"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400/50"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition cursor-pointer"
              >
                Create Category
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Category Modal */}
      {isEditCategoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900 mb-5">
              <h3 className="text-base font-bold text-white">Rename Category</h3>
              <button onClick={() => setIsEditCategoryOpen(false)} className="text-zinc-400 hover:text-white transition">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  New Category Name
                </label>
                <input
                  type="text"
                  required
                  value={editCategoryName}
                  onChange={(e) => setEditCategoryName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-yellow-400/50"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition cursor-pointer"
              >
                Save Rename
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= 10. PRICE UPDATE PREVIEW MODAL ================= */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-5xl bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-900 bg-zinc-900/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <TrendingUp className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white tracking-wide flex items-center gap-2">
                    <span>Price Update Preview</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-yellow-400/10 text-yellow-400 border border-yellow-400/30 text-xs font-mono font-bold">
                      {affectedFoodItems.length} {affectedFoodItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Review and fine-tune recalculated food prices before applying them to your active menu.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                disabled={isApplyingBatchPrices}
                className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter & Selection Bar */}
            <div className="px-6 py-3.5 bg-zinc-900/20 border-b border-zinc-900 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <label className="flex items-center gap-2 cursor-pointer select-none font-bold text-zinc-200">
                  <input
                    type="checkbox"
                    checked={selectedItemIds.length === affectedFoodItems.length && affectedFoodItems.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedItemIds(affectedFoodItems.map(a => a.item.id));
                      } else {
                        setSelectedItemIds([]);
                      }
                    }}
                    className="w-4 h-4 rounded border-zinc-700 accent-yellow-400 bg-zinc-900 cursor-pointer"
                  />
                  <span>Select All ({selectedItemIds.length}/{affectedFoodItems.length})</span>
                </label>
                <span className="text-zinc-600">|</span>
                <span className="text-zinc-400">
                  You can edit the new price input fields below to adjust any prices before saving.
                </span>
              </div>

              {/* Search box within preview */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search affected items..."
                  value={previewSearchTerm}
                  onChange={(e) => setPreviewSearchTerm(e.target.value)}
                  className="w-full bg-zinc-900/70 border border-zinc-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-400/50"
                />
              </div>
            </div>

            {/* Scrollable Food Items List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {filteredPreviewItems.length === 0 ? (
                <div className="py-16 text-center text-zinc-500 text-sm">
                  No affected items match your search.
                </div>
              ) : (
                filteredPreviewItems.map((affected) => {
                  const isChecked = selectedItemIds.includes(affected.item.id);
                  const isVar = Boolean(affected.item.variants && affected.item.variants.length > 0);

                  return (
                    <div
                      key={affected.item.id}
                      className={`p-5 rounded-2xl border transition-all ${
                        isChecked
                          ? 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700'
                          : 'bg-zinc-950/40 border-zinc-900/80 opacity-60'
                      }`}
                    >
                      {/* Top Item Info */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedItemIds(prev => [...prev, affected.item.id]);
                              } else {
                                setSelectedItemIds(prev => prev.filter(id => id !== affected.item.id));
                              }
                            }}
                            className="w-4 h-4 rounded border-zinc-700 accent-yellow-400 bg-zinc-900 cursor-pointer flex-shrink-0"
                          />
                          <img
                            src={affected.item.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500'}
                            alt={affected.item.name}
                            className="w-12 h-12 rounded-xl object-cover bg-zinc-900 border border-zinc-800 flex-shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                            }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              {normalizeFoodType(affected.item.isVeg) === 'veg' && (
                                <div className="w-3.5 h-3.5 border border-emerald-600 flex items-center justify-center p-0.5 rounded-sm flex-shrink-0">
                                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                </div>
                              )}
                              {normalizeFoodType(affected.item.isVeg) === 'non-veg' && (
                                <div className="w-3.5 h-3.5 border border-rose-600 flex items-center justify-center p-0.5 rounded-sm flex-shrink-0">
                                  <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                </div>
                              )}
                              {normalizeFoodType(affected.item.isVeg) === 'egg' && (
                                <div className="w-3.5 h-3.5 border border-amber-500 flex items-center justify-center p-0.5 rounded-sm flex-shrink-0">
                                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                </div>
                              )}
                              <h4 className="text-base font-bold text-white truncate">
                                {affected.item.name}
                              </h4>
                            </div>

                            {/* Increased items tags */}
                            <div className="flex items-center gap-1.5 flex-wrap mt-1">
                              {affected.increasedIngredients.map(ing => (
                                <span key={ing.id} className="text-[11px] font-medium text-rose-300 bg-rose-950/60 border border-rose-900/50 px-2 py-0.5 rounded-lg">
                                  {ing.name}: ₹{ing.oldRate.toFixed(2)} → ₹{ing.newRate.toFixed(2)}/{ing.unit}
                                </span>
                              ))}
                              {affected.increasedPackagings.map(pkg => (
                                <span key={pkg.id} className="text-[11px] font-medium text-rose-300 bg-rose-950/60 border border-rose-900/50 px-2 py-0.5 rounded-lg">
                                  {pkg.name}: ₹{pkg.oldRate.toFixed(2)} → ₹{pkg.newRate.toFixed(2)}/{pkg.unit}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Cost comparison pill */}
                        <div className="flex items-center gap-3 bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl text-xs font-mono">
                          <div>
                            <span className="text-zinc-500 block text-[10px] uppercase font-sans">Old Cost</span>
                            <span className="font-bold text-zinc-300">₹{affected.oldCost.toFixed(2)}</span>
                          </div>
                          <span className="text-zinc-600 font-sans">→</span>
                          <div>
                            <span className="text-zinc-500 block text-[10px] uppercase font-sans">New Cost</span>
                            <span className="font-bold text-white">₹{affected.newCost.toFixed(2)}</span>
                          </div>
                          <div className="pl-2 border-l border-zinc-800">
                            <span className="text-rose-400 font-bold block">
                              +₹{affected.costDiff.toFixed(2)}
                            </span>
                            <span className="text-[10px] text-rose-400/80">
                              (+{affected.percentCostIncrease.toFixed(1)}%)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Channel Prices Grid */}
                      {!isVar ? (
                        <div className="pt-4">
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {affected.channelPrices.map((cp) => {
                              const proposedVal = customProposedPrices[affected.item.id]?.[cp.channelName] !== undefined
                                ? customProposedPrices[affected.item.id][cp.channelName]
                                : cp.newCalculatedPrice;
                              const currentProfit = calculatePlatformProfit(proposedVal, affected.newTargetPrice, cp.commissionPercentage);

                              return (
                                <div
                                  key={cp.channelName}
                                  className="bg-zinc-950/80 border border-zinc-800/80 rounded-xl p-3 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-zinc-300">{cp.channelName}</span>
                                    <span className="text-[10px] text-zinc-500 font-mono">
                                      Old: ₹{cp.oldPrice}
                                      {cp.priceIncrease !== undefined && cp.priceIncrease > 0 && (
                                        <span className="ml-1 text-rose-400 font-bold">(+{cp.priceIncrease})</span>
                                      )}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs text-yellow-400 font-bold">₹</span>
                                    <input
                                      type="number"
                                      value={proposedVal}
                                      onChange={(e) => handleProposedPriceChange(affected.item.id, cp.channelName, e.target.value)}
                                      className="w-full bg-zinc-900 border border-zinc-700 hover:border-yellow-400/60 focus:border-yellow-400 text-white font-mono font-bold rounded-lg px-2.5 py-1 text-sm focus:outline-none"
                                    />
                                  </div>

                                  <div className="flex items-center justify-between text-[11px] pt-0.5">
                                    <span className="text-zinc-500">Net Profit:</span>
                                    <span className={`font-mono font-bold ${currentProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                      ₹{currentProfit.toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        /* Variants Grid */
                        <div className="pt-4 space-y-3">
                          {(affected.variants || []).map((v) => {
                            const varKey = `${affected.item.id}_${v.variantName}`;
                            return (
                              <div key={v.variantName} className="p-3 bg-zinc-950/80 border border-zinc-900 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-white">{v.variantName}</span>
                                  <span className="text-xs font-mono text-zinc-400">
                                    Cost: ₹{v.oldCost.toFixed(2)} → <span className="text-white font-bold">₹{v.newCost.toFixed(2)}</span>
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                                  {v.channelPrices.map((cp) => {
                                    const proposedVal = customVariantPrices[varKey]?.[cp.channelName] !== undefined
                                      ? customVariantPrices[varKey][cp.channelName]
                                      : cp.newCalculatedPrice;
                                    const currentProfit = calculatePlatformProfit(proposedVal, v.newCost, cp.commissionPercentage);

                                    return (
                                      <div key={cp.channelName} className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-2 space-y-1">
                                        <div className="flex items-center justify-between text-[11px]">
                                          <span className="font-semibold text-zinc-300">{cp.channelName}</span>
                                          <span className="text-[10px] text-zinc-500 font-mono">
                                            Old: ₹{cp.oldPrice}
                                            {cp.priceIncrease !== undefined && cp.priceIncrease > 0 && (
                                              <span className="ml-1 text-rose-400 font-bold">(+{cp.priceIncrease})</span>
                                            )}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                          <span className="text-xs text-yellow-400 font-bold">₹</span>
                                          <input
                                            type="number"
                                            value={proposedVal}
                                            onChange={(e) => handleVariantProposedPriceChange(varKey, cp.channelName, e.target.value)}
                                            className="w-full bg-zinc-950 border border-zinc-700 hover:border-yellow-400/60 focus:border-yellow-400 text-white font-mono font-bold rounded px-2 py-0.5 text-xs focus:outline-none"
                                          />
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] pt-0.5">
                                          <span className="text-zinc-500">Net Profit:</span>
                                          <span className={`font-mono font-bold ${currentProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                            ₹{currentProfit.toFixed(2)}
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
                      )}

                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-zinc-900/60 border-t border-zinc-900 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-zinc-400">
                <span>Selected: </span>
                <span className="text-white font-bold font-mono">{selectedItemIds.length}</span>
                <span> of {affectedFoodItems.length} food items ready to update</span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
                <button
                  type="button"
                  disabled={isApplyingBatchPrices}
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900 text-sm font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isApplyingBatchPrices}
                  onClick={handleLeavePrices}
                  className="px-5 py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-yellow-400 hover:text-yellow-300 text-sm font-bold transition cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-sm"
                  title="Leave current menu prices as is. You will not be notified again unless costs increase further."
                >
                  <span>Leave & Keep Current Prices</span>
                </button>
                <button
                  type="button"
                  disabled={isApplyingBatchPrices || selectedItemIds.length === 0}
                  onClick={handleApplyBatchPrices}
                  className="flex-1 sm:flex-initial px-6 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold text-sm rounded-xl transition flex items-center justify-center gap-2 shadow-xl hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isApplyingBatchPrices ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating Prices ({applyProgress.current}/{applyProgress.total})...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>Apply Updated Prices ({selectedItemIds.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ================= DOWNLOAD & PLATFORM SELECTION MODAL ================= */}
      {isDownloadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-scale-up">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 shadow-inner">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-wide">
                    Download / Print Menu Prices
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Select a platform to generate and print or export platform-specific price list
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDownloadModalOpen(false)}
                className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800/80 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Platform Selector */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  1. Select Platform Prices:
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {availableDownloadPlatforms.map((plat) => {
                    const isSelected = selectedDownloadPlatform.toLowerCase() === plat.toLowerCase();
                    return (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => setSelectedDownloadPlatform(plat)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20 scale-[1.02]'
                            : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        <span>{plat === 'Offline' ? 'Offline / In-Store' : plat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category Scope Selector */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  2. Category Scope:
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setDownloadCategoryScope('all')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      downloadCategoryScope === 'all'
                        ? 'bg-zinc-800 text-white border border-yellow-400/50'
                        : 'bg-zinc-900/60 border border-zinc-800/80 text-zinc-400 hover:text-white'
                    }`}
                  >
                    All Categories ({menuItems.length} items)
                  </button>
                  {selectedCategory && (
                    <button
                      type="button"
                      onClick={() => setDownloadCategoryScope(selectedCategoryId)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        downloadCategoryScope === selectedCategoryId
                          ? 'bg-zinc-800 text-white border border-yellow-400/50'
                          : 'bg-zinc-900/60 border border-zinc-800/80 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {selectedCategory.name} ({activeItems.length} items)
                    </button>
                  )}
                </div>
              </div>

              {/* Live Preview Table (Category-Wise) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                    Category-Wise Preview ({printableRows.length} items across {printableCategoryGroups.length} categories):
                  </label>
                  <span className="text-[11px] text-zinc-500">
                    Platform: <strong className="text-yellow-400">{selectedDownloadPlatform}</strong>
                  </span>
                </div>

                <div className="border border-zinc-800 rounded-2xl overflow-hidden bg-zinc-900/30 max-h-[350px] overflow-y-auto space-y-4 p-3">
                  {printableCategoryGroups.length === 0 ? (
                    <div className="py-8 text-center text-zinc-500 italic">
                      No menu items found in this scope.
                    </div>
                  ) : (
                    printableCategoryGroups.map((group) => (
                      <div key={group.categoryId} className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/60">
                        {/* Category Heading Banner */}
                        <div className="bg-zinc-900 px-4 py-2 flex items-center justify-between border-b border-zinc-800">
                          <span className="text-xs font-bold text-yellow-400 uppercase tracking-wider">
                            {group.categoryName}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-400 font-semibold">
                            {group.rows.length} {group.rows.length === 1 ? 'item' : 'items'}
                          </span>
                        </div>

                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800">
                            <tr>
                              <th className="py-2.5 px-3 text-center w-14 font-bold">Sl.No</th>
                              <th className="py-2.5 px-3 text-center w-16 font-bold">Image</th>
                              <th className="py-2.5 px-4 font-bold">Food Item Name</th>
                              <th className="py-2.5 px-4 font-bold">Variant Name (if exist)</th>
                              <th className="py-2.5 px-4 text-right font-bold w-28">Price</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-900">
                            {group.rows.map((row) => (
                              <tr key={row.id} className="hover:bg-zinc-900/40 transition-colors">
                                <td className="py-2 px-3 text-center font-mono text-zinc-400">{row.slNo}</td>
                                <td className="py-2 px-3 text-center">
                                  {row.imageUrl ? (
                                    <img
                                      src={row.imageUrl}
                                      alt={row.itemName}
                                      className="w-8 h-8 rounded-lg object-cover mx-auto bg-zinc-800 border border-zinc-800"
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=100';
                                      }}
                                    />
                                  ) : (
                                    <span className="text-zinc-600 text-xs">-</span>
                                  )}
                                </td>
                                <td className="py-2 px-4 font-medium text-white">
                                  <div className="flex items-center gap-2">
                                    {row.isVeg === 'veg' && (
                                      <div className="w-3.5 h-3.5 border border-emerald-600 flex items-center justify-center bg-emerald-950/20 p-0.5 rounded-sm flex-shrink-0">
                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                      </div>
                                    )}
                                    {row.isVeg === 'non-veg' && (
                                      <div className="w-3.5 h-3.5 border border-rose-600 flex items-center justify-center bg-rose-950/20 p-0.5 rounded-sm flex-shrink-0">
                                        <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                      </div>
                                    )}
                                    {row.isVeg === 'egg' && (
                                      <div className="w-3.5 h-3.5 border border-amber-500 flex items-center justify-center bg-amber-950/20 p-0.5 rounded-sm flex-shrink-0">
                                        <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                      </div>
                                    )}
                                    <span className="truncate">{row.itemName}</span>
                                  </div>
                                </td>
                                <td className="py-2 px-4 text-zinc-300">
                                  {row.variantName !== '-' ? (
                                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-yellow-400/90 text-[11px] font-medium border border-zinc-700">
                                      {row.variantName}
                                    </span>
                                  ) : (
                                    <span className="text-zinc-600">-</span>
                                  )}
                                </td>
                                <td className="py-2 px-4 text-right font-mono font-bold text-sm text-yellow-400">
                                  ₹{row.price}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-zinc-900/60 border-t border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-zinc-400">
                <span>Platform: </span>
                <span className="text-yellow-400 font-bold">{selectedDownloadPlatform}</span>
                <span> • Total </span>
                <span className="text-white font-bold font-mono">{printableRows.length}</span>
                <span> items across </span>
                <span className="text-white font-bold font-mono">{printableCategoryGroups.length}</span>
                <span> categories</span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsDownloadModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900 text-xs font-semibold transition cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCSV}
                  disabled={printableRows.length === 0}
                  className="px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                  title="Download CSV spreadsheet"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Download CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintMenu}
                  disabled={printableRows.length === 0}
                  className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold text-xs rounded-xl transition flex items-center gap-2 shadow-xl hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50"
                  title="Open Print Dialog to Print or Save as PDF"
                >
                  <Printer className="w-4 h-4 stroke-[2.5]" />
                  <span>Print / Save PDF</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ================= HIDDEN PRINT TEMPLATE CONTAINER (Read by handlePrintMenu iframe) ================= */}
      <div id="menu-price-print" style={{ display: 'none' }}>
        {/* Strictly ONLY heading MENU above the table as requested */}
        <h1
          style={{
            fontSize: '24px',
            fontWeight: '900',
            textTransform: 'uppercase',
            letterSpacing: '3px',
            textAlign: 'center',
            margin: '0 0 16px 0',
            padding: '0',
            color: '#000000'
          }}
        >
          MENU
        </h1>

        {/* Category-Wise Tables starting immediately from top below MENU */}
        {printableCategoryGroups.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px', color: '#6b7280', fontStyle: 'italic', fontSize: '12px' }}>
            No items found to print.
          </div>
        ) : (
          printableCategoryGroups.map((group) => (
            <div key={group.categoryId} className="menu-print-cat-section" style={{ marginBottom: '16px' }}>
              {/* Category Header Banner */}
              <div
                className="menu-print-cat-header"
                style={{
                  backgroundColor: '#f3f4f6',
                  border: '1.5px solid #000000',
                  borderBottom: 'none',
                  padding: '6px 10px',
                  fontSize: '12px',
                  fontWeight: '900',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  color: '#000000',
                  pageBreakAfter: 'avoid',
                  breakAfter: 'avoid'
                }}
              >
                {group.categoryName}
              </div>

              {/* Table */}
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '11px',
                  border: '1.5px solid #000000'
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: '#ffffff', borderBottom: '1.5px solid #000000' }}>
                    <th style={{ padding: '6px 8px', textAlign: 'center', width: '45px', borderRight: '1px solid #d1d5db', fontWeight: '800' }}>Sl.No</th>
                    <th style={{ padding: '6px 8px', textAlign: 'center', width: '55px', borderRight: '1px solid #d1d5db', fontWeight: '800' }}>Image</th>
                    <th style={{ padding: '6px 10px', textAlign: 'left', borderRight: '1px solid #d1d5db', fontWeight: '800' }}>Food Item Name</th>
                    <th style={{ padding: '6px 10px', textAlign: 'left', borderRight: '1px solid #d1d5db', width: '150px', fontWeight: '800' }}>Variant Name (if exist)</th>
                    <th style={{ padding: '6px 10px', textAlign: 'right', width: '85px', fontWeight: '800' }}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid #e5e7eb', pageBreakInside: 'avoid', breakInside: 'avoid' }}>
                      <td style={{ padding: '6px 8px', textAlign: 'center', borderRight: '1px solid #e5e7eb', fontWeight: '600' }}>
                        {row.slNo}
                      </td>
                      <td style={{ padding: '4px 6px', textAlign: 'center', borderRight: '1px solid #e5e7eb' }}>
                        {row.imageUrl ? (
                          <img
                            src={row.imageUrl}
                            alt=""
                            style={{
                              width: '36px',
                              height: '36px',
                              objectFit: 'cover',
                              borderRadius: '4px',
                              margin: '0 auto',
                              display: 'block',
                              printColorAdjust: 'exact',
                              WebkitPrintColorAdjust: 'exact'
                            }}
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <span style={{ color: '#9ca3af', fontSize: '10px' }}>-</span>
                        )}
                      </td>
                      <td style={{ padding: '6px 10px', borderRight: '1px solid #e5e7eb', fontWeight: '600' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {row.isVeg === 'veg' && (
                            <span style={{ display: 'inline-block', width: '10px', height: '10px', border: '1px solid #059669', borderRadius: '2px', position: 'relative', flexShrink: 0 }}>
                              <span style={{ position: 'absolute', top: '2px', left: '2px', width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#059669', display: 'block' }}></span>
                            </span>
                          )}
                          {row.isVeg === 'non-veg' && (
                            <span style={{ display: 'inline-block', width: '10px', height: '10px', border: '1px solid #dc2626', borderRadius: '2px', position: 'relative', flexShrink: 0 }}>
                              <span style={{ position: 'absolute', top: '2px', left: '2px', width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#dc2626', display: 'block' }}></span>
                            </span>
                          )}
                          {row.isVeg === 'egg' && (
                            <span style={{ display: 'inline-block', width: '10px', height: '10px', border: '1px solid #d97706', borderRadius: '2px', position: 'relative', flexShrink: 0 }}>
                              <span style={{ position: 'absolute', top: '2px', left: '2px', width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#d97706', display: 'block' }}></span>
                            </span>
                          )}
                          <span>{row.itemName}</span>
                        </div>
                      </td>
                      <td style={{ padding: '6px 10px', borderRight: '1px solid #e5e7eb', color: row.variantName !== '-' ? '#000000' : '#9ca3af' }}>
                        {row.variantName}
                      </td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: '700', fontSize: '12px' }}>
                        ₹{row.price}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
      </div>

    </div>
  );
};

export default MenuComponent;
