import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  Calendar,
  Search,
  ChevronDown,
  Eye,
  EyeOff,
  RefreshCw,
  Activity,
  Tag,
  Clock,
  Sparkles
} from 'lucide-react';
import { matchesDayOfWeek, DAY_FILTER_OPTIONS } from './Reporting';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// ==========================================
// TYPE DEFINITIONS
// ==========================================

export interface FoodVariant {
  id?: number | string;
  name?: string;
  variantName?: string;
  price?: number | string;
  ingredients?: any[];
  packagings?: any[];
  linkedRecipes?: any[];
  packagingCost?: number;
  channelPrices?: any[];
}

export interface FoodItem {
  id: number;
  name: string;
  foodType?: 'veg' | 'non-veg' | 'egg' | string;
  price?: number | string;
  linkedIngredients?: any[];
  linkedPackagings?: any[];
  linkedRecipes?: any[];
  variants?: FoodVariant[];
  conditions?: { name: string; percentage: number }[];
  channelPrices?: any[];
  categoryNames?: string[];
  imageUrl?: string;
}

export interface OrderItemDto {
  id?: number;
  foodItemId: number;
  foodItemName: string;
  variantId?: number;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  profitAmount?: number;
  foodType?: string;
}

export interface Order {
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
  updatedAt?: string;
  items?: OrderItemDto[];
}

export interface FoodPerformanceTabProps {
  orders: Order[];
  foodItems: FoodItem[];
  availablePlatforms: string[];
  deliveryAppsList?: Array<{ id: number; name: string; commission: number }>;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export interface PerformancePoint {
  key: string;
  label: string;
  fullDateStr: string;
  timestamp: number;
  platesSold: number;
  sales: number;
  kitchenRevenue: number;
  expenses: number;
  profit: number;
  orderCount: number;
}

export interface DishBreakdownItem {
  id: number;
  name: string;
  foodType: string;
  plates: number;
  sales: number;
  kitchenRevenue: number;
  expenses: number;
  profit: number;
  marginPct: number;
}

// Currency formatters
const formatINR = (val: number): string => {
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
};

const safeLower = (val: any): string => {
  if (typeof val === 'string') return val.trim().toLowerCase();
  if (val !== null && val !== undefined) return String(val).trim().toLowerCase();
  return '';
};

const getItemCategories = (rawItem?: FoodItem): string[] => {
  if (!rawItem) return [];
  const result: string[] = [];
  if (Array.isArray(rawItem.categoryNames)) {
    rawItem.categoryNames.forEach((c) => {
      if (c && typeof c === 'string' && c.trim()) result.push(c.trim());
    });
  }
  if (Array.isArray((rawItem as any).categories)) {
    (rawItem as any).categories.forEach((c: any) => {
      const name = c?.name || c?.categoryName;
      if (name && typeof name === 'string' && name.trim()) result.push(name.trim());
    });
  }
  if (typeof (rawItem as any).categoryName === 'string' && (rawItem as any).categoryName.trim()) {
    result.push((rawItem as any).categoryName.trim());
  }
  if (typeof (rawItem as any).category === 'string' && (rawItem as any).category.trim()) {
    result.push((rawItem as any).category.trim());
  }
  return Array.from(new Set(result));
};

// ==========================================
// FOOD PERFORMANCE TAB COMPONENT
// ==========================================
export const FoodPerformanceTab: React.FC<FoodPerformanceTabProps> = ({
  orders,
  foodItems,
  availablePlatforms,
  deliveryAppsList = [],
  onRefresh,
  isLoading = false
}) => {
  // 1. Compile exhaustive food items list (from catalog + historical orders)
  const allAvailableItems = useMemo(() => {
    const map = new Map<
      string,
      {
        id: number;
        name: string;
        foodType?: string;
        basePrice?: number;
        categories: string[];
        rawItem?: FoodItem;
      }
    >();

    // Catalog items
    foodItems.forEach((item) => {
      const key = safeLower(item.name);
      if (!key) return;
      map.set(key, {
        id: item.id,
        name: item.name,
        foodType: item.foodType,
        basePrice: typeof item.price === 'number' ? item.price : parseFloat(String(item.price || 0)) || 0,
        categories: getItemCategories(item),
        rawItem: item
      });
    });

    // Orders fallback if item not in catalog
    orders.forEach((o) => {
      (o.items || []).forEach((it) => {
        const key = safeLower(it.foodItemName);
        if (!key) return;
        if (!map.has(key)) {
          map.set(key, {
            id: it.foodItemId || 0,
            name: it.foodItemName,
            foodType: it.foodType,
            basePrice: it.unitPrice || 0,
            categories: []
          });
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [foodItems, orders]);

  // 2. Extract All Unique Categories
  const availableCategories = useMemo(() => {
    const catSet = new Set<string>();
    allAvailableItems.forEach((it) => {
      it.categories.forEach((c) => catSet.add(c));
    });
    return Array.from(catSet).sort((a, b) => a.localeCompare(b));
  }, [allAvailableItems]);

  // Selected Category ('ALL' or category name)
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Items filtered by the selected category
  const categoryFilteredItems = useMemo(() => {
    if (selectedCategory === 'ALL') {
      return allAvailableItems;
    }
    const catLower = safeLower(selectedCategory);
    return allAvailableItems.filter((it) =>
      it.categories.some((c) => safeLower(c) === catLower)
    );
  }, [allAvailableItems, selectedCategory]);

  // Selected Food Item State: 'ALL' means all items in current category; or specific dish name
  const [selectedItemName, setSelectedItemName] = useState<string>('ALL');
  const [itemSearchQuery, setItemSearchQuery] = useState<string>('');
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState<boolean>(false);

  // Is "All Items" currently selected?
  const isAllItemsMode = selectedItemName === 'ALL' || selectedItemName === '';

  // Active item object when a specific food item is selected
  const activeItemObj = useMemo(() => {
    if (isAllItemsMode) return null;
    return (
      allAvailableItems.find((it) => safeLower(it.name) === safeLower(selectedItemName)) || null
    );
  }, [allAvailableItems, selectedItemName, isAllItemsMode]);

  // Set of scoped item names when in "All Items" mode
  const scopedItemsMap = useMemo(() => {
    const map = new Map<string, { id: number; name: string; foodType?: string; rawItem?: FoodItem }>();
    categoryFilteredItems.forEach((it) => {
      map.set(safeLower(it.name), it);
    });
    return map;
  }, [categoryFilteredItems]);

  // Variants list for the selected single item
  const availableVariants = useMemo(() => {
    if (!activeItemObj) return [];

    const list: Array<{ id: string | number; name: string; price?: number }> = [];
    const seen = new Set<string>();

    // From catalog rawItem
    if (activeItemObj.rawItem?.variants && Array.isArray(activeItemObj.rawItem.variants)) {
      activeItemObj.rawItem.variants.forEach((v) => {
        const vName = v.variantName || v.name;
        if (vName && !seen.has(safeLower(vName))) {
          seen.add(safeLower(vName));
          const p = typeof v.price === 'number' ? v.price : parseFloat(String(v.price || 0)) || undefined;
          list.push({ id: v.id || vName, name: vName, price: p });
        }
      });
    }

    // Also check past orders for this dish
    orders.forEach((o) => {
      (o.items || []).forEach((it) => {
        if (
          (it.foodItemId && it.foodItemId === activeItemObj.id) ||
          safeLower(it.foodItemName) === safeLower(activeItemObj.name)
        ) {
          const vName = it.variantName;
          if (vName && !seen.has(safeLower(vName))) {
            seen.add(safeLower(vName));
            list.push({ id: it.variantId || vName, name: vName, price: it.unitPrice });
          }
        }
      });
    });

    return list;
  }, [activeItemObj, orders]);

  // Selected Variant ('ALL' or specific variant name)
  const [selectedVariant, setSelectedVariant] = useState<string>('ALL');

  // Selected Year, Month, Day Filters
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [selectedDay, setSelectedDay] = useState<string>('ALL');

  // Extract available years from orders
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          yearSet.add(d.getFullYear());
        }
      }
    });
    const arr = Array.from(yearSet).sort((a, b) => b - a);
    return arr.length > 0 ? arr : [new Date().getFullYear()];
  }, [orders]);

  // Extract available months for the selected year
  const availableMonths = useMemo(() => {
    const monthSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (selectedYear === 'ALL' || d.getFullYear() === Number(selectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(monthSet).sort((a, b) => a - b);
  }, [orders, selectedYear]);

  // Time Filters ('all' | 'this_month' | 'last_month' | 'this_week' | 'last_week' | 'today' | 'yesterday' | 'custom')
  const [timeFilter, setTimeFilter] = useState<
    'all' | 'this_month' | 'last_month' | 'this_week' | 'last_week' | 'today' | 'yesterday' | 'custom'
  >('all');

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const monthAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [customFromDate, setCustomFromDate] = useState<string>(monthAgoStr);
  const [customToDate, setCustomToDate] = useState<string>(todayStr);

  // Platform Filter
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');

  // Multi-Line Visibility Toggles
  const [showSales, setShowSales] = useState<boolean>(true);
  const [showKitchenRevenue, setShowKitchenRevenue] = useState<boolean>(true);
  const [showExpenses, setShowExpenses] = useState<boolean>(true);
  const [showProfit, setShowProfit] = useState<boolean>(true);

  // Hover state on SVG chart
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);

  // Date range resolution
  const resolvedDateRange = useMemo(() => {
    const now = new Date();

    if (timeFilter === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return { start, end, label: 'Today' };
    }

    if (timeFilter === 'yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const start = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 0, 0, 0, 0);
      const end = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 23, 59, 59, 999);
      return { start, end, label: 'Yesterday' };
    }

    if (timeFilter === 'this_week') {
      const start = new Date(now);
      const day = start.getDay();
      const diff = (day === 0 ? -6 : 1) - day;
      start.setDate(start.getDate() + diff);
      start.setHours(0, 0, 0, 0);

      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      return { start, end, label: 'This Week' };
    }

    if (timeFilter === 'last_week') {
      const start = new Date(now);
      const day = start.getDay();
      const diff = (day === 0 ? -6 : 1) - day - 7;
      start.setDate(start.getDate() + diff);
      start.setHours(0, 0, 0, 0);

      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      return { start, end, label: 'Last Week' };
    }

    if (timeFilter === 'this_month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end, label: 'This Month' };
    }

    if (timeFilter === 'last_month') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { start, end, label: 'Last Month' };
    }

    if (timeFilter === 'custom') {
      const start = customFromDate ? new Date(`${customFromDate}T00:00:00`) : new Date(0);
      const end = customToDate ? new Date(`${customToDate}T23:59:59.999`) : new Date();
      return { start, end, label: `${customFromDate} to ${customToDate}` };
    }

    // 'all'
    return { start: new Date(0), end: new Date(8640000000000000), label: 'All Time' };
  }, [timeFilter, customFromDate, customToDate]);

  // ==========================================
  // CORE CALCULATION: TIME-SERIES & TOTALS
  // ==========================================
  const performanceData = useMemo(() => {
    // If specific item selected but not found
    if (!isAllItemsMode && !activeItemObj) {
      return {
        points: [] as PerformancePoint[],
        totals: {
          platesSold: 0,
          sales: 0,
          kitchenRevenue: 0,
          expenses: 0,
          profit: 0,
          marginPct: 0,
          avgSellingPrice: 0,
          orderCount: 0
        },
        dishBreakdown: [] as DishBreakdownItem[],
        variantBreakdown: [] as any[],
        platformBreakdown: {} as Record<string, { plates: number; sales: number; profit: number }>
      };
    }

    const { start, end } = resolvedDateRange;
    const targetFood = activeItemObj?.rawItem;

    // Filter matching order lines
    const matchedOrderLines: Array<{
      orderDate: Date;
      dateKey: string;
      platform: string;
      dishName: string;
      variantName: string;
      qty: number;
      sales: number;
      kitchenRevenue: number;
      expenses: number;
      profit: number;
    }> = [];

    const varMap: Record<string, { plates: number; sales: number; kitchenRevenue: number; expenses: number; profit: number }> = {};
    const dishMap: Record<string, { id: number; name: string; foodType: string; plates: number; sales: number; kitchenRevenue: number; expenses: number; profit: number }> = {};
    const platMap: Record<string, { plates: number; sales: number; profit: number }> = {};

    orders.forEach((o) => {
      if (o.status === 'CANCELLED' || o.status === 'VOID') return;
      const oDate = new Date(o.createdAt);
      if (isNaN(oDate.getTime())) return;
      if (oDate < start || oDate > end) return;

      // Filter Day of Week
      if (!matchesDayOfWeek(oDate, selectedDay)) return;

      // Filter Year and Month if specified
      if (timeFilter === 'all') {
        if (selectedYear !== 'ALL' && oDate.getFullYear() !== Number(selectedYear)) return;
        if (selectedMonth !== 'ALL' && oDate.getMonth() !== Number(selectedMonth)) return;
      }

      const oMode = safeLower(o.orderMode);
      if (selectedPlatform !== 'ALL' && oMode !== safeLower(selectedPlatform)) {
        return;
      }

      // Find delivery app commission
      const app = deliveryAppsList.find((a) => safeLower(a.name) === oMode);
      const commPct = app ? Number(app.commission) || 0 : 0;

      (o.items || []).forEach((it) => {
        const itFoodName = it.foodItemName || '';
        const itFoodKey = safeLower(itFoodName);

        let effectiveRawItem: FoodItem | undefined = targetFood;
        let isMatch = false;

        if (isAllItemsMode) {
          // Check if this item is in the scoped category items
          if (scopedItemsMap.has(itFoodKey)) {
            isMatch = true;
            effectiveRawItem = scopedItemsMap.get(itFoodKey)?.rawItem;
          }
        } else {
          // Specific item match
          isMatch = Boolean(
            (it.foodItemId && activeItemObj && it.foodItemId === activeItemObj.id) ||
            (activeItemObj && itFoodKey === safeLower(activeItemObj.name))
          );
        }

        if (!isMatch) return;

        // Match variant if single item and specified
        const itVarName = it.variantName || 'Standard / Base';
        if (!isAllItemsMode && selectedVariant !== 'ALL' && safeLower(itVarName) !== safeLower(selectedVariant)) {
          return;
        }

        const qty = Number(it.quantity) || 1;
        const lineSales = typeof it.totalPrice === 'number' && it.totalPrice > 0
          ? it.totalPrice
          : ((Number(it.unitPrice) || 0) * qty);

        const commAmount = lineSales * (commPct / 100);
        const lineKitchenRevenue = Math.max(0, Math.round((lineSales - commAmount) * 100) / 100);

        // Find linked recipe ingredients / packaging for expenses
        let matchedVariant: any = null;
        if (effectiveRawItem?.variants && Array.isArray(effectiveRawItem.variants)) {
          matchedVariant = effectiveRawItem.variants.find(
            (v) => safeLower(v.variantName || v.name) === safeLower(itVarName) || (it.variantId && v.id === it.variantId)
          );
        }

        const rawIngs = matchedVariant?.ingredients || effectiveRawItem?.linkedIngredients || [];
        const rawPkgs = matchedVariant?.packagings || effectiveRawItem?.linkedPackagings || [];

        let unitIngCost = 0;
        rawIngs.forEach((ing: any) => {
          const c = typeof ing?.amount === 'number' ? ing.amount : (parseFloat(ing?.amount || ing?.cost) || 0);
          unitIngCost += c;
        });

        let unitPkgCost = 0;
        rawPkgs.forEach((pkg: any) => {
          const c = typeof pkg?.cost === 'number' ? pkg.cost : (parseFloat(pkg?.cost) || 0);
          unitPkgCost += c;
        });
        if (unitPkgCost === 0 && matchedVariant?.packagingCost) {
          unitPkgCost = Number(matchedVariant.packagingCost) || 0;
        }

        const condPercent = (effectiveRawItem?.conditions || []).reduce((sum, c) => sum + (Number(c?.percentage) || 0), 0);
        const condCost = (unitIngCost + unitPkgCost) * (condPercent / 100);

        let unitTotalCost = unitIngCost + unitPkgCost + condCost;
        let lineExpenses = Math.round(unitTotalCost * qty * 100) / 100;

        // Fallback if recipe BOM not linked in DB
        if (lineExpenses === 0) {
          if (typeof it.profitAmount === 'number' && it.profitAmount > 0) {
            lineExpenses = Math.max(0, Math.round((lineKitchenRevenue - it.profitAmount) * 100) / 100);
          } else {
            lineExpenses = Math.round(lineKitchenRevenue * 0.4 * 100) / 100;
          }
        }

        let lineProfit = 0;
        if (typeof it.profitAmount === 'number' && it.profitAmount !== null && it.profitAmount > 0) {
          lineProfit = Math.round(it.profitAmount * 100) / 100;
        } else {
          lineProfit = Math.round((lineKitchenRevenue - lineExpenses) * 100) / 100;
        }

        const y = oDate.getFullYear();
        const m = String(oDate.getMonth() + 1).padStart(2, '0');
        const d = String(oDate.getDate()).padStart(2, '0');
        const dateKey = `${y}-${m}-${d}`;

        matchedOrderLines.push({
          orderDate: oDate,
          dateKey,
          platform: o.orderMode || 'Direct',
          dishName: itFoodName,
          variantName: itVarName,
          qty,
          sales: lineSales,
          kitchenRevenue: lineKitchenRevenue,
          expenses: lineExpenses,
          profit: lineProfit
        });

        // Variant aggregation (when single dish)
        if (!varMap[itVarName]) {
          varMap[itVarName] = { plates: 0, sales: 0, kitchenRevenue: 0, expenses: 0, profit: 0 };
        }
        varMap[itVarName].plates += qty;
        varMap[itVarName].sales += lineSales;
        varMap[itVarName].kitchenRevenue += lineKitchenRevenue;
        varMap[itVarName].expenses += lineExpenses;
        varMap[itVarName].profit += lineProfit;

        // Dish aggregation (when all items mode)
        const dishKey = itFoodKey || 'unknown';
        const effectiveFoodType = it.foodType || effectiveRawItem?.foodType || 'non-veg';
        if (!dishMap[dishKey]) {
          dishMap[dishKey] = {
            id: it.foodItemId || effectiveRawItem?.id || 0,
            name: itFoodName,
            foodType: effectiveFoodType,
            plates: 0,
            sales: 0,
            kitchenRevenue: 0,
            expenses: 0,
            profit: 0
          };
        }
        dishMap[dishKey].plates += qty;
        dishMap[dishKey].sales += lineSales;
        dishMap[dishKey].kitchenRevenue += lineKitchenRevenue;
        dishMap[dishKey].expenses += lineExpenses;
        dishMap[dishKey].profit += lineProfit;

        // Platform aggregation
        const platName = o.orderMode || 'Direct';
        if (!platMap[platName]) {
          platMap[platName] = { plates: 0, sales: 0, profit: 0 };
        }
        platMap[platName].plates += qty;
        platMap[platName].sales += lineSales;
        platMap[platName].profit += lineProfit;
      });
    });

    // Determine Grouping Strategy for Time Series Line Graph
    const timeSpanDays = Math.max(1, (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    let bucketType: 'day' | 'week' | 'month' = 'day';

    if (timeSpanDays > 90) {
      bucketType = 'month';
    } else if (timeSpanDays > 31) {
      bucketType = 'week';
    }

    // Aggregate into Points
    const pointsMap = new Map<string, PerformancePoint>();

    matchedOrderLines.forEach((ol) => {
      let bKey = '';
      let bLabel = '';
      let bFull = '';
      let bTs = ol.orderDate.getTime();

      const y = ol.orderDate.getFullYear();
      const m = ol.orderDate.getMonth() + 1;
      const d = ol.orderDate.getDate();

      if (bucketType === 'month') {
        bKey = `${y}-${String(m).padStart(2, '0')}`;
        bLabel = ol.orderDate.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        bFull = ol.orderDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        bTs = new Date(y, m - 1, 1).getTime();
      } else if (bucketType === 'week') {
        const startOfYear = new Date(y, 0, 1);
        const pastDays = Math.floor((ol.orderDate.getTime() - startOfYear.getTime()) / 86400000);
        const weekNum = Math.ceil((pastDays + startOfYear.getDay() + 1) / 7);
        bKey = `${y}-W${weekNum}`;
        bLabel = `Wk ${weekNum}`;
        bFull = `Week ${weekNum}, ${y}`;
        bTs = ol.orderDate.getTime();
      } else {
        bKey = ol.dateKey;
        bLabel = `${d} ${ol.orderDate.toLocaleDateString('en-IN', { month: 'short' })}`;
        bFull = ol.orderDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        bTs = new Date(y, m - 1, d).getTime();
      }

      if (!pointsMap.has(bKey)) {
        pointsMap.set(bKey, {
          key: bKey,
          label: bLabel,
          fullDateStr: bFull,
          timestamp: bTs,
          platesSold: 0,
          sales: 0,
          kitchenRevenue: 0,
          expenses: 0,
          profit: 0,
          orderCount: 0
        });
      }

      const p = pointsMap.get(bKey)!;
      p.platesSold += ol.qty;
      p.sales += ol.sales;
      p.kitchenRevenue += ol.kitchenRevenue;
      p.expenses += ol.expenses;
      p.profit += ol.profit;
      p.orderCount += 1;
    });

    // Chronologically sort points
    const points = Array.from(pointsMap.values()).sort((a, b) => a.timestamp - b.timestamp);

    // Compute Overall Totals
    let totalPlates = 0;
    let totalSales = 0;
    let totalKitchenRevenue = 0;
    let totalExpenses = 0;
    let totalProfit = 0;
    let totalOrders = 0;

    matchedOrderLines.forEach((ol) => {
      totalPlates += ol.qty;
      totalSales += ol.sales;
      totalKitchenRevenue += ol.kitchenRevenue;
      totalExpenses += ol.expenses;
      totalProfit += ol.profit;
      totalOrders += 1;
    });

    const marginPct = totalSales > 0 ? Math.round((totalProfit / totalSales) * 100) : 0;
    const avgSellingPrice = totalPlates > 0 ? Math.round(totalSales / totalPlates) : 0;

    // Convert variant breakdown
    const variantBreakdown = Object.entries(varMap).map(([name, data]) => ({
      name,
      plates: data.plates,
      sales: Math.round(data.sales),
      kitchenRevenue: Math.round(data.kitchenRevenue),
      expenses: Math.round(data.expenses),
      profit: Math.round(data.profit),
      marginPct: data.sales > 0 ? Math.round((data.profit / data.sales) * 100) : 0
    })).sort((a, b) => b.plates - a.plates);

    // Convert dish breakdown (when all items mode)
    const dishBreakdown: DishBreakdownItem[] = Object.values(dishMap).map((d) => ({
      id: d.id,
      name: d.name,
      foodType: d.foodType,
      plates: d.plates,
      sales: Math.round(d.sales),
      kitchenRevenue: Math.round(d.kitchenRevenue),
      expenses: Math.round(d.expenses),
      profit: Math.round(d.profit),
      marginPct: d.sales > 0 ? Math.round((d.profit / d.sales) * 100) : 0
    })).sort((a, b) => b.sales - a.sales);

    return {
      points,
      totals: {
        platesSold: totalPlates,
        sales: Math.round(totalSales),
        kitchenRevenue: Math.round(totalKitchenRevenue),
        expenses: Math.round(totalExpenses),
        profit: Math.round(totalProfit),
        marginPct,
        avgSellingPrice,
        orderCount: totalOrders
      },
      dishBreakdown,
      variantBreakdown,
      platformBreakdown: platMap
    };
  }, [
    orders,
    activeItemObj,
    isAllItemsMode,
    scopedItemsMap,
    selectedVariant,
    resolvedDateRange,
    selectedPlatform,
    deliveryAppsList,
    selectedYear,
    selectedMonth,
    selectedDay,
    timeFilter
  ]);

  // SVG Chart Geometry Constants
  const svgW = 1000;
  const svgH = 380;
  const padLeft = 70;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 45;

  const chartW = svgW - padLeft - padRight;
  const chartH = svgH - padTop - padBottom;

  const points = performanceData.points;

  // Maximum and Minimum values across the 4 lines
  const { minVal, chartRange } = useMemo(() => {
    if (points.length === 0) return { minVal: 0, chartRange: 1000 };

    let highest = 0;
    let lowest = 0;

    points.forEach((p) => {
      highest = Math.max(highest, p.sales, p.kitchenRevenue, p.expenses, p.profit);
      lowest = Math.min(lowest, p.profit, p.kitchenRevenue);
    });

    // Provide headroom
    const ceiling = Math.max(Math.ceil((highest * 1.15) / 100) * 100, 500);
    const floor = lowest < 0 ? Math.floor((lowest * 1.1) / 100) * 100 : 0;
    const range = ceiling - floor || 1;

    return { minVal: floor, chartRange: range };
  }, [points]);

  const getCoord = (idx: number, val: number) => {
    const x = padLeft + (idx / Math.max(points.length - 1, 1)) * chartW;
    const y = padTop + chartH - ((val - minVal) / chartRange) * chartH;
    return { x, y };
  };

  // Smooth Bezier Curve generator
  const buildSmoothPath = (pts: { x: number; y: number }[]): string => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y} L ${pts[0].x + 1} ${pts[0].y}`;

    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return d;
  };

  // Pre-calculated coordinates for the 4 lines
  const salesPoints = useMemo(() => points.map((p, i) => getCoord(i, p.sales)), [points, minVal, chartRange]);
  const kitchenPoints = useMemo(() => points.map((p, i) => getCoord(i, p.kitchenRevenue)), [points, minVal, chartRange]);
  const expensesPoints = useMemo(() => points.map((p, i) => getCoord(i, p.expenses)), [points, minVal, chartRange]);
  const profitPoints = useMemo(() => points.map((p, i) => getCoord(i, p.profit)), [points, minVal, chartRange]);

  const salesPath = useMemo(() => buildSmoothPath(salesPoints), [salesPoints]);
  const kitchenPath = useMemo(() => buildSmoothPath(kitchenPoints), [kitchenPoints]);
  const expensesPath = useMemo(() => buildSmoothPath(expensesPoints), [expensesPoints]);
  const profitPath = useMemo(() => buildSmoothPath(profitPoints), [profitPoints]);

  // Y-axis grid ticks (5 steps)
  const yTicks = useMemo(() => {
    const ticks: { val: number; y: number }[] = [];
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const v = minVal + (chartRange / steps) * i;
      const y = padTop + chartH - (i / steps) * chartH;
      ticks.push({ val: Math.round(v), y });
    }
    return ticks;
  }, [minVal, chartRange]);

  // Food type styling helper
  const getFoodTypeBadge = (foodType?: string) => {
    const t = safeLower(foodType);
    if (t === 'veg') {
      return {
        label: 'VEG',
        dotColor: 'bg-emerald-500',
        textColor: 'text-emerald-400',
        borderColor: 'border-emerald-500/40',
        bgColor: 'bg-emerald-950/30'
      };
    }
    if (t === 'egg') {
      return {
        label: 'EGG',
        dotColor: 'bg-amber-500',
        textColor: 'text-amber-400',
        borderColor: 'border-amber-500/40',
        bgColor: 'bg-amber-950/30'
      };
    }
    return {
      label: 'NON-VEG',
      dotColor: 'bg-rose-500',
      textColor: 'text-rose-400',
      borderColor: 'border-rose-500/40',
      bgColor: 'bg-rose-950/30'
    };
  };

  const itemBadge = getFoodTypeBadge(activeItemObj?.foodType);

  // Active Display Name for Header
  const activeHeaderTitle = isAllItemsMode
    ? (selectedCategory === 'ALL' ? 'All Food Items (Overall Menu)' : `All Items in ${selectedCategory}`)
    : selectedItemName;

  return (
    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-4 md:p-6 shadow-2xl space-y-6 text-zinc-100">
      {/* =========================================================================
          HEADER & FILTERS SECTION
          ========================================================================= */}
      <div className="space-y-4 pb-5 border-b border-zinc-900">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-yellow-400/10 border border-yellow-400/20 text-yellow-400">
                <Activity className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2">
                  <span>{activeHeaderTitle}</span>
                  {isAllItemsMode ? (
                    <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border border-yellow-400/30 bg-yellow-400/10 text-yellow-300">
                      Category: {selectedCategory === 'ALL' ? 'All Categories' : selectedCategory} ({categoryFilteredItems.length} Dishes)
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${itemBadge.borderColor} ${itemBadge.bgColor} ${itemBadge.textColor} flex items-center gap-1`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${itemBadge.dotColor}`} />
                      <span>{itemBadge.label}</span>
                    </span>
                  )}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Performance tracking across Sales, Kitchen Revenue, Material Expenses, and Net Profit on a unified multi-line graph.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-yellow-400' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
          </div>
        </div>

        {/* =========================================================================
            FILTERS GRID
            ========================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          
          {/* 1. Category Selector (FIRST) */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Category:
            </label>
            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(e) => {
                  const newCat = e.target.value;
                  setSelectedCategory(newCat);
                  // If current item is not in new category, reset to 'ALL'
                  if (selectedItemName !== 'ALL') {
                    const itemStillValid = allAvailableItems
                      .filter((it) => newCat === 'ALL' || it.categories.some((c) => safeLower(c) === safeLower(newCat)))
                      .some((it) => safeLower(it.name) === safeLower(selectedItemName));
                    if (!itemStillValid) {
                      setSelectedItemName('ALL');
                    }
                  }
                }}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none truncate pr-8"
              >
                <option value="ALL" className="bg-zinc-900 text-white font-bold">
                  All Categories ({availableCategories.length > 0 ? `${availableCategories.length}` : 'Menu'})
                </option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat} className="bg-zinc-900 text-white">
                    {cat}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* 2. Food Item Selector (SECOND - with "All Items" option at first) */}
          <div className="relative">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Food Item:
            </label>
            <button
              type="button"
              onClick={() => setIsItemDropdownOpen(!isItemDropdownOpen)}
              className="w-full flex items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold transition cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <Tag className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                <span className="truncate">
                  {selectedItemName === 'ALL'
                    ? (selectedCategory === 'ALL' ? 'All Items (Entire Menu)' : `All Items in ${selectedCategory}`)
                    : selectedItemName}
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-zinc-400 flex-shrink-0" />
            </button>

            {/* Dropdown Menu */}
            {isItemDropdownOpen && (
              <div className="absolute z-50 left-0 right-0 mt-1.5 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-2 space-y-2 max-h-72 overflow-y-auto">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search dishes..."
                    value={itemSearchQuery}
                    onChange={(e) => setItemSearchQuery(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-yellow-400"
                    autoFocus
                  />
                </div>

                <div className="space-y-0.5">
                  {/* FIRST OPTION: "All Items" */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedItemName('ALL');
                      setSelectedVariant('ALL');
                      setIsItemDropdownOpen(false);
                      setItemSearchQuery('');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition cursor-pointer font-bold ${
                      selectedItemName === 'ALL'
                        ? 'bg-yellow-400 text-black font-extrabold shadow-sm'
                        : 'text-yellow-400 hover:bg-zinc-800 bg-yellow-400/5'
                    }`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-yellow-400 shrink-0" />
                      <span>{selectedCategory === 'ALL' ? 'All Items (Entire Menu)' : `All Items in ${selectedCategory}`}</span>
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-900/60 font-bold shrink-0">
                      {categoryFilteredItems.length} items
                    </span>
                  </button>

                  {/* Food items belonging to selected category */}
                  {categoryFilteredItems
                    .filter((it) => it.name.toLowerCase().includes(itemSearchQuery.toLowerCase()))
                    .map((it) => {
                      const isSelected = selectedItemName !== 'ALL' && safeLower(it.name) === safeLower(selectedItemName);
                      return (
                        <button
                          key={it.id || it.name}
                          type="button"
                          onClick={() => {
                            setSelectedItemName(it.name);
                            setSelectedVariant('ALL');
                            setIsItemDropdownOpen(false);
                            setItemSearchQuery('');
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition cursor-pointer ${
                            isSelected
                              ? 'bg-yellow-400 text-black font-bold'
                              : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                          }`}
                        >
                          <span className="truncate">{it.name}</span>
                          {it.basePrice ? (
                            <span className="font-mono text-[11px] opacity-80">₹{it.basePrice}</span>
                          ) : null}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>

          {/* 3. Variant Selector (THIRD) */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Portion / Variant:
            </label>
            <div className="relative">
              <select
                value={selectedVariant}
                disabled={isAllItemsMode || availableVariants.length === 0}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed appearance-none truncate pr-8"
              >
                {isAllItemsMode ? (
                  <option value="ALL" className="bg-zinc-900 text-white font-bold">
                    All Portions Combined
                  </option>
                ) : (
                  <>
                    <option value="ALL" className="bg-zinc-900 text-white font-bold">
                      All Variants {availableVariants.length > 0 ? `(${availableVariants.length})` : '(Standard)'}
                    </option>
                    {availableVariants.map((v) => (
                      <option key={v.name} value={v.name} className="bg-zinc-900 text-white">
                        {v.name} {v.price ? `(₹${v.price})` : ''}
                      </option>
                    ))}
                  </>
                )}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* 4. Platform Filter */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Platform Channel:
            </label>
            <div className="relative">
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none truncate pr-8"
              >
                <option value="ALL">All Platforms & Channels</option>
                {availablePlatforms.map((plat) => (
                  <option key={plat} value={plat}>
                    {plat}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

        </div>

        {/* Row 2: Date, Year, Month, Select Day Filtering */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-zinc-900">
          
          {/* Year Dropdown */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Year:
            </label>
            <div className="relative">
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setTimeFilter('all');
                }}
                className={`w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none truncate pr-8 ${
                  timeFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                }`}
              >
                <option value="ALL">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Month Dropdown */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Month:
            </label>
            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setTimeFilter('all');
                }}
                className={`w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none truncate pr-8 ${
                  timeFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                }`}
              >
                <option value="ALL">All Months</option>
                {availableMonths.map((mIdx) => (
                  <option key={mIdx} value={mIdx}>
                    {MONTH_NAMES[mIdx]}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Select Day Dropdown */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Select Day:
            </label>
            <div className="relative">
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none truncate pr-8"
              >
                {DAY_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Date Filter (Period) */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Date Filter:
            </label>
            <div className="relative">
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as any)}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none truncate pr-8"
              >
                <option value="all">All Time</option>
                <option value="this_month">This Month</option>
                <option value="last_month">Last Month</option>
                <option value="this_week">This Week</option>
                <option value="last_week">Last Week</option>
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="custom">Custom Date Range...</option>
              </select>
              <Calendar className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

        </div>

        {/* Custom Date Range Pickers (conditional) */}
        {timeFilter === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 p-3 bg-zinc-900/60 rounded-xl border border-zinc-800/80">
            <span className="text-xs font-bold text-zinc-400">Custom Date Range:</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">From:</span>
              <input
                type="date"
                value={customFromDate}
                onChange={(e) => setCustomFromDate(e.target.value)}
                className="bg-zinc-800 border border-zinc-700 text-white rounded-lg px-2.5 py-1 text-xs outline-none focus:border-yellow-400"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">To:</span>
              <input
                type="date"
                value={customToDate}
                onChange={(e) => setCustomToDate(e.target.value)}
                className="bg-zinc-800 border border-zinc-700 text-white rounded-lg px-2.5 py-1 text-xs outline-none focus:border-yellow-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          KEY SUMMARY METRICS CARDS (TOTALS ACROSS ACTIVE PERIOD)
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        
        {/* Card 1: Gross Sales (Gold) */}
        <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-900 hover:border-yellow-400/40 transition relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
              1. Gross Sales
            </span>
            <button
              type="button"
              onClick={() => setShowSales(!showSales)}
              className="p-1 rounded text-zinc-500 hover:text-white transition"
              title="Toggle Gross Sales line on chart"
            >
              {showSales ? <Eye className="w-3.5 h-3.5 text-yellow-400" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-black text-yellow-400 font-mono tracking-tight">
              {formatINR(performanceData.totals.sales)}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 mt-1 font-mono">
            {performanceData.totals.platesSold} portions sold across {performanceData.totals.orderCount} orders
          </p>
        </div>

        {/* Card 2: Kitchen Revenue (Sky Blue) */}
        <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-900 hover:border-sky-400/40 transition relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
              2. Kitchen Revenue
            </span>
            <button
              type="button"
              onClick={() => setShowKitchenRevenue(!showKitchenRevenue)}
              className="p-1 rounded text-zinc-500 hover:text-white transition"
              title="Toggle Kitchen Revenue line on chart"
            >
              {showKitchenRevenue ? <Eye className="w-3.5 h-3.5 text-sky-400" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-black text-sky-400 font-mono tracking-tight">
              {formatINR(performanceData.totals.kitchenRevenue)}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 mt-1 font-mono">
            Net payout after delivery platform commission
          </p>
        </div>

        {/* Card 3: Expenses (Coral Rose) */}
        <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-900 hover:border-rose-400/40 transition relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              3. Expenses (Cost)
            </span>
            <button
              type="button"
              onClick={() => setShowExpenses(!showExpenses)}
              className="p-1 rounded text-zinc-500 hover:text-white transition"
              title="Toggle Expenses line on chart"
            >
              {showExpenses ? <Eye className="w-3.5 h-3.5 text-rose-400" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-black text-rose-400 font-mono tracking-tight">
              {formatINR(performanceData.totals.expenses)}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 mt-1 font-mono">
            Ingredients + Packaging BOM material costs
          </p>
        </div>

        {/* Card 4: Net Profit (Emerald Green) */}
        <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-900 hover:border-emerald-400/40 transition relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              4. Net Profit
            </span>
            <button
              type="button"
              onClick={() => setShowProfit(!showProfit)}
              className="p-1 rounded text-zinc-500 hover:text-white transition"
              title="Toggle Profit line on chart"
            >
              {showProfit ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-2xl font-black text-emerald-400 font-mono tracking-tight">
              {formatINR(performanceData.totals.profit)}
            </span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
              {performanceData.totals.marginPct}% Margin
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 mt-1 font-mono">
            Kitchen Revenue minus food & material expenses
          </p>
        </div>

      </div>

      {/* =========================================================================
          THE UNIFIED 4-LINE MULTI-METRIC GRAPH
          ========================================================================= */}
      <div className="bg-zinc-950/60 border border-zinc-900 rounded-3xl p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-900">
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-yellow-400" />
              <span>4-Line Unified Performance Trajectory</span>
            </h4>
            <p className="text-xs text-zinc-500">
              Comparing Gross Sales, Kitchen Revenue, BOM Expenses, and Net Profit across time
            </p>
          </div>

          {/* Line Pill Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSales(!showSales)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                showSales
                  ? 'bg-yellow-400/10 text-yellow-400 border-yellow-400/30'
                  : 'bg-zinc-900 text-zinc-500 border-zinc-800'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${showSales ? 'bg-yellow-400' : 'bg-zinc-600'}`} />
              <span>Sales</span>
            </button>

            <button
              type="button"
              onClick={() => setShowKitchenRevenue(!showKitchenRevenue)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                showKitchenRevenue
                  ? 'bg-sky-400/10 text-sky-400 border-sky-400/30'
                  : 'bg-zinc-900 text-zinc-500 border-zinc-800'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${showKitchenRevenue ? 'bg-sky-400' : 'bg-zinc-600'}`} />
              <span>Kitchen Rev</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExpenses(!showExpenses)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                showExpenses
                  ? 'bg-rose-400/10 text-rose-400 border-rose-400/30'
                  : 'bg-zinc-900 text-zinc-500 border-zinc-800'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${showExpenses ? 'bg-rose-400' : 'bg-zinc-600'}`} />
              <span>Expenses</span>
            </button>

            <button
              type="button"
              onClick={() => setShowProfit(!showProfit)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                showProfit
                  ? 'bg-emerald-400/10 text-emerald-400 border-emerald-400/30'
                  : 'bg-zinc-900 text-zinc-500 border-zinc-800'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${showProfit ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
              <span>Profit</span>
            </button>
          </div>
        </div>

        {points.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <ShoppingBag className="w-10 h-10 text-zinc-600 mx-auto" />
            <p className="text-zinc-400 text-sm font-semibold">No sales recorded for this selection</p>
            <p className="text-zinc-600 text-xs">
              Try selecting "All Time" or picking a different date range or platform.
            </p>
          </div>
        ) : (
          <div className="relative w-full overflow-hidden select-none">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto overflow-visible font-mono"
            >
              <defs>
                {/* Gradients for Lines */}
                <linearGradient id="foodSalesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#facc15" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#facc15" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="foodProfitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid lines and Y-axis labels */}
              {yTicks.map((t, idx) => (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={t.y}
                    x2={padLeft + chartW}
                    y2={t.y}
                    stroke="#27272a"
                    strokeWidth="1"
                    strokeDasharray={t.val === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={padLeft - 10}
                    y={t.y + 4}
                    fill="#71717a"
                    fontSize="10"
                    textAnchor="end"
                  >
                    {formatINR(t.val)}
                  </text>
                </g>
              ))}

              {/* Shaded Area under Sales (if enabled) */}
              {showSales && salesPoints.length > 1 && (
                <path
                  d={`${salesPath} L ${salesPoints[salesPoints.length - 1].x} ${padTop + chartH} L ${salesPoints[0].x} ${padTop + chartH} Z`}
                  fill="url(#foodSalesGrad)"
                />
              )}

              {/* Shaded Area under Net Profit (if enabled) */}
              {showProfit && profitPoints.length > 1 && (
                <path
                  d={`${profitPath} L ${profitPoints[profitPoints.length - 1].x} ${padTop + chartH} L ${profitPoints[0].x} ${padTop + chartH} Z`}
                  fill="url(#foodProfitGrad)"
                />
              )}

              {/* The 4 Curves */}
              {showSales && (
                <path
                  d={salesPath}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {showKitchenRevenue && (
                <path
                  d={kitchenPath}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {showExpenses && (
                <path
                  d={expensesPath}
                  fill="none"
                  stroke="#fb7185"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {showProfit && (
                <path
                  d={profitPath}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Node Dots & Hover Guideline */}
              {points.map((pt, i) => {
                const cSales = salesPoints[i];
                const cKitchen = kitchenPoints[i];
                const cExpenses = expensesPoints[i];
                const cProfit = profitPoints[i];
                const isHovered = hoveredPointIndex === i;

                return (
                  <g key={pt.key}>
                    {/* Hover Vertical Line */}
                    {isHovered && (
                      <line
                        x1={cSales.x}
                        y1={padTop}
                        x2={cSales.x}
                        y2={padTop + chartH}
                        stroke="#e4e4e7"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                        opacity="0.7"
                      />
                    )}

                    {/* Sales Dot */}
                    {showSales && (
                      <circle
                        cx={cSales.x}
                        cy={cSales.y}
                        r={isHovered ? 6 : 3.5}
                        fill="#facc15"
                        stroke="#09090b"
                        strokeWidth="2"
                        className="transition-all"
                      />
                    )}

                    {/* Kitchen Revenue Dot */}
                    {showKitchenRevenue && (
                      <circle
                        cx={cKitchen.x}
                        cy={cKitchen.y}
                        r={isHovered ? 5.5 : 3}
                        fill="#38bdf8"
                        stroke="#09090b"
                        strokeWidth="2"
                        className="transition-all"
                      />
                    )}

                    {/* Expenses Dot */}
                    {showExpenses && (
                      <circle
                        cx={cExpenses.x}
                        cy={cExpenses.y}
                        r={isHovered ? 5.5 : 3}
                        fill="#fb7185"
                        stroke="#09090b"
                        strokeWidth="2"
                        className="transition-all"
                      />
                    )}

                    {/* Profit Dot */}
                    {showProfit && (
                      <circle
                        cx={cProfit.x}
                        cy={cProfit.y}
                        r={isHovered ? 7 : 4}
                        fill="#34d399"
                        stroke="#09090b"
                        strokeWidth="2"
                        className="transition-all"
                      />
                    )}

                    {/* X-axis Tick Label (every step or every 2nd/3rd step if dense) */}
                    {(points.length <= 15 || i % Math.ceil(points.length / 12) === 0 || i === points.length - 1) && (
                      <text
                        x={cSales.x}
                        y={padTop + chartH + 20}
                        fill={isHovered ? '#ffffff' : '#71717a'}
                        fontSize="10"
                        textAnchor="middle"
                        fontWeight={isHovered ? 'bold' : 'normal'}
                      >
                        {pt.label}
                      </text>
                    )}

                    {/* Transparent Hit Area for hovering */}
                    <rect
                      x={cSales.x - chartW / (points.length * 2)}
                      y={padTop}
                      width={Math.max(chartW / points.length, 14)}
                      height={chartH + 35}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredPointIndex(i)}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Interactive Floating Tooltip */}
            {hoveredPointIndex !== null && points[hoveredPointIndex] && (() => {
              const pt = points[hoveredPointIndex];
              const c = salesPoints[hoveredPointIndex];

              return (
                <div
                  style={{
                    position: 'absolute',
                    left: `${Math.min(Math.max(c.x - 120, 10), svgW - 270)}px`,
                    top: '10px'
                  }}
                  className="bg-zinc-950/95 border border-zinc-700/80 rounded-2xl p-3.5 shadow-2xl pointer-events-none w-64 space-y-2 backdrop-blur-md z-30"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-zinc-800">
                    <span className="font-bold text-xs text-white">{pt.fullDateStr}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-yellow-400 font-bold">
                      {pt.platesSold} Portions
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    {showSales && (
                      <div className="flex items-center justify-between text-yellow-400 font-mono">
                        <span className="flex items-center gap-1.5 font-sans text-zinc-300">
                          <span className="w-2 h-2 rounded-full bg-yellow-400" />
                          Gross Sales:
                        </span>
                        <span className="font-bold">{formatINR(pt.sales)}</span>
                      </div>
                    )}

                    {showKitchenRevenue && (
                      <div className="flex items-center justify-between text-sky-400 font-mono">
                        <span className="flex items-center gap-1.5 font-sans text-zinc-300">
                          <span className="w-2 h-2 rounded-full bg-sky-400" />
                          Kitchen Revenue:
                        </span>
                        <span className="font-bold">{formatINR(pt.kitchenRevenue)}</span>
                      </div>
                    )}

                    {showExpenses && (
                      <div className="flex items-center justify-between text-rose-400 font-mono">
                        <span className="flex items-center gap-1.5 font-sans text-zinc-300">
                          <span className="w-2 h-2 rounded-full bg-rose-400" />
                          Expenses:
                        </span>
                        <span className="font-bold">{formatINR(pt.expenses)}</span>
                      </div>
                    )}

                    {showProfit && (
                      <div className="flex items-center justify-between text-emerald-400 font-mono pt-1 border-t border-zinc-800/60">
                        <span className="flex items-center gap-1.5 font-sans text-zinc-200 font-bold">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          Net Profit:
                        </span>
                        <span className="font-bold">{formatINR(pt.profit)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* =========================================================================
          SECTION A: DISH-WISE BREAKDOWN (WHEN "ALL ITEMS" IS SELECTED)
          ========================================================================= */}
      {isAllItemsMode && performanceData.dishBreakdown.length > 0 && (
        <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-zinc-900">
            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-yellow-400" />
                <span>
                  Dishes Performance Breakdown ({performanceData.dishBreakdown.length} Items in {selectedCategory === 'ALL' ? 'Entire Menu' : selectedCategory})
                </span>
              </h4>
              <p className="text-[11px] text-zinc-500">
                Click any dish to immediately zoom into its individual 4-line chart and portion variants.
              </p>
            </div>
            <span className="text-[11px] text-zinc-500 font-mono">
              Sorted by Sales Volume
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {performanceData.dishBreakdown.map((db, idx) => {
              const badge = getFoodTypeBadge(db.foodType);
              return (
                <div
                  key={db.name || idx}
                  onClick={() => {
                    setSelectedItemName(db.name);
                    setSelectedVariant('ALL');
                  }}
                  className="p-3.5 rounded-xl border bg-zinc-950/60 border-zinc-800/80 hover:border-yellow-400/50 hover:bg-zinc-900/60 transition cursor-pointer space-y-2 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 truncate">
                      <span className={`w-2 h-2 rounded-full ${badge.dotColor} shrink-0`} />
                      <span className="font-bold text-white text-xs truncate group-hover:text-yellow-400 transition">
                        {db.name}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-yellow-400 font-bold shrink-0">
                      {db.plates} Sold
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-1 font-mono">
                    <div>
                      <span className="text-[10px] text-zinc-500 block uppercase">Sales</span>
                      <span className="font-bold text-yellow-400">{formatINR(db.sales)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500 block uppercase">Kitchen Rev</span>
                      <span className="font-bold text-sky-400">{formatINR(db.kitchenRevenue)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500 block uppercase">Cost</span>
                      <span className="font-bold text-rose-400">{formatINR(db.expenses)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500 block uppercase">Profit</span>
                      <span className="font-bold text-emerald-400">
                        {formatINR(db.profit)} <span className="text-[10px]">({db.marginPct}%)</span>
                      </span>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-zinc-900 flex justify-end">
                    <span className="text-[10px] font-bold text-zinc-400 group-hover:text-yellow-400 transition flex items-center gap-1">
                      Inspect Dish &rarr;
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION B: VARIANT PERFORMANCE BREAKDOWN (WHEN A SINGLE ITEM WITH VARIANTS IS SELECTED)
          ========================================================================= */}
      {!isAllItemsMode && performanceData.variantBreakdown.length > 0 && (
        <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-900">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-yellow-400" />
              <span>Variant-Wise Performance Comparison for {selectedItemName}</span>
            </h4>
            <span className="text-[11px] text-zinc-500 font-mono">
              {performanceData.variantBreakdown.length} Portions
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {performanceData.variantBreakdown.map((vb) => (
              <div
                key={vb.name}
                onClick={() => setSelectedVariant(vb.name === selectedVariant ? 'ALL' : vb.name)}
                className={`p-3.5 rounded-xl border transition cursor-pointer space-y-2 ${
                  selectedVariant === vb.name
                    ? 'bg-yellow-400/10 border-yellow-400/50 shadow-md ring-1 ring-yellow-400/30'
                    : 'bg-zinc-950/60 border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">{vb.name}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-yellow-400 font-bold">
                    {vb.plates} Sold
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1 font-mono">
                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">Sales</span>
                    <span className="font-bold text-yellow-400">{formatINR(vb.sales)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">Kitchen Rev</span>
                    <span className="font-bold text-sky-400">{formatINR(vb.kitchenRevenue)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">Cost</span>
                    <span className="font-bold text-rose-400">{formatINR(vb.expenses)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block uppercase">Profit</span>
                    <span className="font-bold text-emerald-400">
                      {formatINR(vb.profit)} <span className="text-[10px]">({vb.marginPct}%)</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          DETAILED TIME INTERVAL AUDIT TABLE
          ========================================================================= */}
      <div className="bg-zinc-900/30 border border-zinc-900 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-zinc-900">
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-zinc-400" />
              <span>Interval Financial Ledger ({activeHeaderTitle})</span>
            </h4>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Detailed chronological record of Sales, Kitchen Revenue, Cost, and Profit
            </p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-300 font-semibold">
            {points.length} records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-300">
            <thead className="bg-zinc-900/80 text-[11px] text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3 text-center">Portions</th>
                <th className="py-2.5 px-3 text-right text-yellow-400">Gross Sales</th>
                <th className="py-2.5 px-3 text-right text-sky-400">Kitchen Revenue</th>
                <th className="py-2.5 px-3 text-right text-rose-400">Expenses</th>
                <th className="py-2.5 px-3 text-right text-emerald-400">Net Profit</th>
                <th className="py-2.5 px-3 text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-mono">
              {points.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-zinc-500 font-sans">
                    No order rows matching filter
                  </td>
                </tr>
              ) : (
                points.map((pt) => {
                  const dayMargin = pt.sales > 0 ? Math.round((pt.profit / pt.sales) * 100) : 0;
                  return (
                    <tr key={pt.key} className="hover:bg-zinc-900/40 transition">
                      <td className="py-2 px-3 font-sans font-semibold text-white">
                        {pt.fullDateStr || pt.label}
                      </td>
                      <td className="py-2 px-3 text-center text-zinc-400 font-bold">
                        {pt.platesSold}
                      </td>
                      <td className="py-2 px-3 text-right text-yellow-400 font-bold">
                        {formatINR(pt.sales)}
                      </td>
                      <td className="py-2 px-3 text-right text-sky-400 font-bold">
                        {formatINR(pt.kitchenRevenue)}
                      </td>
                      <td className="py-2 px-3 text-right text-rose-400 font-bold">
                        {formatINR(pt.expenses)}
                      </td>
                      <td className="py-2 px-3 text-right text-emerald-400 font-bold">
                        {formatINR(pt.profit)}
                      </td>
                      <td className="py-2 px-3 text-right text-zinc-300">
                        {dayMargin}%
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {points.length > 0 && (
              <tfoot className="border-t border-zinc-700 bg-zinc-950 font-mono font-bold">
                <tr>
                  <td className="py-3 px-3 text-white uppercase text-[11px] font-sans">
                    Aggregated Period Total
                  </td>
                  <td className="py-3 px-3 text-center text-zinc-200">
                    {performanceData.totals.platesSold}
                  </td>
                  <td className="py-3 px-3 text-right text-yellow-400">
                    {formatINR(performanceData.totals.sales)}
                  </td>
                  <td className="py-3 px-3 text-right text-sky-400">
                    {formatINR(performanceData.totals.kitchenRevenue)}
                  </td>
                  <td className="py-3 px-3 text-right text-rose-400">
                    {formatINR(performanceData.totals.expenses)}
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-400">
                    {formatINR(performanceData.totals.profit)}
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-400">
                    {performanceData.totals.marginPct}%
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default FoodPerformanceTab;
