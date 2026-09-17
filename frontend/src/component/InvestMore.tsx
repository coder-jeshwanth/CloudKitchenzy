import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Boxes,
  Calendar,
  Utensils,
  Search,
  Copy,
  Check,
  RefreshCw,
  IndianRupee,
  X,
  MessageSquare,
  Trophy,
  Target,
  Plus,
  Minus,
  Trash2,
  BarChart3,
  Layers
} from 'lucide-react';
import {
  fetchOrdersAll,
  fetchAllFoodItems,
  fetchDeliveryApps,
  fetchAllIncomingInventory,
  fetchAllPackagingPurchases
} from '../apiConfig';

interface InvestMoreProps {
  triggerToast?: (message: string) => void;
}

interface OrderItemDto {
  id?: number;
  foodItemId: number;
  foodItemName: string;
  variantId?: number;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  profitAmount?: number;
}

interface Order {
  id: number;
  orderNumber: string;
  orderMode: string;
  status: string;
  subtotal: number;
  tax: number;
  discount: number;
  totalAmount: number;
  totalProfit?: number;
  createdAt: string;
  items?: OrderItemDto[];
}

interface FoodItem {
  id: number;
  name: string;
  description?: string;
  foodType: 'veg' | 'non-veg' | 'egg';
  imageUrl?: string;
  categoryIds?: number[];
  categoryNames?: string[];
  isVariant?: boolean;
  price?: number | string;
  variants?: any[];
  linkedIngredients?: any[];
  linkedPackagings?: any[];
}

interface DeliveryApp {
  id: number;
  name: string;
  commission: number;
}

interface IncomingInventoryItem {
  id: number | string;
  amount: number;
  timestamp: string;
  dateStr: string;
  itemName: string;
  categoryName: string;
  unitSize?: number | string;
  unitType?: string;
}

interface PackagingPurchaseItem {
  id: number | string;
  totalPrice: number;
  pricePerPiece: number;
  timestamp: string;
  dateStr: string;
  packagingItemName: string;
  unitSize?: number | string;
  unitType?: string;
}

// Food Item aggregation result
interface FoodItemDemand {
  id: number;
  name: string;
  foodType: string;
  imageUrl?: string;
  unitsSold: number;
  projectedRequiredUnits: number;
  totalRevenue: number;
  totalProfit: number;
  profitMargin: number;
  dailyVelocity: number;
  estimatedInvestment: number;
  ingredientsCount: number;
  packagingsCount: number;
  rawIngredients: any[];
  rawPackagings: any[];
}

// Ingredient restock recommendation
interface IngredientProcurement {
  name: string;
  category: string;
  unitType: string;
  consumedVolume: number;
  standardizedConsumedDisplay: string;
  dailyRunRate: number;
  recommendedVolume: number;
  standardizedRecommendedDisplay: string;
  unitRate: number;
  unitRateDisplay: string;
  estimatedCost: number;
  urgency: 'URGENT' | 'RESTOCK SOON' | 'MONITOR';
  usedInDishes: string[];
}

// Packaging restock recommendation
interface PackagingProcurement {
  name: string;
  unitType: string;
  consumedQty: number;
  dailyRunRate: number;
  recommendedQty: number;
  unitCost: number;
  estimatedCost: number;
  urgency: 'URGENT' | 'RESTOCK SOON' | 'MONITOR';
  usedInDishes: string[];
}

// Basket item for Goal Planner
interface GoalBasketItem {
  foodItemId: number;
  name: string;
  foodType: string;
  unitPrice: number;
  unitProfit: number;
  quantity: number;
  rawIngredients: any[];
  rawPackagings: any[];
}

function formatMaterialVolume(vol: number, rawUnit: string): string {
  const u = (rawUnit || '').toLowerCase().trim();
  if (u === 'gm' || u === 'gram' || u === 'grams') {
    if (vol >= 1000) {
      const kgVal = vol / 1000;
      return `${kgVal % 1 === 0 ? kgVal.toFixed(0) : kgVal.toFixed(2)} kg`;
    }
    return `${Math.round(vol * 10) / 10} gm`;
  }
  if (u === 'ml' || u === 'millilitre' || u === 'milliliter') {
    if (vol >= 1000) {
      const lVal = vol / 1000;
      return `${lVal % 1 === 0 ? lVal.toFixed(0) : lVal.toFixed(2)} L`;
    }
    return `${Math.round(vol * 10) / 10} ml`;
  }
  if (u === 'litre' || u === 'liter' || u === 'l') {
    return `${vol % 1 === 0 ? vol.toFixed(0) : vol.toFixed(2)} L`;
  }
  if (u === 'piece' || u === 'pieces' || u === 'pcs' || u === 'pc') {
    return `${Math.round(vol)} pcs`;
  }
  return `${Math.round(vol * 10) / 10} ${rawUnit || 'units'}`;
}

function getFoodVolumeSummary(item: { rawIngredients?: any[]; rawPackagings?: any[]; projectedRequiredUnits?: number; unitsSold?: number }) {
  const reqOrders = item.projectedRequiredUnits || item.unitsSold || 1;

  const ingSummaries: string[] = [];
  (item.rawIngredients || []).forEach((ing: any) => {
    const name = (ing.itemName || ing.name || '').trim();
    const rawSize = typeof ing.unitSize === 'number'
      ? ing.unitSize
      : (parseFloat(ing.volume || ing.unitSize) || 0);
    const totalVol = rawSize * reqOrders;
    const volStr = formatMaterialVolume(totalVol, ing.unitType || ing.unit || 'unit');

    if (name) {
      ingSummaries.push(`${volStr} ${name}`);
    }
  });

  const pkgSummaries: string[] = [];
  (item.rawPackagings || []).forEach((pkg: any) => {
    const name = (pkg.packagingItemName || pkg.name || '').trim();
    const rawQty = typeof pkg.quantity === 'number'
      ? pkg.quantity
      : (parseFloat(pkg.quantity) || 1);
    const totalQty = Math.round(rawQty * reqOrders);
    if (name) {
      pkgSummaries.push(`${totalQty}x ${name}`);
    }
  });

  return {
    ingredientsSummary: ingSummaries,
    packagingsSummary: pkgSummaries,
    ingredientsSummaryText: ingSummaries.length > 0 ? ingSummaries.join(', ') : 'No raw ingredients configured',
    packagingsSummaryText: pkgSummaries.length > 0 ? pkgSummaries.join(', ') : 'No packaging configured'
  };
}

export const InvestMore: React.FC<InvestMoreProps> = ({ triggerToast }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [deliveryApps, setDeliveryApps] = useState<DeliveryApp[]>([]);
  const [incomingInventory, setIncomingInventory] = useState<IncomingInventoryItem[]>([]);
  const [packagingPurchases, setPackagingPurchases] = useState<PackagingPurchaseItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Active Navigation Tab: 'all' | 'top10' | 'spending' | 'forecast' | 'goal'
  const [activeModuleTab, setActiveModuleTab] = useState<'all' | 'top10' | 'spending' | 'forecast' | 'goal'>('all');

  // Today & Yesterday Strings
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  // Common Orders Filter (Top 10 & Calculations)
  const [orderDateFilter, setOrderDateFilter] = useState<string>('7days');
  const [orderFromDate, setOrderFromDate] = useState<string>(todayStr);
  const [orderToDate, setOrderToDate] = useState<string>(todayStr);
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');

  // FEATURE 2: Historical Spending Custom Dates & Filter
  const [spendFilter, setSpendFilter] = useState<string>('month');
  const [spendFromDate, setSpendFromDate] = useState<string>(todayStr);
  const [spendToDate, setSpendToDate] = useState<string>(todayStr);
  const [spendSearch, setSpendSearch] = useState<string>('');
  const [spendCategoryFilter, setSpendCategoryFilter] = useState<'all' | 'inventory' | 'packaging'>('all');

  // FEATURE 3: Predictive Planning Calculator Horizon & Buffer
  const [planningHorizonDays, setPlanningHorizonDays] = useState<number>(7);
  const [safetyBufferPercent, setSafetyBufferPercent] = useState<number>(15);
  const [procurementViewTab, setProcurementViewTab] = useState<'all' | 'ingredients' | 'packaging'>('all');

  // FEATURE 4: Target Goal Planner
  const [targetGoalAmount, setTargetGoalAmount] = useState<number>(50000);
  const [targetGoalType, setTargetGoalType] = useState<'revenue' | 'profit'>('revenue');
  const [goalBasket, setGoalBasket] = useState<GoalBasketItem[]>([]);
  const [selectedDishToAddId, setSelectedDishToAddId] = useState<string>('');

  // Modals & Copy state
  const [selectedFoodForModal, setSelectedFoodForModal] = useState<FoodItemDemand | null>(null);
  const [copiedAction, setCopiedAction] = useState<'full' | 'whatsapp' | 'goal' | null>(null);

  // Load All Data
  const loadData = async () => {
    try {
      setIsLoading(true);
      const [ordersData, foodItemsData, appsData, incomingRes, packagingRes] = await Promise.all([
        fetchOrdersAll('ALL').catch(() => []),
        fetchAllFoodItems().catch(() => []),
        fetchDeliveryApps().catch(() => []),
        fetchAllIncomingInventory().catch(() => []),
        fetchAllPackagingPurchases().catch(() => [])
      ]);

      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setFoodItems(Array.isArray(foodItemsData) ? foodItemsData : []);
      setDeliveryApps(Array.isArray(appsData) ? appsData : []);

      // Parse incoming inventory (ingredients)
      const parsedIncoming: IncomingInventoryItem[] = (Array.isArray(incomingRes) ? incomingRes : []).map((item: any) => {
        const rawDate = item.timestamp || item.createdAt || '';
        const d = rawDate ? new Date(rawDate) : new Date();
        const dateStr = !isNaN(d.getTime())
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : (rawDate ? String(rawDate).split('T')[0] : '');
        const amount = typeof item.amount === 'number' ? item.amount : parseFloat(item.amount) || 0;

        return {
          id: item.id || Math.random().toString(),
          amount: Math.round(amount * 100) / 100,
          timestamp: rawDate,
          dateStr,
          itemName: item.itemName || item.item_name || 'Raw Ingredient',
          categoryName: item.categoryName || item.category || 'Raw Materials',
          unitSize: item.unit_size || item.unitSize,
          unitType: item.unit_type || item.unitType || 'unit'
        };
      });
      setIncomingInventory(parsedIncoming);

      // Parse packaging purchases
      const parsedPackaging: PackagingPurchaseItem[] = (Array.isArray(packagingRes) ? packagingRes : []).map((pkg: any) => {
        const rawDate = pkg.timestamp || pkg.createdAt || '';
        const d = rawDate ? new Date(rawDate) : new Date();
        const dateStr = !isNaN(d.getTime())
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : (rawDate ? String(rawDate).split('T')[0] : '');
        const totalPrice = typeof pkg.totalPrice === 'number' ? pkg.totalPrice : (typeof pkg.total_price === 'number' ? pkg.total_price : parseFloat(pkg.totalPrice || pkg.total_price) || 0);
        const pricePerPiece = typeof pkg.price_per_piece === 'number' ? pkg.price_per_piece : parseFloat(pkg.price_per_piece || pkg.pricePerPiece) || 0;

        return {
          id: pkg.id || Math.random().toString(),
          totalPrice: Math.round(totalPrice * 100) / 100,
          pricePerPiece: Math.round(pricePerPiece * 100) / 100,
          timestamp: rawDate,
          dateStr,
          packagingItemName: pkg.packagingItemName || pkg.packaging_item_name || 'Packaging Item',
          unitSize: pkg.unit_size || pkg.unitSize || 1,
          unitType: pkg.unit_type || pkg.unitType || 'piece'
        };
      });
      setPackagingPurchases(parsedPackaging);

    } catch (err: any) {
      console.error('Failed to load data for Invest More', err);
      if (triggerToast) triggerToast(err.message || 'Failed to load procurement data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered Orders for Food Items & Predictions
  const filteredOrders = useMemo(() => {
    const now = new Date();
    return orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;

      if (selectedPlatform !== 'ALL') {
        const p = (o.orderMode || '').trim().toLowerCase();
        if (p !== selectedPlatform.toLowerCase()) return false;
      }

      const oDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

      if (orderDateFilter === 'today') return oDateStr === todayStr;
      if (orderDateFilter === 'yesterday') return oDateStr === yesterdayStr;
      if (orderDateFilter === '7days') {
        const diffMs = now.getTime() - d.getTime();
        return diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
      }
      if (orderDateFilter === 'month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (orderDateFilter === 'custom') {
        return oDateStr >= orderFromDate && oDateStr <= orderToDate;
      }
      return true; // 'all'
    });
  }, [orders, selectedPlatform, orderDateFilter, todayStr, yesterdayStr, orderFromDate, orderToDate]);

  // Elapsed Days for run-rate calculations
  const elapsedDays = useMemo(() => {
    if (orderDateFilter === 'today' || orderDateFilter === 'yesterday') return 1;
    if (orderDateFilter === '7days') return 7;
    if (orderDateFilter === 'month') {
      const now = new Date();
      return Math.max(1, now.getDate());
    }
    if (orderDateFilter === 'custom') {
      const start = new Date(orderFromDate);
      const end = new Date(orderToDate);
      const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      return Math.max(1, diff);
    }
    if (filteredOrders.length > 0) {
      const timestamps = filteredOrders.map(o => new Date(o.createdAt).getTime()).filter(t => !isNaN(t));
      if (timestamps.length > 0) {
        const minT = Math.min(...timestamps);
        const maxT = Math.max(...timestamps);
        const diff = Math.round((maxT - minT) / (1000 * 60 * 60 * 24)) + 1;
        return Math.max(1, diff);
      }
    }
    return 30;
  }, [orderDateFilter, orderFromDate, orderToDate, filteredOrders]);

  // Food Item Demand Aggregation
  const foodDemands = useMemo(() => {
    const map = new Map<number, {
      name: string;
      foodType: string;
      imageUrl?: string;
      unitsSold: number;
      totalRevenue: number;
      totalProfit: number;
      foodItemObj?: FoodItem;
    }>();

    filteredOrders.forEach((order) => {
      (order.items || []).forEach((it) => {
        const fid = it.foodItemId;
        const current = map.get(fid) || {
          name: it.foodItemName,
          foodType: 'veg',
          imageUrl: undefined,
          unitsSold: 0,
          totalRevenue: 0,
          totalProfit: 0,
          foodItemObj: foodItems.find(f => f.id === fid || f.name.toLowerCase() === it.foodItemName.toLowerCase())
        };

        current.unitsSold += (it.quantity || 1);
        current.totalRevenue += (it.totalPrice || (it.unitPrice * (it.quantity || 1)));

        const itemProfit = typeof it.profitAmount === 'number'
          ? it.profitAmount
          : Math.round((it.totalPrice || it.unitPrice * (it.quantity || 1)) * 0.35);
        current.totalProfit += itemProfit;

        if (current.foodItemObj?.foodType) {
          current.foodType = current.foodItemObj.foodType;
        }
        if (current.foodItemObj?.imageUrl) {
          current.imageUrl = current.foodItemObj.imageUrl;
        }

        map.set(fid, current);
      });
    });

    const bufferMultiplier = 1 + (safetyBufferPercent / 100);
    const result: FoodItemDemand[] = [];

    map.forEach((val, id) => {
      const margin = val.totalRevenue > 0
        ? Math.round((val.totalProfit / val.totalRevenue) * 100)
        : 0;
      const velocity = Math.round((val.unitsSold / elapsedDays) * 10) / 10;
      const projectedRequiredUnits = Math.ceil((val.unitsSold / elapsedDays) * planningHorizonDays * bufferMultiplier);

      const rawIngs = val.foodItemObj?.linkedIngredients || [];
      const rawPkgs = val.foodItemObj?.linkedPackagings || [];

      const ingCostPerDish = rawIngs.reduce((sum: number, i: any) => {
        const amt = typeof i.amount === 'number' ? i.amount : (parseFloat(i.amount || i.cost) || 0);
        return sum + amt;
      }, 0);
      const pkgCostPerDish = rawPkgs.reduce((sum: number, p: any) => {
        const c = typeof p.cost === 'number' ? p.cost : (parseFloat(p.cost) || 0);
        return sum + c;
      }, 0);
      const estimatedInvestment = Math.round(projectedRequiredUnits * (ingCostPerDish + pkgCostPerDish));

      result.push({
        id,
        name: val.name,
        foodType: val.foodType,
        imageUrl: val.imageUrl,
        unitsSold: val.unitsSold,
        projectedRequiredUnits,
        totalRevenue: Math.round(val.totalRevenue * 100) / 100,
        totalProfit: Math.round(val.totalProfit * 100) / 100,
        profitMargin: margin,
        dailyVelocity: velocity,
        estimatedInvestment,
        ingredientsCount: rawIngs.length,
        packagingsCount: rawPkgs.length,
        rawIngredients: rawIngs,
        rawPackagings: rawPkgs
      });
    });

    // Sort descending by units sold
    result.sort((a, b) => b.unitsSold - a.unitsSold);
    return result;
  }, [filteredOrders, foodItems, elapsedDays, planningHorizonDays, safetyBufferPercent]);

  // FEATURE 1: TOP 10 MOST SELLING FOOD ITEMS
  const top10FoodItems = useMemo(() => {
    return foodDemands.slice(0, 10);
  }, [foodDemands]);

  const top10Stats = useMemo(() => {
    const totalSold = top10FoodItems.reduce((s, i) => s + i.unitsSold, 0);
    const totalRevenue = top10FoodItems.reduce((s, i) => s + i.totalRevenue, 0);
    const totalProfit = top10FoodItems.reduce((s, i) => s + i.totalProfit, 0);
    return { totalSold, totalRevenue, totalProfit };
  }, [top10FoodItems]);

  // FEATURE 2: HISTORICAL SPENDING (INVENTORIES VS PACKAGING)
  const filteredIncomingInventory = useMemo(() => {
    const now = new Date();
    return incomingInventory.filter((item) => {
      const dStr = item.dateStr;
      if (!dStr) return false;

      let dateMatch = true;
      if (spendFilter === 'today') dateMatch = (dStr === todayStr);
      else if (spendFilter === 'yesterday') dateMatch = (dStr === yesterdayStr);
      else if (spendFilter === '7days') {
        const itemD = new Date(item.timestamp || item.dateStr);
        const diffMs = now.getTime() - itemD.getTime();
        dateMatch = diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
      } else if (spendFilter === 'month') {
        const itemD = new Date(item.timestamp || item.dateStr);
        dateMatch = itemD.getFullYear() === now.getFullYear() && itemD.getMonth() === now.getMonth();
      } else if (spendFilter === 'custom') {
        dateMatch = (dStr >= spendFromDate && dStr <= spendToDate);
      }

      if (!dateMatch) return false;

      if (spendSearch.trim()) {
        const q = spendSearch.toLowerCase();
        const matchesName = item.itemName.toLowerCase().includes(q) || item.categoryName.toLowerCase().includes(q);
        if (!matchesName) return false;
      }

      return true;
    });
  }, [incomingInventory, spendFilter, todayStr, yesterdayStr, spendFromDate, spendToDate, spendSearch]);

  const filteredPackagingPurchases = useMemo(() => {
    const now = new Date();
    return packagingPurchases.filter((pkg) => {
      const dStr = pkg.dateStr;
      if (!dStr) return false;

      let dateMatch = true;
      if (spendFilter === 'today') dateMatch = (dStr === todayStr);
      else if (spendFilter === 'yesterday') dateMatch = (dStr === yesterdayStr);
      else if (spendFilter === '7days') {
        const pkgD = new Date(pkg.timestamp || pkg.dateStr);
        const diffMs = now.getTime() - pkgD.getTime();
        dateMatch = diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
      } else if (spendFilter === 'month') {
        const pkgD = new Date(pkg.timestamp || pkg.dateStr);
        dateMatch = pkgD.getFullYear() === now.getFullYear() && pkgD.getMonth() === now.getMonth();
      } else if (spendFilter === 'custom') {
        dateMatch = (dStr >= spendFromDate && dStr <= spendToDate);
      }

      if (!dateMatch) return false;

      if (spendSearch.trim()) {
        const q = spendSearch.toLowerCase();
        const matchesName = pkg.packagingItemName.toLowerCase().includes(q);
        if (!matchesName) return false;
      }

      return true;
    });
  }, [packagingPurchases, spendFilter, todayStr, yesterdayStr, spendFromDate, spendToDate, spendSearch]);

  const totalInventorySpend = useMemo(() => {
    return Math.round(filteredIncomingInventory.reduce((sum, i) => sum + i.amount, 0) * 100) / 100;
  }, [filteredIncomingInventory]);

  const totalPackagingSpend = useMemo(() => {
    return Math.round(filteredPackagingPurchases.reduce((sum, p) => sum + p.totalPrice, 0) * 100) / 100;
  }, [filteredPackagingPurchases]);

  const combinedHistoricalSpend = totalInventorySpend + totalPackagingSpend;

  const spendComparison = useMemo(() => {
    const diff = Math.abs(totalInventorySpend - totalPackagingSpend);
    const moreSpentOn = totalInventorySpend >= totalPackagingSpend ? 'Inventories' : 'Packaging';
    const inventoryShare = combinedHistoricalSpend > 0 ? Math.round((totalInventorySpend / combinedHistoricalSpend) * 100) : 50;
    const packagingShare = 100 - inventoryShare;

    return {
      moreSpentOn,
      diff: Math.round(diff * 100) / 100,
      inventoryShare,
      packagingShare
    };
  }, [totalInventorySpend, totalPackagingSpend, combinedHistoricalSpend]);

  // FEATURE 3: PREDICTIVE PROCUREMENT CALCULATIONS (7, 14, 30 DAYS)
  const ingredientProcurements = useMemo(() => {
    const ingMap = new Map<string, {
      name: string;
      category: string;
      unitType: string;
      consumedVolume: number;
      totalCost: number;
      usedInDishes: Set<string>;
    }>();

    foodDemands.forEach((fd) => {
      const ings = fd.rawIngredients;
      ings.forEach((ing: any) => {
        const name = (ing.itemName || ing.name || 'Raw Material').trim();
        const rawVol = typeof ing.unitSize === 'number'
          ? ing.unitSize
          : (parseFloat(ing.volume || ing.unitSize) || 0);
        const totalVolConsumed = rawVol > 0 ? (rawVol * fd.unitsSold) : fd.unitsSold;
        const unitType = (ing.unitType || ing.unit || 'unit').toLowerCase().trim();
        const unitCost = typeof ing.amount === 'number'
          ? ing.amount
          : (parseFloat(ing.amount || ing.cost) || 0);
        const totalCost = unitCost * fd.unitsSold;
        const category = (ing.categoryName || ing.category || 'General Kitchen').trim();

        const existing = ingMap.get(name) || {
          name,
          category,
          unitType,
          consumedVolume: 0,
          totalCost: 0,
          usedInDishes: new Set<string>()
        };

        existing.consumedVolume += totalVolConsumed;
        existing.totalCost += totalCost;
        existing.usedInDishes.add(fd.name);
        ingMap.set(name, existing);
      });
    });

    const bufferMultiplier = 1 + (safetyBufferPercent / 100);
    const list: IngredientProcurement[] = [];

    ingMap.forEach((val) => {
      const dailyRunRate = val.consumedVolume / elapsedDays;
      const recommendedVolume = Math.round(dailyRunRate * planningHorizonDays * bufferMultiplier * 100) / 100;
      const unitRate = val.consumedVolume > 0 ? (val.totalCost / val.consumedVolume) : 0;
      const estimatedCost = Math.round(recommendedVolume * unitRate * 100) / 100;

      let stdConsumedDisplay = `${Math.round(val.consumedVolume * 10) / 10} ${val.unitType}`;
      let stdRecDisplay = `${Math.round(recommendedVolume * 10) / 10} ${val.unitType}`;
      let unitRateDisplay = `₹${Math.round(unitRate * 100) / 100}/${val.unitType}`;

      const u = val.unitType.toLowerCase();
      if (u === 'gm' || u === 'gram' || u === 'grams') {
        if (val.consumedVolume >= 1000) {
          stdConsumedDisplay = `${(val.consumedVolume / 1000).toFixed(2)} kg`;
        }
        if (recommendedVolume >= 1000) {
          stdRecDisplay = `${(recommendedVolume / 1000).toFixed(2)} kg`;
          unitRateDisplay = `₹${Math.round(unitRate * 1000 * 10) / 10}/kg`;
        }
      } else if (u === 'ml' || u === 'millilitre' || u === 'milliliter') {
        if (val.consumedVolume >= 1000) {
          stdConsumedDisplay = `${(val.consumedVolume / 1000).toFixed(2)} L`;
        }
        if (recommendedVolume >= 1000) {
          stdRecDisplay = `${(recommendedVolume / 1000).toFixed(2)} L`;
          unitRateDisplay = `₹${Math.round(unitRate * 1000 * 10) / 10}/L`;
        }
      } else if (u === 'litre' || u === 'liter' || u === 'l') {
        stdConsumedDisplay = `${val.consumedVolume.toFixed(2)} L`;
        stdRecDisplay = `${recommendedVolume.toFixed(2)} L`;
        unitRateDisplay = `₹${Math.round(unitRate * 10) / 10}/L`;
      }

      let urgency: 'URGENT' | 'RESTOCK SOON' | 'MONITOR' = 'MONITOR';
      if (val.usedInDishes.size >= 2 || estimatedCost >= 500 || dailyRunRate >= 2.0) {
        urgency = 'URGENT';
      } else if (estimatedCost >= 150 || dailyRunRate >= 0.5) {
        urgency = 'RESTOCK SOON';
      }

      list.push({
        name: val.name,
        category: val.category,
        unitType: val.unitType,
        consumedVolume: Math.round(val.consumedVolume * 100) / 100,
        standardizedConsumedDisplay: stdConsumedDisplay,
        dailyRunRate: Math.round(dailyRunRate * 100) / 100,
        recommendedVolume,
        standardizedRecommendedDisplay: stdRecDisplay,
        unitRate: Math.round(unitRate * 100) / 100,
        unitRateDisplay,
        estimatedCost,
        urgency,
        usedInDishes: Array.from(val.usedInDishes)
      });
    });

    list.sort((a, b) => b.estimatedCost - a.estimatedCost);
    return list;
  }, [foodDemands, elapsedDays, planningHorizonDays, safetyBufferPercent]);

  const packagingProcurements = useMemo(() => {
    const pkgMap = new Map<string, {
      name: string;
      unitType: string;
      consumedQty: number;
      totalCost: number;
      usedInDishes: Set<string>;
    }>();

    foodDemands.forEach((fd) => {
      const pkgs = fd.rawPackagings;
      pkgs.forEach((pkg: any) => {
        const name = (pkg.packagingItemName || pkg.name || 'Packaging Box').trim();
        const singleQty = typeof pkg.quantity === 'number'
          ? pkg.quantity
          : (parseFloat(pkg.quantity) || 1);
        const totalQty = singleQty * fd.unitsSold;
        const unitType = (pkg.unitType || 'piece').trim();
        const singleCost = typeof pkg.cost === 'number'
          ? pkg.cost
          : (parseFloat(pkg.cost) || 0);
        const totalCost = singleCost * fd.unitsSold;

        const existing = pkgMap.get(name) || {
          name,
          unitType,
          consumedQty: 0,
          totalCost: 0,
          usedInDishes: new Set<string>()
        };

        existing.consumedQty += totalQty;
        existing.totalCost += totalCost;
        existing.usedInDishes.add(fd.name);
        pkgMap.set(name, existing);
      });
    });

    const bufferMultiplier = 1 + (safetyBufferPercent / 100);
    const list: PackagingProcurement[] = [];

    pkgMap.forEach((val) => {
      const dailyRunRate = val.consumedQty / elapsedDays;
      const recommendedQty = Math.ceil(dailyRunRate * planningHorizonDays * bufferMultiplier);
      const unitCost = val.consumedQty > 0 ? (val.totalCost / val.consumedQty) : 0;
      const estimatedCost = Math.round(recommendedQty * unitCost * 100) / 100;

      let urgency: 'URGENT' | 'RESTOCK SOON' | 'MONITOR' = 'MONITOR';
      if (val.usedInDishes.size >= 2 || recommendedQty >= 40 || estimatedCost >= 300) {
        urgency = 'URGENT';
      } else if (recommendedQty >= 15 || estimatedCost >= 100) {
        urgency = 'RESTOCK SOON';
      }

      list.push({
        name: val.name,
        unitType: val.unitType,
        consumedQty: Math.round(val.consumedQty),
        dailyRunRate: Math.round(dailyRunRate * 10) / 10,
        recommendedQty,
        unitCost: Math.round(unitCost * 100) / 100,
        estimatedCost,
        urgency,
        usedInDishes: Array.from(val.usedInDishes)
      });
    });

    list.sort((a, b) => b.estimatedCost - a.estimatedCost);
    return list;
  }, [foodDemands, elapsedDays, planningHorizonDays, safetyBufferPercent]);

  const totalForecastIngredientsBudget = useMemo(() => {
    return Math.round(ingredientProcurements.reduce((sum, i) => sum + i.estimatedCost, 0));
  }, [ingredientProcurements]);

  const totalForecastPackagingBudget = useMemo(() => {
    return Math.round(packagingProcurements.reduce((sum, p) => sum + p.estimatedCost, 0));
  }, [packagingProcurements]);

  const grandTotalForecastInvestment = totalForecastIngredientsBudget + totalForecastPackagingBudget;

  const totalProjectedRevenue = useMemo(() => {
    const totalHistoricalRevenue = foodDemands.reduce((s, f) => s + f.totalRevenue, 0);
    const runRateRevPerDay = totalHistoricalRevenue / elapsedDays;
    return Math.round(runRateRevPerDay * planningHorizonDays * (1 + safetyBufferPercent / 100));
  }, [foodDemands, elapsedDays, planningHorizonDays, safetyBufferPercent]);

  const totalProjectedProfit = useMemo(() => {
    const totalHistoricalProfit = foodDemands.reduce((s, f) => s + f.totalProfit, 0);
    const runRateProfitPerDay = totalHistoricalProfit / elapsedDays;
    return Math.round(runRateProfitPerDay * planningHorizonDays * (1 + safetyBufferPercent / 100));
  }, [foodDemands, elapsedDays, planningHorizonDays, safetyBufferPercent]);

  // FEATURE 4: GOAL PLANNER CALCULATIONS
  const currentPeriodRevenue = useMemo(() => {
    return Math.round(filteredOrders.reduce((sum, o) => sum + (o.totalAmount || o.subtotal || 0), 0));
  }, [filteredOrders]);

  const currentPeriodProfit = useMemo(() => {
    return Math.round(filteredOrders.reduce((sum, o) => {
      if (typeof o.totalProfit === 'number') return sum + o.totalProfit;
      const orderItemsProfit = (o.items || []).reduce((itemSum, it) => {
        return itemSum + (typeof it.profitAmount === 'number' ? it.profitAmount : Math.round(it.totalPrice * 0.35));
      }, 0);
      return sum + (orderItemsProfit || Math.round((o.totalAmount || 0) * 0.35));
    }, 0));
  }, [filteredOrders]);

  const currentAchieved = targetGoalType === 'revenue' ? currentPeriodRevenue : currentPeriodProfit;
  const goalProgressPct = targetGoalAmount > 0 ? Math.min(100, Math.round((currentAchieved / targetGoalAmount) * 100)) : 0;
  const goalDeficit = Math.max(0, targetGoalAmount - currentAchieved);

  // Average order value (AOV) and average profit per order
  const avgOrderValue = useMemo(() => {
    if (filteredOrders.length === 0) return 300;
    return Math.round(currentPeriodRevenue / filteredOrders.length) || 300;
  }, [filteredOrders, currentPeriodRevenue]);

  const avgOrderProfit = useMemo(() => {
    if (filteredOrders.length === 0) return 100;
    return Math.round(currentPeriodProfit / filteredOrders.length) || 100;
  }, [filteredOrders, currentPeriodProfit]);

  const remainingOrdersToFinish = useMemo(() => {
    if (goalDeficit <= 0) return 0;
    const divisor = targetGoalType === 'revenue' ? avgOrderValue : avgOrderProfit;
    return Math.ceil(goalDeficit / (divisor || 1));
  }, [goalDeficit, targetGoalType, avgOrderValue, avgOrderProfit]);

  // Goal Basket Total Value & Quantity
  const goalBasketTotals = useMemo(() => {
    const totalQty = goalBasket.reduce((s, i) => s + i.quantity, 0);
    const totalRev = goalBasket.reduce((s, i) => s + (i.unitPrice * i.quantity), 0);
    const totalProf = goalBasket.reduce((s, i) => s + (i.unitProfit * i.quantity), 0);
    const totalTargetVal = targetGoalType === 'revenue' ? totalRev : totalProf;
    const basketProgress = targetGoalAmount > 0 ? Math.min(100, Math.round((totalTargetVal / targetGoalAmount) * 100)) : 0;
    const remainingToBasketGoal = Math.max(0, targetGoalAmount - totalTargetVal);

    return {
      totalQty,
      totalRev: Math.round(totalRev),
      totalProf: Math.round(totalProf),
      totalTargetVal: Math.round(totalTargetVal),
      basketProgress,
      remainingToBasketGoal: Math.round(remainingToBasketGoal)
    };
  }, [goalBasket, targetGoalType, targetGoalAmount]);

  // Exact BOM for the Goal Basket
  const goalBasketBOM = useMemo(() => {
    const ingMap = new Map<string, { name: string; volume: number; unitType: string; totalCost: number }>();
    const pkgMap = new Map<string, { name: string; qty: number; unitType: string; totalCost: number }>();

    goalBasket.forEach((item) => {
      const q = item.quantity;
      if (q <= 0) return;

      (item.rawIngredients || []).forEach((ing: any) => {
        const name = (ing.itemName || ing.name || 'Raw Material').trim();
        const rawVol = typeof ing.unitSize === 'number' ? ing.unitSize : (parseFloat(ing.volume || ing.unitSize) || 0);
        const unitType = (ing.unitType || ing.unit || 'unit').toLowerCase().trim();
        const unitCost = typeof ing.amount === 'number' ? ing.amount : (parseFloat(ing.amount || ing.cost) || 0);

        const current = ingMap.get(name) || { name, volume: 0, unitType, totalCost: 0 };
        current.volume += (rawVol * q);
        current.totalCost += (unitCost * q);
        ingMap.set(name, current);
      });

      (item.rawPackagings || []).forEach((pkg: any) => {
        const name = (pkg.packagingItemName || pkg.name || 'Box/Container').trim();
        const singleQty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity) || 1);
        const unitType = (pkg.unitType || 'piece').trim();
        const singleCost = typeof pkg.cost === 'number' ? pkg.cost : (parseFloat(pkg.cost) || 0);

        const current = pkgMap.get(name) || { name, qty: 0, unitType, totalCost: 0 };
        current.qty += Math.ceil(singleQty * q);
        current.totalCost += (singleCost * q);
        pkgMap.set(name, current);
      });
    });

    const ingredients = Array.from(ingMap.values()).map(i => ({
      ...i,
      displayVolume: formatMaterialVolume(i.volume, i.unitType),
      totalCost: Math.round(i.totalCost)
    })).sort((a, b) => b.totalCost - a.totalCost);

    const packagings = Array.from(pkgMap.values()).map(p => ({
      ...p,
      displayQty: `${p.qty} ${p.unitType}s`,
      totalCost: Math.round(p.totalCost)
    })).sort((a, b) => b.totalCost - a.totalCost);

    const totalIngCost = ingredients.reduce((s, i) => s + i.totalCost, 0);
    const totalPkgCost = packagings.reduce((s, p) => s + p.totalCost, 0);

    return {
      ingredients,
      packagings,
      totalIngCost,
      totalPkgCost,
      totalProcurementCost: totalIngCost + totalPkgCost
    };
  }, [goalBasket]);

  // Goal Basket Handlers
  const handleAddDishToBasket = (dishIdStr: string) => {
    const id = parseInt(dishIdStr);
    if (isNaN(id)) return;

    const existingIndex = goalBasket.findIndex(b => b.foodItemId === id);
    if (existingIndex >= 0) {
      const updated = [...goalBasket];
      updated[existingIndex].quantity += 1;
      setGoalBasket(updated);
    } else {
      const dishObj = foodItems.find(f => f.id === id);
      const demandObj = foodDemands.find(f => f.id === id);
      if (!dishObj && !demandObj) return;

      const name = dishObj?.name || demandObj?.name || 'Dish';
      const foodType = dishObj?.foodType || demandObj?.foodType || 'veg';
      const price = typeof dishObj?.price === 'number' ? dishObj.price : (parseFloat(String(dishObj?.price || 0)) || (demandObj && demandObj.unitsSold > 0 ? Math.round(demandObj.totalRevenue / demandObj.unitsSold) : 250));
      const profit = demandObj && demandObj.unitsSold > 0 ? Math.round(demandObj.totalProfit / demandObj.unitsSold) : Math.round(price * 0.4);

      setGoalBasket(prev => [
        ...prev,
        {
          foodItemId: id,
          name,
          foodType,
          unitPrice: price,
          unitProfit: profit,
          quantity: 1,
          rawIngredients: dishObj?.linkedIngredients || demandObj?.rawIngredients || [],
          rawPackagings: dishObj?.linkedPackagings || demandObj?.rawPackagings || []
        }
      ]);
    }
    setSelectedDishToAddId('');
    if (triggerToast) triggerToast('Dish added to Goal Basket!');
  };

  const handleUpdateBasketQty = (id: number, delta: number) => {
    setGoalBasket(prev => {
      return prev.map(item => {
        if (item.foodItemId === id) {
          const newQ = item.quantity + delta;
          return { ...item, quantity: Math.max(1, newQ) };
        }
        return item;
      });
    });
  };

  const handleSetBasketQtyDirect = (id: number, qty: number) => {
    setGoalBasket(prev => {
      return prev.map(item => {
        if (item.foodItemId === id) {
          return { ...item, quantity: Math.max(1, qty) };
        }
        return item;
      });
    });
  };

  const handleRemoveFromBasket = (id: number) => {
    setGoalBasket(prev => prev.filter(item => item.foodItemId !== id));
  };

  const handleClearBasket = () => {
    setGoalBasket([]);
  };

  // Copy Procurement Order
  const handleCreateProcurementOrder = () => {
    let text = `=========================================\n`;
    text += `HUNGRY YARD · PROCUREMENT ORDER\n`;
    text += `Generated: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}\n`;
    text += `Horizon: Next ${planningHorizonDays} Days (+${safetyBufferPercent}% Buffer)\n`;
    text += `Total Budget Required: ₹${grandTotalForecastInvestment.toLocaleString()}\n`;
    text += `=========================================\n\n`;

    text += `[RAW INGREDIENTS] (Subtotal: ₹${totalForecastIngredientsBudget.toLocaleString()})\n`;
    ingredientProcurements.forEach((i, idx) => {
      text += `${idx + 1}. ${i.name} (${i.category}) - ${i.standardizedRecommendedDisplay} @ ₹${i.estimatedCost.toLocaleString()} [${i.urgency}]\n`;
    });

    text += `\n[PACKAGING MATERIALS] (Subtotal: ₹${totalForecastPackagingBudget.toLocaleString()})\n`;
    packagingProcurements.forEach((p, idx) => {
      text += `${idx + 1}. ${p.name} - ${p.recommendedQty} ${p.unitType}s @ ₹${p.estimatedCost.toLocaleString()} [${p.urgency}]\n`;
    });

    navigator.clipboard.writeText(text);
    setCopiedAction('full');
    if (triggerToast) triggerToast('Procurement order copied to clipboard!');
    setTimeout(() => setCopiedAction(null), 2500);
  };

  const handleCopyForWhatsApp = () => {
    let text = `🛒 *HUNGRY YARD RESTOCK ORDER*\n`;
    text += `📅 *Horizon:* Next ${planningHorizonDays} Days (+${safetyBufferPercent}% buffer)\n`;
    text += `💰 *Est. Capital:* ₹${grandTotalForecastInvestment.toLocaleString()}\n\n`;

    text += `🥬 *RAW INGREDIENTS (₹${totalForecastIngredientsBudget.toLocaleString()}):*\n`;
    ingredientProcurements.slice(0, 10).forEach(i => {
      text += `• ${i.name}: *${i.standardizedRecommendedDisplay}* (₹${i.estimatedCost.toLocaleString()})\n`;
    });
    if (ingredientProcurements.length > 10) {
      text += `_...and ${ingredientProcurements.length - 10} more items_\n`;
    }

    text += `\n📦 *PACKAGING (₹${totalForecastPackagingBudget.toLocaleString()}):*\n`;
    packagingProcurements.slice(0, 8).forEach(p => {
      text += `• ${p.name}: *${p.recommendedQty} ${p.unitType}s* (₹${p.estimatedCost.toLocaleString()})\n`;
    });
    if (packagingProcurements.length > 8) {
      text += `_...and ${packagingProcurements.length - 8} more packaging items_\n`;
    }

    text += `\nPlease confirm availability and dispatch schedule.`;

    navigator.clipboard.writeText(text);
    setCopiedAction('whatsapp');
    if (triggerToast) triggerToast('Order formatted for WhatsApp copied!');
    setTimeout(() => setCopiedAction(null), 2500);
  };

  return (
    <div className="space-y-8 animate-fade-in font-['Poppins',sans-serif] select-none text-zinc-100 pb-20">

      {/* =========================================================================
          TOP COMMAND HEADER
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-zinc-950 p-6 md:p-8 rounded-3xl border border-zinc-900 shadow-2xl">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-yellow-400 text-black shadow-sm">
              INVEST MORE
            </span>
            <span className="text-[11px] text-zinc-500 font-bold uppercase tracking-wider">
              Procurement & Growth Engine
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-2">
            <span>Demand & Investment Advisor</span>
          </h1>
          <p className="text-xs text-zinc-400 font-medium">
            Turn actual sales demand into targeted inventory and packaging procurement.
          </p>
        </div>

        {/* Global Action Refresh */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 hover:border-zinc-700 rounded-2xl text-zinc-300 hover:text-white text-xs font-bold transition cursor-pointer shadow-sm active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-yellow-400' : 'text-yellow-400'}`} />
            <span>Refresh Intelligence</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          MODULE NAVIGATION TABS (THE 4 CORE REQUIREMENTS)
          ========================================================================= */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-zinc-900 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveModuleTab('all')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition cursor-pointer shrink-0 ${
            activeModuleTab === 'all'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>All Modules</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModuleTab('top10')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition cursor-pointer shrink-0 ${
            activeModuleTab === 'top10'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>1. Top 10 Best Sellers</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModuleTab('spending')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition cursor-pointer shrink-0 ${
            activeModuleTab === 'spending'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>2. Historical Spend Report</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModuleTab('forecast')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition cursor-pointer shrink-0 ${
            activeModuleTab === 'forecast'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>3. 7/14/30D Procurement Calc</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModuleTab('goal')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition cursor-pointer shrink-0 ${
            activeModuleTab === 'goal'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          <span>4. Goal Amount Planner</span>
        </button>
      </div>

      {/* =========================================================================
          FEATURE 1: TOP 10 MOST SELLING FOOD ITEMS
          ========================================================================= */}
      {(activeModuleTab === 'all' || activeModuleTab === 'top10') && (
        <div className="bg-zinc-950 p-6 md:p-7 rounded-3xl border border-zinc-900 shadow-2xl space-y-6">
          
          {/* Header & Filter Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-yellow-400" />
                  <span>Top 10 Most Selling Food Items</span>
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                Dishes driving highest kitchen throughput with dynamic recipe BOM (Raw Materials & Packaging)
              </p>
            </div>

            {/* Date & Platform filters for Top 10 */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800 text-xs">
                <Calendar className="w-3.5 h-3.5 text-yellow-400" />
                <select
                  value={orderDateFilter}
                  onChange={(e) => setOrderDateFilter(e.target.value)}
                  className="bg-transparent text-xs font-bold text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value="today" className="bg-zinc-900 text-white">Today</option>
                  <option value="yesterday" className="bg-zinc-900 text-white">Yesterday</option>
                  <option value="7days" className="bg-zinc-900 text-white">Last 7 Days (Default)</option>
                  <option value="month" className="bg-zinc-900 text-white">This Month</option>
                  <option value="all" className="bg-zinc-900 text-white">All Time</option>
                  <option value="custom" className="bg-zinc-900 text-white">Custom Range...</option>
                </select>
              </div>

              {orderDateFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800 text-xs">
                  <input
                    type="date"
                    value={orderFromDate}
                    onChange={(e) => setOrderFromDate(e.target.value)}
                    className="bg-transparent text-zinc-200 font-semibold focus:outline-none cursor-pointer"
                  />
                  <span className="text-zinc-600 font-bold">•</span>
                  <input
                    type="date"
                    value={orderToDate}
                    onChange={(e) => setOrderToDate(e.target.value)}
                    className="bg-transparent text-zinc-200 font-semibold focus:outline-none cursor-pointer"
                  />
                </div>
              )}

              <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800 text-xs">
                <span className="text-zinc-500 font-medium">Platform:</span>
                <select
                  value={selectedPlatform}
                  onChange={(e) => setSelectedPlatform(e.target.value)}
                  className="bg-transparent text-xs font-bold text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value="ALL" className="bg-zinc-900 text-white">All Platforms</option>
                  {deliveryApps.map(app => (
                    <option key={app.id} value={app.name} className="bg-zinc-900 text-white">{app.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Quick Top 10 Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-850 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Total Units Sold</span>
                <span className="text-2xl font-black text-white font-mono">{top10Stats.totalSold} portions</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-yellow-400/10 text-yellow-400 font-mono font-bold text-xs">
                Top 10 Dishes
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-850 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Gross Sales Generated</span>
                <span className="text-2xl font-black text-white font-mono">₹{top10Stats.totalRevenue.toLocaleString()}</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-bold text-xs">
                Revenue
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-850 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Net Profit Contributed</span>
                <span className="text-2xl font-black text-emerald-400 font-mono">₹{top10Stats.totalProfit.toLocaleString()}</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-bold text-xs">
                {top10Stats.totalRevenue > 0 ? Math.round((top10Stats.totalProfit / top10Stats.totalRevenue) * 100) : 0}% Margin
              </span>
            </div>
          </div>

          {/* Top 10 Ranked List */}
          {top10FoodItems.length === 0 ? (
            <div className="py-16 text-center text-zinc-500 text-xs">
              No food sales records found for this date period.
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {top10FoodItems.map((item, idx) => {
                const volSummary = getFoodVolumeSummary(item);
                const maxSold = top10FoodItems[0]?.unitsSold || 1;
                const progressPct = Math.min(100, Math.max(12, Math.round((item.unitsSold / maxSold) * 100)));

                return (
                  <div
                    key={item.id}
                    className="p-4 md:p-5 bg-zinc-900/50 hover:bg-zinc-900/90 rounded-2xl border border-zinc-850 hover:border-zinc-700 transition duration-150 space-y-3"
                  >
                    {/* Top Row: Rank Badge, Dish Name, Type, Sold Count, Sales, Profit */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Rank Badge */}
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-black shrink-0 ${
                            idx === 0
                              ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/30 ring-2 ring-yellow-400/50'
                              : idx === 1
                              ? 'bg-zinc-300 text-black font-extrabold'
                              : idx === 2
                              ? 'bg-amber-700 text-white font-extrabold'
                              : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          #{idx + 1}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-white text-sm md:text-base truncate">
                              {item.name}
                            </span>
                            <span
                              className={`px-2 py-0.2 rounded text-[9px] font-black uppercase ${
                                item.foodType === 'veg'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              }`}
                            >
                              {item.foodType}
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-400 font-mono">
                            Velocity: <strong className="text-yellow-400">{item.dailyVelocity}</strong> orders/day
                          </span>
                        </div>
                      </div>

                      {/* Right Metrics & Action */}
                      <div className="flex items-center gap-4 text-xs shrink-0 self-end sm:self-center">
                        <div className="text-right">
                          <span className="text-[10px] text-zinc-500 block uppercase font-bold">Sold</span>
                          <span className="font-black text-yellow-400 font-mono text-sm">{item.unitsSold} orders</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-zinc-500 block uppercase font-bold">Sales</span>
                          <span className="font-bold text-white font-mono">₹{item.totalRevenue.toLocaleString()}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-zinc-500 block uppercase font-bold">Profit ({item.profitMargin}%)</span>
                          <span className="font-bold text-emerald-400 font-mono">₹{item.totalProfit.toLocaleString()}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedFoodForModal(item)}
                          className="px-3 py-1.5 bg-zinc-800 hover:bg-yellow-400 hover:text-black text-zinc-200 font-bold rounded-xl text-[11px] transition cursor-pointer active:scale-95 border border-zinc-700"
                        >
                          View BOM
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar of Volume */}
                    <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${progressPct}%` }}
                        className={`h-full rounded-full transition-all duration-500 ${
                          idx === 0 ? 'bg-yellow-400' : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        }`}
                      />
                    </div>

                    {/* Material & Packaging Volume Requirements Breakdown */}
                    <div className="pt-2 border-t border-zinc-850/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 flex items-start gap-2">
                        <Package className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">
                            Raw Ingredients Consumed ({item.unitsSold} orders):
                          </span>
                          <span className="text-zinc-200 font-mono text-xs block mt-0.5 leading-snug" title={volSummary.ingredientsSummaryText}>
                            {volSummary.ingredientsSummaryText}
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 flex items-start gap-2">
                        <Boxes className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">
                            Packaging Materials Used ({item.unitsSold} orders):
                          </span>
                          <span className="text-zinc-200 font-mono text-xs block mt-0.5 leading-snug" title={volSummary.packagingsSummaryText}>
                            {volSummary.packagingsSummaryText}
                          </span>
                        </div>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* =========================================================================
          FEATURE 2: HISTORICAL SPENDING REPORT (INVENTORIES VS PACKAGING)
          ========================================================================= */}
      {(activeModuleTab === 'all' || activeModuleTab === 'spending') && (
        <div className="bg-zinc-950 p-6 md:p-7 rounded-3xl border border-zinc-900 shadow-2xl space-y-6">
          
          {/* Header & Custom Date Selector */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-emerald-400" />
                  <span>Historical Spending Report</span>
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                Discover what you spent more on during custom dates: Raw Inventories vs Packaging Materials
              </p>
            </div>

            {/* Custom Date Pickers */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800 text-xs">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <select
                  value={spendFilter}
                  onChange={(e) => setSpendFilter(e.target.value)}
                  className="bg-transparent text-xs font-bold text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value="today" className="bg-zinc-900 text-white">Today</option>
                  <option value="yesterday" className="bg-zinc-900 text-white">Yesterday</option>
                  <option value="7days" className="bg-zinc-900 text-white">Last 7 Days</option>
                  <option value="month" className="bg-zinc-900 text-white">This Month (Default)</option>
                  <option value="all" className="bg-zinc-900 text-white">All Time</option>
                  <option value="custom" className="bg-zinc-900 text-white">Custom Range...</option>
                </select>
              </div>

              {spendFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800 text-xs">
                  <input
                    type="date"
                    value={spendFromDate}
                    onChange={(e) => setSpendFromDate(e.target.value)}
                    className="bg-transparent text-zinc-200 font-semibold focus:outline-none cursor-pointer"
                  />
                  <span className="text-zinc-600 font-bold">•</span>
                  <input
                    type="date"
                    value={spendToDate}
                    onChange={(e) => setSpendToDate(e.target.value)}
                    className="bg-transparent text-zinc-200 font-semibold focus:outline-none cursor-pointer"
                  />
                </div>
              )}
            </div>
          </div>

          {/* SPENDING COMPARISON VERDICT HERO */}
          <div className="relative overflow-hidden bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-950 p-6 rounded-3xl border border-zinc-800 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-yellow-400 text-black">
                  SPENDING VERDICT
                </span>
                <h3 className="text-xl md:text-2xl font-black text-white">
                  You spent more on <span className="text-yellow-400">{spendComparison.moreSpentOn}</span>
                </h3>
                <p className="text-xs text-zinc-300">
                  {spendComparison.moreSpentOn} spending is higher by <strong className="text-white font-mono">₹{spendComparison.diff.toLocaleString()}</strong> ({spendComparison.moreSpentOn === 'Inventories' ? spendComparison.inventoryShare : spendComparison.packagingShare}% of total purchases) in the selected timeframe.
                </p>
              </div>

              <div className="p-4 bg-zinc-900/90 rounded-2xl border border-zinc-800 text-right shrink-0">
                <span className="text-[10px] text-zinc-400 uppercase font-bold block">Total Capital Outlay</span>
                <span className="text-2xl md:text-3xl font-black text-white font-mono">
                  ₹{combinedHistoricalSpend.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Visual Proportion Bar */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-bold font-mono">
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  Inventories: ₹{totalInventorySpend.toLocaleString()} ({spendComparison.inventoryShare}%)
                </span>
                <span className="text-blue-400 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
                  Packaging: ₹{totalPackagingSpend.toLocaleString()} ({spendComparison.packagingShare}%)
                </span>
              </div>

              <div className="w-full h-3.5 bg-zinc-900 rounded-full overflow-hidden flex">
                <div
                  style={{ width: `${spendComparison.inventoryShare}%` }}
                  className="h-full bg-emerald-500 transition-all duration-500"
                  title={`Inventories: ${spendComparison.inventoryShare}%`}
                />
                <div
                  style={{ width: `${spendComparison.packagingShare}%` }}
                  className="h-full bg-blue-500 transition-all duration-500"
                  title={`Packaging: ${spendComparison.packagingShare}%`}
                />
              </div>
            </div>
          </div>

          {/* Detailed Transaction Lists & Tabs */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setSpendCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    spendCategoryFilter === 'all' ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  All ({filteredIncomingInventory.length + filteredPackagingPurchases.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSpendCategoryFilter('inventory')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    spendCategoryFilter === 'inventory' ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Raw Inventories ({filteredIncomingInventory.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSpendCategoryFilter('packaging')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    spendCategoryFilter === 'packaging' ? 'bg-blue-500 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Packaging ({filteredPackagingPurchases.length})
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Filter by item or category..."
                  value={spendSearch}
                  onChange={(e) => setSpendSearch(e.target.value)}
                  className="bg-zinc-900 pl-8 pr-3 py-1.5 rounded-xl border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-400/50 w-52"
                />
              </div>
            </div>

            {/* Dual Grid of Purchases */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              
              {/* Left Column: Raw Inventory Purchases */}
              {(spendCategoryFilter === 'all' || spendCategoryFilter === 'inventory') && (
                <div className={`p-4 rounded-2xl bg-zinc-900/40 border border-zinc-850 space-y-3 ${spendCategoryFilter === 'inventory' ? 'lg:col-span-2' : ''}`}>
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-850">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-black text-white uppercase tracking-wider">
                        Raw Inventory Purchases ({filteredIncomingInventory.length})
                      </span>
                    </div>
                    <span className="font-mono font-bold text-emerald-400 text-xs">
                      Total: ₹{totalInventorySpend.toLocaleString()}
                    </span>
                  </div>

                  {filteredIncomingInventory.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-6 text-center italic">No inventory purchases recorded in this period.</p>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {filteredIncomingInventory.map((item) => (
                        <div key={item.id} className="p-3 bg-zinc-950/70 hover:bg-zinc-950 rounded-xl border border-zinc-800/80 flex items-center justify-between text-xs transition">
                          <div>
                            <div className="font-bold text-white text-xs">{item.itemName}</div>
                            <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                              <span className="px-1.5 py-0.2 rounded bg-zinc-900 text-zinc-400">{item.categoryName}</span>
                              {item.unitSize && (
                                <span>• {item.unitSize} {item.unitType}</span>
                              )}
                              <span>• {item.dateStr}</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="font-mono font-black text-emerald-400 text-xs">₹{item.amount.toLocaleString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Right Column: Packaging Purchases */}
              {(spendCategoryFilter === 'all' || spendCategoryFilter === 'packaging') && (
                <div className={`p-4 rounded-2xl bg-zinc-900/40 border border-zinc-850 space-y-3 ${spendCategoryFilter === 'packaging' ? 'lg:col-span-2' : ''}`}>
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-850">
                    <div className="flex items-center gap-2">
                      <Boxes className="w-4 h-4 text-blue-400" />
                      <span className="text-xs font-black text-white uppercase tracking-wider">
                        Packaging Purchases ({filteredPackagingPurchases.length})
                      </span>
                    </div>
                    <span className="font-mono font-bold text-blue-400 text-xs">
                      Total: ₹{totalPackagingSpend.toLocaleString()}
                    </span>
                  </div>

                  {filteredPackagingPurchases.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-6 text-center italic">No packaging purchases recorded in this period.</p>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {filteredPackagingPurchases.map((pkg) => (
                        <div key={pkg.id} className="p-3 bg-zinc-950/70 hover:bg-zinc-950 rounded-xl border border-zinc-800/80 flex items-center justify-between text-xs transition">
                          <div>
                            <div className="font-bold text-white text-xs">{pkg.packagingItemName}</div>
                            <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                              <span>Unit: ₹{pkg.pricePerPiece}/pc</span>
                              {pkg.unitSize && (
                                <span>• {pkg.unitSize} units</span>
                              )}
                              <span>• {pkg.dateStr}</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="font-mono font-black text-blue-400 text-xs">₹{pkg.totalPrice.toLocaleString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>

        </div>
      )}

      {/* =========================================================================
          FEATURE 3: PREDICTIVE PROCUREMENT CALCULATIONS (NEXT 7 / 14 / 30 DAYS)
          ========================================================================= */}
      {(activeModuleTab === 'all' || activeModuleTab === 'forecast') && (
        <div className="bg-zinc-950 p-6 md:p-7 rounded-3xl border border-zinc-900 shadow-2xl space-y-6">
          
          {/* Header & Horizon Switcher */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <Package className="w-5 h-5 text-yellow-400" />
                  <span>Next 7 / 14 / 30 Days Procurement Calculator</span>
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                Calculates exact inventories (kg/L) & packaging (pieces) to purchase so you earn projected revenues without overbuying
              </p>
            </div>

            {/* Planning Horizon Segmented Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPlanningHorizonDays(7)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    planningHorizonDays === 7 ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Next 7 Days
                </button>
                <button
                  type="button"
                  onClick={() => setPlanningHorizonDays(14)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    planningHorizonDays === 14 ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Next 14 Days
                </button>
                <button
                  type="button"
                  onClick={() => setPlanningHorizonDays(30)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    planningHorizonDays === 30 ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Next 30 Days
                </button>
              </div>

              {/* Buffer */}
              <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-2xl border border-zinc-800 text-xs">
                <span className="text-[10px] text-zinc-500 font-bold px-2">Surge:</span>
                <button
                  type="button"
                  onClick={() => setSafetyBufferPercent(0)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    safetyBufferPercent === 0 ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  0%
                </button>
                <button
                  type="button"
                  onClick={() => setSafetyBufferPercent(15)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    safetyBufferPercent === 15 ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  +15%
                </button>
                <button
                  type="button"
                  onClick={() => setSafetyBufferPercent(30)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    safetyBufferPercent === 30 ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  +30%
                </button>
              </div>
            </div>
          </div>

          {/* Financial Projection KPI Banner */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-yellow-400/30 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-400 block">
                Total Capital to Purchase
              </span>
              <div className="text-2xl md:text-3xl font-black text-yellow-400 font-mono">
                ₹{grandTotalForecastInvestment.toLocaleString()}
              </div>
              <span className="text-[10px] text-zinc-400 block">
                Next {planningHorizonDays} days exact materials
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-850 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                Raw Inventories Budget
              </span>
              <div className="text-2xl md:text-3xl font-black text-white font-mono">
                ₹{totalForecastIngredientsBudget.toLocaleString()}
              </div>
              <span className="text-[10px] text-zinc-400 block">
                {ingredientProcurements.length} raw ingredients
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-850 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400 block">
                Packaging Budget
              </span>
              <div className="text-2xl md:text-3xl font-black text-white font-mono">
                ₹{totalForecastPackagingBudget.toLocaleString()}
              </div>
              <span className="text-[10px] text-zinc-400 block">
                {packagingProcurements.length} packaging items
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-emerald-500/30 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                Projected Profit Return
              </span>
              <div className="text-2xl md:text-3xl font-black text-emerald-400 font-mono">
                ₹{totalProjectedProfit.toLocaleString()}
              </div>
              <span className="text-[10px] text-zinc-400 block">
                On ₹{totalProjectedRevenue.toLocaleString()} gross sales
              </span>
            </div>
          </div>

          {/* View Switcher & Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setProcurementViewTab('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  procurementViewTab === 'all' ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Combined Procurement List
              </button>
              <button
                type="button"
                onClick={() => setProcurementViewTab('ingredients')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  procurementViewTab === 'ingredients' ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Inventories Only ({ingredientProcurements.length})
              </button>
              <button
                type="button"
                onClick={() => setProcurementViewTab('packaging')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  procurementViewTab === 'packaging' ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Packaging Only ({packagingProcurements.length})
              </button>
            </div>

            {/* Copy CTAs */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCreateProcurementOrder}
                className="px-4 py-2 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
              >
                {copiedAction === 'full' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAction === 'full' ? 'Order Copied!' : 'Copy Order'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyForWhatsApp}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-xl text-xs border border-zinc-800 transition flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                {copiedAction === 'whatsapp' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />}
                <span>WhatsApp Format</span>
              </button>
            </div>
          </div>

          {/* Tables of Materials to Purchase */}
          <div className="space-y-4">
            
            {/* 1. RAW INGREDIENTS TO PURCHASE */}
            {(procurementViewTab === 'all' || procurementViewTab === 'ingredients') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-300 pb-1 border-b border-zinc-900">
                  <span className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-emerald-400" />
                    <span>Raw Inventories to Purchase for Next {planningHorizonDays} Days</span>
                  </span>
                  <span className="text-emerald-400 font-mono">₹{totalForecastIngredientsBudget.toLocaleString()}</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-zinc-500 border-b border-zinc-900 text-[10px] uppercase">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Ingredient</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3 text-center bg-yellow-400/5 text-yellow-400 font-black">
                          Exact Volume to Buy
                        </th>
                        <th className="py-2.5 px-3 text-right">Est. Unit Rate</th>
                        <th className="py-2.5 px-3 text-right">Est. Cost</th>
                        <th className="py-2.5 px-3 text-center">Urgency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/80">
                      {ingredientProcurements.map((ing, idx) => (
                        <tr key={idx} className="hover:bg-zinc-900/40 transition">
                          <td className="py-3 px-3 font-mono text-zinc-500">{idx + 1}</td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-white text-xs">{ing.name}</div>
                            <div className="text-[10px] text-zinc-400 mt-0.5 line-clamp-1">Used in: {ing.usedInDishes.join(', ')}</div>
                          </td>
                          <td className="py-3 px-3 text-zinc-400">{ing.category}</td>
                          <td className="py-3 px-3 text-center bg-yellow-400/5">
                            <span className="px-2.5 py-1 rounded-lg bg-yellow-400/10 border border-yellow-400/30 font-black text-yellow-400 font-mono text-xs">
                              {ing.standardizedRecommendedDisplay}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-zinc-400">{ing.unitRateDisplay}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-white">₹{ing.estimatedCost.toLocaleString()}</td>
                          <td className="py-3 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              ing.urgency === 'URGENT' ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            }`}>
                              {ing.urgency}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 2. PACKAGING TO PURCHASE */}
            {(procurementViewTab === 'all' || procurementViewTab === 'packaging') && (
              <div className="space-y-2 pt-4">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-300 pb-1 border-b border-zinc-900">
                  <span className="flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-blue-400" />
                    <span>Packaging Materials to Purchase for Next {planningHorizonDays} Days</span>
                  </span>
                  <span className="text-blue-400 font-mono">₹{totalForecastPackagingBudget.toLocaleString()}</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-zinc-500 border-b border-zinc-900 text-[10px] uppercase">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Packaging Container</th>
                        <th className="py-2.5 px-3 text-center bg-yellow-400/5 text-yellow-400 font-black">
                          Exact Count to Buy
                        </th>
                        <th className="py-2.5 px-3 text-right">Cost Per Piece</th>
                        <th className="py-2.5 px-3 text-right">Est. Cost</th>
                        <th className="py-2.5 px-3 text-center">Urgency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/80">
                      {packagingProcurements.map((pkg, idx) => (
                        <tr key={idx} className="hover:bg-zinc-900/40 transition">
                          <td className="py-3 px-3 font-mono text-zinc-500">{idx + 1}</td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-white text-xs">{pkg.name}</div>
                            <div className="text-[10px] text-zinc-400 mt-0.5 line-clamp-1">Used in: {pkg.usedInDishes.join(', ')}</div>
                          </td>
                          <td className="py-3 px-3 text-center bg-yellow-400/5">
                            <span className="px-2.5 py-1 rounded-lg bg-yellow-400/10 border border-yellow-400/30 font-black text-yellow-400 font-mono text-xs">
                              {pkg.recommendedQty} {pkg.unitType}s
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-zinc-400">₹{pkg.unitCost}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-white">₹{pkg.estimatedCost.toLocaleString()}</td>
                          <td className="py-3 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              pkg.urgency === 'URGENT' ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            }`}>
                              {pkg.urgency}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>

        </div>
      )}

      {/* =========================================================================
          FEATURE 4: TARGET GOAL AMOUNT PLANNER & BASKET CALCULATOR
          ========================================================================= */}
      {(activeModuleTab === 'all' || activeModuleTab === 'goal') && (
        <div className="bg-zinc-950 p-6 md:p-7 rounded-3xl border border-zinc-900 shadow-2xl space-y-6">
          
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  <Target className="w-5 h-5 text-yellow-400" />
                  <span>Target Goal Amount & Progress Planner</span>
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                Set a financial goal to see remaining orders needed, or plan specific food items in quantity (1, 2, 3...) to reach it
              </p>
            </div>

            {/* Goal Type Toggle: Revenue vs Profit */}
            <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-2xl border border-zinc-800 text-xs">
              <button
                type="button"
                onClick={() => setTargetGoalType('revenue')}
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                  targetGoalType === 'revenue' ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Revenue Goal (Gross)
              </button>
              <button
                type="button"
                onClick={() => setTargetGoalType('profit')}
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                  targetGoalType === 'profit' ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Net Profit Goal
              </button>
            </div>
          </div>

          {/* Goal Input & Quick Preset Buttons */}
          <div className="p-5 bg-zinc-900/50 rounded-2xl border border-zinc-855 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-300 block uppercase tracking-wider">
                  Set Your Goal Amount (₹):
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-yellow-400" />
                    <input
                      type="number"
                      step={1000}
                      min={1000}
                      value={targetGoalAmount || ''}
                      onChange={(e) => setTargetGoalAmount(Math.max(0, parseInt(e.target.value) || 0))}
                      className="bg-zinc-950 pl-9 pr-4 py-2.5 rounded-xl border border-zinc-800 text-lg font-black text-white font-mono focus:outline-none focus:border-yellow-400/60 w-52"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[10000, 25000, 50000, 100000].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setTargetGoalAmount(val)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold font-mono transition cursor-pointer ${
                          targetGoalAmount === val
                            ? 'bg-yellow-400 text-black'
                            : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                        }`}
                      >
                        ₹{(val / 1000).toFixed(0)}k
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Progress Card */}
              <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800 flex items-center gap-5">
                <div>
                  <span className="text-[10px] text-zinc-400 font-bold uppercase block">Still Remaining to Finish</span>
                  <div className="text-xl font-black text-yellow-400 font-mono">
                    {remainingOrdersToFinish > 0 ? `~${remainingOrdersToFinish} orders needed` : '🎉 Goal Achieved!'}
                  </div>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    (Deficit: ₹{goalDeficit.toLocaleString()} @ Avg ₹{targetGoalType === 'revenue' ? avgOrderValue : avgOrderProfit}/order)
                  </span>
                </div>

                <div className="text-right pl-4 border-l border-zinc-850">
                  <span className="text-[10px] text-zinc-400 font-bold uppercase block">Progress</span>
                  <span className="text-xl font-black text-white font-mono">{goalProgressPct}%</span>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-3 bg-zinc-900 rounded-full overflow-hidden">
              <div
                style={{ width: `${goalProgressPct}%` }}
                className="h-full bg-gradient-to-r from-yellow-500 to-emerald-400 transition-all duration-500"
              />
            </div>
          </div>

          {/* INTERACTIVE CUSTOM FOOD ITEM BASKET PLANNER */}
          <div className="p-5 md:p-6 bg-zinc-900/30 rounded-2xl border border-zinc-850 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-850">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-yellow-400" />
                  <span>Custom Food Item Goal Basket</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Add specific dishes and portions (1, 2, 3...) to simulate goal attainment and calculate exact ingredient & packaging requirements
                </p>
              </div>

              {goalBasket.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearBasket}
                  className="px-3 py-1.5 bg-zinc-900 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 text-xs font-bold rounded-xl border border-zinc-800 transition cursor-pointer"
                >
                  Clear Basket
                </button>
              )}
            </div>

            {/* Add Dish Dropdown */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex-1">
                <select
                  value={selectedDishToAddId}
                  onChange={(e) => {
                    setSelectedDishToAddId(e.target.value);
                    if (e.target.value) handleAddDishToBasket(e.target.value);
                  }}
                  className="w-full bg-zinc-900 text-zinc-200 text-xs font-semibold py-3 px-4 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
                >
                  <option value="">+ Select a food item to add to your goal basket...</option>
                  {foodItems.map(dish => (
                    <option key={dish.id} value={dish.id} className="bg-zinc-900 text-white">
                      {dish.name} ({dish.foodType.toUpperCase()}) - ₹{dish.price || 0}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Basket Items List */}
            {goalBasket.length === 0 ? (
              <div className="py-10 text-center text-zinc-500 text-xs border border-dashed border-zinc-850 rounded-2xl space-y-2">
                <Utensils className="w-6 h-6 mx-auto text-zinc-600" />
                <p>No dishes added to your goal basket yet.</p>
                <p className="text-[11px] text-zinc-600">Select food items above to set target quantities (e.g. 5 portions, 10 portions) and preview required procurement!</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {goalBasket.map((item) => {
                  const itemTotalVal = targetGoalType === 'revenue'
                    ? item.unitPrice * item.quantity
                    : item.unitProfit * item.quantity;

                  return (
                    <div
                      key={item.foodItemId}
                      className="p-3.5 bg-zinc-950/80 rounded-2xl border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            item.foodType === 'veg' ? 'bg-emerald-400' : 'bg-rose-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="font-extrabold text-white text-xs block truncate">
                            {item.name}
                          </span>
                          <span className="text-[10px] text-zinc-400 font-mono block">
                            ₹{item.unitPrice} / portion (₹{item.unitProfit} profit)
                          </span>
                        </div>
                      </div>

                      {/* Quantity Stepper: 1, 2, 3... */}
                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                          <button
                            type="button"
                            onClick={() => handleUpdateBasketQty(item.foodItemId, -1)}
                            className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition cursor-pointer"
                            title="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => handleSetBasketQtyDirect(item.foodItemId, parseInt(e.target.value) || 1)}
                            className="w-12 bg-transparent text-center text-xs font-black text-yellow-400 font-mono focus:outline-none"
                          />

                          <button
                            type="button"
                            onClick={() => handleUpdateBasketQty(item.foodItemId, 1)}
                            className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition cursor-pointer"
                            title="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Quick increment buttons */}
                        <div className="hidden md:flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleUpdateBasketQty(item.foodItemId, 5)}
                            className="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-[10px] font-bold text-zinc-400 hover:text-white border border-zinc-800 cursor-pointer"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateBasketQty(item.foodItemId, 10)}
                            className="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-[10px] font-bold text-zinc-400 hover:text-white border border-zinc-800 cursor-pointer"
                          >
                            +10
                          </button>
                        </div>

                        {/* Contribution & Delete */}
                        <div className="text-right min-w-[70px]">
                          <span className="font-mono font-black text-white text-xs block">
                            ₹{itemTotalVal.toLocaleString()}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-mono">
                            {targetGoalType === 'revenue' ? 'Sales' : 'Profit'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveFromBasket(item.foodItemId)}
                          className="p-2 hover:bg-rose-500/20 text-zinc-500 hover:text-rose-400 rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Basket Financial Totals Bar */}
            {goalBasket.length > 0 && (
              <div className="p-4 bg-zinc-950 rounded-2xl border border-yellow-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-4 flex-wrap">
                  <div>
                    <span className="text-[10px] text-zinc-500 uppercase font-bold block">Basket Portions</span>
                    <span className="font-mono font-black text-white text-sm">{goalBasketTotals.totalQty} items</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 uppercase font-bold block">Basket Contribution</span>
                    <span className="font-mono font-black text-yellow-400 text-sm">₹{goalBasketTotals.totalTargetVal.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 uppercase font-bold block">Deficit to Goal</span>
                    <span className={`font-mono font-black text-sm ${goalBasketTotals.remainingToBasketGoal === 0 ? 'text-emerald-400' : 'text-zinc-300'}`}>
                      {goalBasketTotals.remainingToBasketGoal === 0 ? 'Goal Met!' : `₹${goalBasketTotals.remainingToBasketGoal.toLocaleString()} remaining`}
                    </span>
                  </div>
                </div>

                <span className="px-3 py-1 rounded-full bg-yellow-400/10 text-yellow-400 font-mono font-bold text-xs border border-yellow-400/30 shrink-0 self-start sm:self-center">
                  {goalBasketTotals.basketProgress}% of ₹{targetGoalAmount.toLocaleString()}
                </span>
              </div>
            )}

            {/* EXACT PROCUREMENT REQUIRED FOR THIS GOAL BASKET */}
            {goalBasket.length > 0 && (
              <div className="p-4 bg-zinc-950/90 rounded-2xl border border-zinc-800 space-y-3 pt-4">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-850">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-yellow-400" />
                    <span className="text-xs font-black text-white uppercase tracking-wider">
                      Procurement Shopping List for Goal Basket ({goalBasketTotals.totalQty} Portions)
                    </span>
                  </div>
                  <span className="font-mono font-bold text-yellow-400 text-xs">
                    Est. Capital: ₹{goalBasketBOM.totalProcurementCost.toLocaleString()}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Ingredients needed */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wide block">
                      Raw Ingredients Needed (₹{goalBasketBOM.totalIngCost.toLocaleString()}):
                    </span>
                    {goalBasketBOM.ingredients.length === 0 ? (
                      <p className="text-[11px] text-zinc-500 italic">No ingredients configured for these items.</p>
                    ) : (
                      <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                        {goalBasketBOM.ingredients.map((ing, iIdx) => (
                          <div key={iIdx} className="p-2 rounded-xl bg-zinc-900/60 flex items-center justify-between text-[11px]">
                            <span className="text-zinc-200 font-medium">{ing.name}</span>
                            <div className="text-right">
                              <span className="font-mono font-bold text-yellow-400">{ing.displayVolume}</span>
                              <span className="text-zinc-500 text-[10px] ml-1.5 font-mono">₹{ing.totalCost.toLocaleString()}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Packaging needed */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-blue-400 uppercase tracking-wide block">
                      Packaging Needed (₹{goalBasketBOM.totalPkgCost.toLocaleString()}):
                    </span>
                    {goalBasketBOM.packagings.length === 0 ? (
                      <p className="text-[11px] text-zinc-500 italic">No packaging configured for these items.</p>
                    ) : (
                      <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                        {goalBasketBOM.packagings.map((pkg, pIdx) => (
                          <div key={pIdx} className="p-2 rounded-xl bg-zinc-900/60 flex items-center justify-between text-[11px]">
                            <span className="text-zinc-200 font-medium">{pkg.name}</span>
                            <div className="text-right">
                              <span className="font-mono font-bold text-blue-400">{pkg.displayQty}</span>
                              <span className="text-zinc-500 text-[10px] ml-1.5 font-mono">₹{pkg.totalCost.toLocaleString()}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

              </div>
            )}

          </div>

        </div>
      )}

      {/* =========================================================================
          FOOD ITEM DETAILS MODAL (BOM INSPECTOR)
          ========================================================================= */}
      {selectedFoodForModal && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-7 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-zinc-900">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      selectedFoodForModal.foodType === 'veg'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}
                  >
                    {selectedFoodForModal.foodType}
                  </span>
                  <span className="text-[10px] text-zinc-400 font-bold uppercase">
                    Recipe Decomposition
                  </span>
                </div>
                <h3 className="text-lg font-black text-white">
                  {selectedFoodForModal.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedFoodForModal(null)}
                className="p-2 bg-zinc-900 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-white cursor-pointer transition border border-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-850 space-y-0.5">
                <span className="text-[10px] text-zinc-400 block font-semibold uppercase">Units Sold</span>
                <span className="font-extrabold text-white font-mono">{selectedFoodForModal.unitsSold} orders</span>
              </div>
              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-850 space-y-0.5">
                <span className="text-[10px] text-zinc-400 block font-semibold uppercase">Daily Velocity</span>
                <span className="font-extrabold text-yellow-400 font-mono">{selectedFoodForModal.dailyVelocity} /day</span>
              </div>
              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-850 space-y-0.5">
                <span className="text-[10px] text-zinc-400 block font-semibold uppercase">Net Profit</span>
                <span className="font-extrabold text-emerald-400 font-mono">₹{selectedFoodForModal.totalProfit.toLocaleString()}</span>
              </div>
            </div>

            {/* Ingredients Breakdown */}
            <div className="space-y-1.5 pt-1">
              <span className="text-xs font-bold text-zinc-300 block uppercase tracking-wider">
                Required Raw Materials ({selectedFoodForModal.rawIngredients.length})
              </span>
              {selectedFoodForModal.rawIngredients.length === 0 ? (
                <p className="text-xs text-zinc-500 italic">No linked ingredients in recipe.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {selectedFoodForModal.rawIngredients.map((ing: any, iIdx: number) => {
                    const rawSize = typeof ing.unitSize === 'number' ? ing.unitSize : (parseFloat(ing.volume || ing.unitSize) || 0);
                    const totalVol = rawSize * (selectedFoodForModal.unitsSold || 1);
                    const portionDisplay = formatMaterialVolume(rawSize, ing.unitType || ing.unit);
                    const totalVolDisplay = formatMaterialVolume(totalVol, ing.unitType || ing.unit);

                    return (
                      <div key={iIdx} className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/50 border border-zinc-850 text-xs">
                        <div>
                          <span className="font-bold text-white block">{ing.itemName || ing.name}</span>
                          <span className="text-[10px] text-zinc-400 block mt-0.5">Portion: {portionDisplay}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-black text-yellow-400 font-mono text-xs block">{totalVolDisplay}</span>
                          <span className="text-[10px] text-zinc-500 block font-mono">for {selectedFoodForModal.unitsSold} orders</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Packaging Breakdown */}
            <div className="space-y-1.5 pt-1">
              <span className="text-xs font-bold text-zinc-300 block uppercase tracking-wider">
                Required Packaging ({selectedFoodForModal.rawPackagings.length})
              </span>
              {selectedFoodForModal.rawPackagings.length === 0 ? (
                <p className="text-xs text-zinc-500 italic">No packaging materials linked to this item.</p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {selectedFoodForModal.rawPackagings.map((pkg: any, pIdx: number) => {
                    const rawQty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity) || 1);
                    const totalQty = Math.round(rawQty * (selectedFoodForModal.unitsSold || 1));

                    return (
                      <div key={pIdx} className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/50 border border-zinc-850 text-xs">
                        <div>
                          <span className="font-bold text-white block">{pkg.packagingItemName || pkg.name}</span>
                          <span className="text-[10px] text-zinc-400 block mt-0.5">{rawQty} per order</span>
                        </div>
                        <div className="text-right">
                          <span className="font-black text-blue-400 font-mono text-xs block">{totalQty} units</span>
                          <span className="text-[10px] text-zinc-500 block font-mono">for {selectedFoodForModal.unitsSold} orders</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedFoodForModal(null)}
                className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-xl text-xs transition cursor-pointer border border-zinc-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default InvestMore;
