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

// Currency formatters
const formatINR = (val: number): string => {
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
};

const formatShortINR = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}k`;
  return `${sign}₹${Math.round(abs)}`;
};

const safeLower = (val: any): string => {
  if (typeof val === 'string') return val.trim().toLowerCase();
  if (val !== null && val !== undefined) return String(val).trim().toLowerCase();
  return '';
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
      { id: number; name: string; foodType?: string; basePrice?: number; rawItem?: FoodItem }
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
            basePrice: it.unitPrice || 0
          });
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [foodItems, orders]);

  // Selected Food Item State
  const [selectedItemName, setSelectedItemName] = useState<string>(() => {
    return allAvailableItems.length > 0 ? allAvailableItems[0].name : '';
  });
  const [itemSearchQuery, setItemSearchQuery] = useState<string>('');
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState<boolean>(false);

  // Active item object
  const activeItemObj = useMemo(() => {
    if (!selectedItemName) return null;
    return allAvailableItems.find(
      (it) => safeLower(it.name) === safeLower(selectedItemName)
    ) || null;
  }, [allAvailableItems, selectedItemName]);

  // Variants list for the selected item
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

  // Time Filters ('all' | 'this_month' | 'last_month' | 'this_week' | 'last_week' | 'custom')
  const [timeFilter, setTimeFilter] = useState<'all' | 'this_month' | 'last_month' | 'this_week' | 'last_week' | 'custom'>('this_month');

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
    if (!activeItemObj) {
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
        variantBreakdown: [] as any[],
        platformBreakdown: {} as Record<string, { plates: number; sales: number; profit: number }>
      };
    }

    const { start, end } = resolvedDateRange;
    const targetFood = activeItemObj.rawItem;

    // Filter matching orders
    const matchedOrderLines: Array<{
      orderDate: Date;
      dateKey: string;
      platform: string;
      variantName: string;
      qty: number;
      sales: number;
      kitchenRevenue: number;
      expenses: number;
      profit: number;
    }> = [];

    const varMap: Record<string, { plates: number; sales: number; kitchenRevenue: number; expenses: number; profit: number }> = {};
    const platMap: Record<string, { plates: number; sales: number; profit: number }> = {};

    orders.forEach((o) => {
      if (o.status === 'CANCELLED' || o.status === 'VOID') return;
      const oDate = new Date(o.createdAt);
      if (isNaN(oDate.getTime())) return;
      if (oDate < start || oDate > end) return;

      const oMode = safeLower(o.orderMode);
      if (selectedPlatform !== 'ALL' && oMode !== safeLower(selectedPlatform)) {
        return;
      }

      // Find delivery app commission
      const app = deliveryAppsList.find((a) => safeLower(a.name) === oMode);
      const commPct = app ? Number(app.commission) || 0 : 0;

      (o.items || []).forEach((it) => {
        // Match food item
        const isDishMatch =
          (it.foodItemId && it.foodItemId === activeItemObj.id) ||
          safeLower(it.foodItemName) === safeLower(activeItemObj.name);

        if (!isDishMatch) return;

        // Match variant if specified
        const itVarName = it.variantName || 'Standard / Base';
        if (selectedVariant !== 'ALL' && safeLower(itVarName) !== safeLower(selectedVariant)) {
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
        if (targetFood?.variants && Array.isArray(targetFood.variants)) {
          matchedVariant = targetFood.variants.find(
            (v) => safeLower(v.variantName || v.name) === safeLower(itVarName) || (it.variantId && v.id === it.variantId)
          );
        }

        const rawIngs = matchedVariant?.ingredients || targetFood?.linkedIngredients || [];
        const rawPkgs = matchedVariant?.packagings || targetFood?.linkedPackagings || [];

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

        const condPercent = (targetFood?.conditions || []).reduce((sum, c) => sum + (Number(c?.percentage) || 0), 0);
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
          variantName: itVarName,
          qty,
          sales: lineSales,
          kitchenRevenue: lineKitchenRevenue,
          expenses: lineExpenses,
          profit: lineProfit
        });

        // Variant aggregation
        if (!varMap[itVarName]) {
          varMap[itVarName] = { plates: 0, sales: 0, kitchenRevenue: 0, expenses: 0, profit: 0 };
        }
        varMap[itVarName].plates += qty;
        varMap[itVarName].sales += lineSales;
        varMap[itVarName].kitchenRevenue += lineKitchenRevenue;
        varMap[itVarName].expenses += lineExpenses;
        varMap[itVarName].profit += lineProfit;

        // Platform aggregation
        const pKey = o.orderMode || 'Direct';
        if (!platMap[pKey]) {
          platMap[pKey] = { plates: 0, sales: 0, profit: 0 };
        }
        platMap[pKey].plates += qty;
        platMap[pKey].sales += lineSales;
        platMap[pKey].profit += lineProfit;
      });
    });

    // Grouping into points
    const pointsMap: Record<string, PerformancePoint> = {};

    // If date range is bounded (not all-time), pre-populate days for smooth continuous timeline
    if (timeFilter !== 'all' && matchedOrderLines.length > 0) {
      const cur = new Date(start);
      const capEnd = end > new Date() ? new Date() : end;

      while (cur <= capEnd) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, '0');
        const d = String(cur.getDate()).padStart(2, '0');
        const k = `${y}-${m}-${d}`;

        const monthName = cur.toLocaleDateString('en-US', { month: 'short' });
        const dayNum = cur.getDate();
        const dayWeek = cur.toLocaleDateString('en-US', { weekday: 'short' });

        pointsMap[k] = {
          key: k,
          label: `${monthName} ${dayNum}`,
          fullDateStr: `${dayWeek}, ${monthName} ${dayNum}, ${y}`,
          timestamp: cur.getTime(),
          platesSold: 0,
          sales: 0,
          kitchenRevenue: 0,
          expenses: 0,
          profit: 0,
          orderCount: 0
        };

        cur.setDate(cur.getDate() + 1);
      }
    }

    // Populate lines into points
    matchedOrderLines.forEach((line) => {
      const k = line.dateKey;
      if (!pointsMap[k]) {
        const od = line.orderDate;
        const monthName = od.toLocaleDateString('en-US', { month: 'short' });
        const dayNum = od.getDate();
        const dayWeek = od.toLocaleDateString('en-US', { weekday: 'short' });
        pointsMap[k] = {
          key: k,
          label: `${monthName} ${dayNum}`,
          fullDateStr: `${dayWeek}, ${monthName} ${dayNum}, ${od.getFullYear()}`,
          timestamp: od.getTime(),
          platesSold: 0,
          sales: 0,
          kitchenRevenue: 0,
          expenses: 0,
          profit: 0,
          orderCount: 0
        };
      }

      pointsMap[k].platesSold += line.qty;
      pointsMap[k].sales += line.sales;
      pointsMap[k].kitchenRevenue += line.kitchenRevenue;
      pointsMap[k].expenses += line.expenses;
      pointsMap[k].profit += line.profit;
      pointsMap[k].orderCount += 1;
    });

    const pointsList = Object.values(pointsMap).sort((a, b) => a.key.localeCompare(b.key));

    // Summary totals
    let totalPlates = 0;
    let totalSales = 0;
    let totalKitchenRev = 0;
    let totalExpenses = 0;
    let totalProfit = 0;
    let totalOrders = matchedOrderLines.length;

    pointsList.forEach((pt) => {
      totalPlates += pt.platesSold;
      totalSales += pt.sales;
      totalKitchenRev += pt.kitchenRevenue;
      totalExpenses += pt.expenses;
      totalProfit += pt.profit;
    });

    const marginPct = totalSales > 0 ? Math.round((totalProfit / totalSales) * 100) : 0;
    const avgSellingPrice = totalPlates > 0 ? Math.round((totalSales / totalPlates) * 100) / 100 : 0;

    const variantBreakdown = Object.entries(varMap).map(([name, data]) => ({
      name,
      ...data,
      marginPct: data.sales > 0 ? Math.round((data.profit / data.sales) * 100) : 0
    }));

    return {
      points: pointsList,
      totals: {
        platesSold: totalPlates,
        sales: Math.round(totalSales * 100) / 100,
        kitchenRevenue: Math.round(totalKitchenRev * 100) / 100,
        expenses: Math.round(totalExpenses * 100) / 100,
        profit: Math.round(totalProfit * 100) / 100,
        marginPct,
        avgSellingPrice,
        orderCount: totalOrders
      },
      variantBreakdown,
      platformBreakdown: platMap
    };
  }, [activeItemObj, selectedVariant, resolvedDateRange, selectedPlatform, orders, deliveryAppsList]);

  // ==========================================
  // SVG GRAPH COORDINATES & BEZIER PATH GENERATION
  // ==========================================
  const svgW = 1000;
  const svgH = 360;
  const padLeft = 70;
  const padRight = 35;
  const padTop = 30;
  const padBottom = 50;
  const chartW = svgW - padLeft - padRight;
  const chartH = svgH - padTop - padBottom;

  const points = performanceData.points;

  // Maximum and Minimum values across the 4 lines
  const { minVal, chartRange } = useMemo(() => {
    if (points.length === 0) return { maxVal: 1000, minVal: 0, chartRange: 1000 };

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

    return { maxVal: ceiling, minVal: floor, chartRange: range };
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

  const salesPoints = useMemo(() => points.map((p, i) => getCoord(i, p.sales)), [points, minVal, chartRange]);
  const kitchenRevPoints = useMemo(() => points.map((p, i) => getCoord(i, p.kitchenRevenue)), [points, minVal, chartRange]);
  const expensesPoints = useMemo(() => points.map((p, i) => getCoord(i, p.expenses)), [points, minVal, chartRange]);
  const profitPoints = useMemo(() => points.map((p, i) => getCoord(i, p.profit)), [points, minVal, chartRange]);

  const salesLinePath = useMemo(() => buildSmoothPath(salesPoints), [salesPoints]);
  const kitchenRevLinePath = useMemo(() => buildSmoothPath(kitchenRevPoints), [kitchenRevPoints]);
  const expensesLinePath = useMemo(() => buildSmoothPath(expensesPoints), [expensesPoints]);
  const profitLinePath = useMemo(() => buildSmoothPath(profitPoints), [profitPoints]);

  return (
    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-6 animate-fade-in">
      
      {/* =========================================================================
          HEADER & FILTERS BAR
          ========================================================================= */}
      <div className="space-y-4 pb-5 border-b border-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-inner">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-black text-white tracking-tight flex items-center gap-2">
                Food Performance Analytics
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-400 border border-yellow-400/30">
                  4-Line Graph
                </span>
              </h2>
              <p className="text-xs text-zinc-400">
                Track Profit, Gross Sales, Kitchen Net Revenue, and Dish Expenses simultaneously across time
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="flex items-center gap-2 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-semibold border border-zinc-800 transition cursor-pointer"
                title="Reload data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-yellow-400' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters Grid: Food Item + Variant + Time Filter + Platform */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          
          {/* 1. Food Item Selector */}
          <div className="relative">
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Select Food Item:
            </label>
            <button
              type="button"
              onClick={() => setIsItemDropdownOpen(!isItemDropdownOpen)}
              className="w-full flex items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold transition cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <Tag className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                <span className="truncate">{selectedItemName || 'Select a food item...'}</span>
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
                  {allAvailableItems
                    .filter((it) => it.name.toLowerCase().includes(itemSearchQuery.toLowerCase()))
                    .map((it) => {
                      const isSelected = safeLower(it.name) === safeLower(selectedItemName);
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

          {/* 2. Variant Selector */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Portion / Variant:
            </label>
            <div className="relative">
              <select
                value={selectedVariant}
                disabled={availableVariants.length === 0}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed appearance-none"
              >
                <option value="ALL" className="bg-zinc-900 text-white font-bold">
                  All Variants {availableVariants.length > 0 ? `(${availableVariants.length})` : '(Standard)'}
                </option>
                {availableVariants.map((v) => (
                  <option key={v.name} value={v.name} className="bg-zinc-900 text-white">
                    {v.name} {v.price ? `(₹${v.price})` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* 3. Platform Filter Dropdown */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Sales Platform:
            </label>
            <div className="relative">
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none"
              >
                <option value="ALL" className="bg-zinc-900 text-white">All Platforms</option>
                {availablePlatforms.map((plat) => (
                  <option key={plat} value={plat} className="bg-zinc-900 text-white">
                    {plat}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* 4. Time Range Filter */}
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Timeframe:
            </label>
            <div className="relative">
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as any)}
                className="w-full bg-zinc-900/90 border border-zinc-800 hover:border-yellow-400/50 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold outline-none cursor-pointer appearance-none"
              >
                <option value="this_month" className="bg-zinc-900 text-white">This Month</option>
                <option value="last_month" className="bg-zinc-900 text-white">Last Month</option>
                <option value="this_week" className="bg-zinc-900 text-white">This Week</option>
                <option value="last_week" className="bg-zinc-900 text-white">Last Week</option>
                <option value="all" className="bg-zinc-900 text-white">All Time</option>
                <option value="custom" className="bg-zinc-900 text-white">Custom Date Range...</option>
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Custom Date Pickers (if Custom is chosen) */}
        {timeFilter === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 p-3 bg-zinc-900/50 border border-zinc-800 rounded-xl animate-fade-in text-xs">
            <span className="font-semibold text-zinc-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-yellow-400" />
              <span>Date Range:</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="text-zinc-500">From:</span>
              <input
                type="date"
                value={customFromDate}
                onChange={(e) => setCustomFromDate(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-white font-mono px-2.5 py-1 rounded-lg outline-none focus:border-yellow-400"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-500">To:</span>
              <input
                type="date"
                value={customToDate}
                onChange={(e) => setCustomToDate(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-white font-mono px-2.5 py-1 rounded-lg outline-none focus:border-yellow-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          TOP METRIC KPI CARDS
          ========================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        
        {/* Card 1: Gross Sales (Yellow) */}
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
              title="Toggle Sales line on chart"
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
      <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-5 space-y-4">
        
        {/* Chart Header & Interactive Legend Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-yellow-400" />
              <span>Multi-Line Trend Performance for {selectedItemName}</span>
              {selectedVariant !== 'ALL' && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800 text-yellow-400 border border-zinc-700">
                  {selectedVariant}
                </span>
              )}
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Click any legend pill below to toggle lines on/off in the graph
            </p>
          </div>

          {/* Interactive Line Toggles */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Line 1: Sales */}
            <button
              type="button"
              onClick={() => setShowSales(!showSales)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                showSales
                  ? 'bg-yellow-400/10 border-yellow-400/40 text-yellow-400 font-bold'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
              }`}
            >
              <span className="w-2.5 h-1 rounded-full bg-yellow-400" />
              <span>Sales</span>
            </button>

            {/* Line 2: Kitchen Revenue */}
            <button
              type="button"
              onClick={() => setShowKitchenRevenue(!showKitchenRevenue)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                showKitchenRevenue
                  ? 'bg-sky-400/10 border-sky-400/40 text-sky-400 font-bold'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
              }`}
            >
              <span className="w-2.5 h-1 rounded-full bg-sky-400" />
              <span>Kitchen Revenue</span>
            </button>

            {/* Line 3: Expenses */}
            <button
              type="button"
              onClick={() => setShowExpenses(!showExpenses)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                showExpenses
                  ? 'bg-rose-400/10 border-rose-400/40 text-rose-400 font-bold'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
              }`}
            >
              <span className="w-2.5 h-1 rounded-full bg-rose-400" />
              <span>Expenses</span>
            </button>

            {/* Line 4: Profit */}
            <button
              type="button"
              onClick={() => setShowProfit(!showProfit)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                showProfit
                  ? 'bg-emerald-400/10 border-emerald-400/40 text-emerald-400 font-bold'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
              }`}
            >
              <span className="w-2.5 h-1 rounded-full bg-emerald-400" />
              <span>Profit</span>
            </button>
          </div>
        </div>

        {/* Viewport for SVG Graph */}
        {points.length === 0 ? (
          <div className="py-16 text-center text-zinc-500 space-y-2">
            <ShoppingBag className="w-10 h-10 mx-auto opacity-30 text-zinc-400" />
            <div className="text-sm font-semibold">No order data found for {selectedItemName}</div>
            <div className="text-xs text-zinc-600 max-w-sm mx-auto">
              Try selecting another timeframe such as &quot;All Time&quot; or selecting another food item.
            </div>
          </div>
        ) : (
          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-80 overflow-visible select-none"
              onMouseLeave={() => setHoveredPointIndex(null)}
            >
              {/* Horizontal Gridlines & Y-Axis Labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                const y = padTop + chartH - pct * chartH;
                const val = minVal + pct * chartRange;
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgW - padRight}
                      y2={y}
                      stroke="#27272a"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      fill="#71717a"
                      fontSize="9.5"
                      fontFamily="monospace"
                      fontWeight="600"
                    >
                      {formatShortINR(val)}
                    </text>
                  </g>
                );
              })}

              {/* Break-even ₹0 baseline if minVal < 0 */}
              {minVal < 0 && (
                <g>
                  <line
                    x1={padLeft}
                    y1={padTop + chartH - ((0 - minVal) / chartRange) * chartH}
                    x2={svgW - padRight}
                    y2={padTop + chartH - ((0 - minVal) / chartRange) * chartH}
                    stroke="#e11d48"
                    strokeDasharray="6 3"
                    strokeWidth="1.5"
                    opacity="0.6"
                  />
                  <text
                    x={svgW - padRight + 4}
                    y={padTop + chartH - ((0 - minVal) / chartRange) * chartH + 3}
                    fill="#f43f5e"
                    fontSize="8.5"
                    fontWeight="bold"
                  >
                    ₹0
                  </text>
                </g>
              )}

              {/* 1. SALES LINE (Yellow #facc15) */}
              {showSales && salesLinePath && (
                <path
                  d={salesLinePath}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 2px 8px rgba(250,204,21,0.45))' }}
                />
              )}

              {/* 2. KITCHEN REVENUE LINE (Sky Blue #38bdf8) */}
              {showKitchenRevenue && kitchenRevLinePath && (
                <path
                  d={kitchenRevLinePath}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 2px 8px rgba(56,189,248,0.45))' }}
                />
              )}

              {/* 3. EXPENSES LINE (Coral Rose #f43f5e) */}
              {showExpenses && expensesLinePath && (
                <path
                  d={expensesLinePath}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 2px 6px rgba(244,63,94,0.4))' }}
                />
              )}

              {/* 4. NET PROFIT LINE (Emerald Green #10b981) */}
              {showProfit && profitLinePath && (
                <path
                  d={profitLinePath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 2px 8px rgba(16,185,129,0.5))' }}
                />
              )}

              {/* Data Points & Interactive Hover Columns */}
              {points.map((pt, i) => {
                const isHovered = hoveredPointIndex === i;
                const cSales = salesPoints[i];
                const cKitchen = kitchenRevPoints[i];
                const cExp = expensesPoints[i];
                const cProfit = profitPoints[i];

                return (
                  <g key={pt.key}>
                    {/* Vertical guideline on hover */}
                    {isHovered && (
                      <line
                        x1={cSales.x}
                        y1={padTop}
                        x2={cSales.x}
                        y2={padTop + chartH}
                        stroke="#e4e4e7"
                        strokeDasharray="3 3"
                        strokeWidth="1.5"
                        opacity="0.5"
                      />
                    )}

                    {/* Node Dots on active lines when hovered */}
                    {isHovered && showSales && (
                      <circle cx={cSales.x} cy={cSales.y} r="5" fill="#facc15" stroke="#18181b" strokeWidth="2" />
                    )}
                    {isHovered && showKitchenRevenue && (
                      <circle cx={cKitchen.x} cy={cKitchen.y} r="5" fill="#38bdf8" stroke="#18181b" strokeWidth="2" />
                    )}
                    {isHovered && showExpenses && (
                      <circle cx={cExp.x} cy={cExp.y} r="5" fill="#f43f5e" stroke="#18181b" strokeWidth="2" />
                    )}
                    {isHovered && showProfit && (
                      <circle cx={cProfit.x} cy={cProfit.y} r="5" fill="#10b981" stroke="#18181b" strokeWidth="2" />
                    )}

                    {/* Bottom Date Labels */}
                    {(points.length <= 14 || i % Math.ceil(points.length / 10) === 0 || i === points.length - 1) && (
                      <text
                        x={cSales.x}
                        y={padTop + chartH + 20}
                        textAnchor="middle"
                        fill={isHovered ? '#facc15' : '#71717a'}
                        fontSize="9.5"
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
          VARIANT PERFORMANCE BREAKDOWN (IF MULTIPLE VARIANTS EXIST)
          ========================================================================= */}
      {performanceData.variantBreakdown.length > 0 && (
        <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-900">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-yellow-400" />
              <span>Variant-Wise Performance Comparison</span>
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
              <span>Interval Financial Ledger for {selectedItemName}</span>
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
                      <td className="py-2 px-3 text-right font-sans">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          dayMargin >= 40
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : dayMargin > 0
                            ? 'bg-yellow-400/10 text-yellow-400 border border-yellow-400/20'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {dayMargin}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {points.length > 0 && (
              <tfoot className="bg-zinc-900 text-white font-bold border-t-2 border-zinc-700 text-xs font-mono">
                <tr>
                  <td className="py-2.5 px-3 font-sans">Grand Total</td>
                  <td className="py-2.5 px-3 text-center">{performanceData.totals.platesSold}</td>
                  <td className="py-2.5 px-3 text-right text-yellow-400">{formatINR(performanceData.totals.sales)}</td>
                  <td className="py-2.5 px-3 text-right text-sky-400">{formatINR(performanceData.totals.kitchenRevenue)}</td>
                  <td className="py-2.5 px-3 text-right text-rose-400">{formatINR(performanceData.totals.expenses)}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-400">{formatINR(performanceData.totals.profit)}</td>
                  <td className="py-2.5 px-3 text-right font-sans text-emerald-400">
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
