import React, { useState, useMemo } from 'react';
import {
  Flame,
  Trophy,
  TrendingUp,
  ShoppingBag,
  Calendar,
  Search,
  ChevronRight,
  Layers,
  Sparkles,
  RefreshCw,
  BarChart3,
  Grid,
  Zap,
  Info,
  X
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

export interface BestCombosTabProps {
  orders: Order[];
  foodItems: FoodItem[];
  availablePlatforms: string[];
  deliveryAppsList?: Array<{ id: number; name: string; commission: number }>;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export interface ComboItemMeta {
  key: string;
  foodItemId: number;
  name: string;
  variantName?: string;
  foodType?: string;
  unitPrice: number;
}

export interface ComboRecord {
  id: string;
  items: ComboItemMeta[];
  itemNames: string[];
  size: number;
  orderCount: number;
  basketPenetration: number;
  overallSupport: number;
  totalSales: number;
  totalProfit: number;
  avgOrderValue: number;
  regularPriceSum: number;
  suggestedBundlePrice: number;
  bundleSavings: number;
  discountPercentage: number;
  topPlatform: string;
  platformCounts: Record<string, number>;
  orderIds: number[];
  sampleDates: string[];
}

// Helpers
const formatINR = (val: number): string => {
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
};

const safeLower = (val: any): string => {
  return String(val || '').trim().toLowerCase();
};

const getFoodTypeBadge = (foodType?: string) => {
  const t = safeLower(foodType);
  if (t === 'veg') {
    return {
      label: 'VEG',
      dotColor: 'bg-emerald-500',
      textColor: 'text-emerald-400',
      borderColor: 'border-emerald-500/30',
      bgColor: 'bg-emerald-950/20'
    };
  }
  if (t === 'egg') {
    return {
      label: 'EGG',
      dotColor: 'bg-amber-500',
      textColor: 'text-amber-400',
      borderColor: 'border-amber-500/30',
      bgColor: 'bg-amber-950/20'
    };
  }
  return {
    label: 'NON-VEG',
    dotColor: 'bg-rose-500',
    textColor: 'text-rose-400',
    borderColor: 'border-rose-500/30',
    bgColor: 'bg-rose-950/20'
  };
};

export const BestCombosTab: React.FC<BestCombosTabProps> = ({
  orders,
  foodItems,
  availablePlatforms,
  deliveryAppsList = [],
  onRefresh,
  isLoading = false
}) => {
  // ==========================================
  // FILTERS & CONTROLS STATE
  // ==========================================
  const [timeFilter, setTimeFilter] = useState<
    'all' | 'today' | 'yesterday' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'custom'
  >('this_month');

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

  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');
  const [groupingMode, setGroupingMode] = useState<'item' | 'variant'>('item');
  const [comboSizeFilter, setComboSizeFilter] = useState<'all' | '2' | '3'>('all');
  const [minOrders, setMinOrders] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'frequency' | 'sales' | 'profit' | 'affinity'>('frequency');

  // Chart Metric Mode: 'count' | 'sales' | 'profit'
  const [chartMetric, setChartMetric] = useState<'count' | 'sales' | 'profit'>('count');

  // Active View Tab: 'visual' | 'matrix' | 'cards' | 'ledger'
  const [activeViewSection, setActiveViewSection] = useState<'visual' | 'matrix' | 'cards' | 'ledger'>('visual');

  // Modal inspection state
  const [inspectedCombo, setInspectedCombo] = useState<ComboRecord | null>(null);

  // Quick food catalog lookup maps
  const foodItemLookup = useMemo(() => {
    const map = new Map<number, FoodItem>();
    const nameMap = new Map<string, FoodItem>();
    foodItems.forEach((f) => {
      if (f.id) map.set(f.id, f);
      if (f.name) nameMap.set(safeLower(f.name), f);
    });
    return { byId: map, byName: nameMap };
  }, [foodItems]);

  // Delivery Apps commission lookup
  const commissionMap = useMemo(() => {
    const map = new Map<string, number>();
    deliveryAppsList.forEach((app) => {
      if (app.name) {
        map.set(safeLower(app.name), app.commission || 0);
      }
    });
    return map;
  }, [deliveryAppsList]);

  // Resolve active date range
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
  // CORE ALGORITHM: MARKET BASKET ANALYSIS
  // ==========================================
  const basketAnalysis = useMemo(() => {
    const { start, end } = resolvedDateRange;
    const startMs = start.getTime();
    const endMs = end.getTime();

    let totalFilteredOrders = 0;
    let singleItemOrdersCount = 0;
    let multiItemOrdersCount = 0;
    let totalItemsInOrders = 0;
    let totalOrderSalesInScope = 0;

    // Item individual occurrence counter (for affinity/confidence calculation)
    const itemOrderCounts = new Map<string, number>();

    // Intermediate aggregation maps for pairs & trios
    interface ComboAccumulator {
      items: ComboItemMeta[];
      size: number;
      orderCount: number;
      totalSales: number;
      totalProfit: number;
      platformCounts: Record<string, number>;
      orderIds: number[];
      sampleDates: string[];
    }

    const combosMap = new Map<string, ComboAccumulator>();

    // Platform filter helper
    const targetPlatformLower = safeLower(selectedPlatform);

    // 1. Process each order
    orders.forEach((o) => {
      // Exclude cancelled / rejected orders
      const st = safeLower(o.status);
      if (st === 'cancelled' || st === 'canceled' || st === 'rejected') {
        return;
      }

      // Check date
      const orderDate = new Date(o.createdAt || o.updatedAt || Date.now());
      const orderMs = orderDate.getTime();
      if (orderMs < startMs || orderMs > endMs) {
        return;
      }

      // Check platform
      const orderPlatform = o.orderMode || 'Direct';
      const orderPlatformLower = safeLower(orderPlatform);
      if (selectedPlatform !== 'ALL' && orderPlatformLower !== targetPlatformLower) {
        return;
      }

      const rawItems = o.items || [];
      if (rawItems.length === 0) return;

      totalFilteredOrders++;
      const orderTotalAmt = typeof o.totalAmount === 'number' ? o.totalAmount : parseFloat(String(o.totalAmount || 0));
      totalOrderSalesInScope += orderTotalAmt;

      // Commission for this order
      let commissionPct = 0;
      if (commissionMap.has(orderPlatformLower)) {
        commissionPct = commissionMap.get(orderPlatformLower) || 0;
      } else {
        const isThirdParty =
          orderPlatformLower.includes('swiggy') ||
          orderPlatformLower.includes('zomato') ||
          orderPlatformLower.includes('magicpin') ||
          orderPlatformLower.includes('dunzo');
        commissionPct = isThirdParty ? 20 : 0;
      }

      // 2. Extract distinct items for this order basket
      // Group multiple quantity entries of the same item within the same order into a single basket member
      const basketItemsMap = new Map<
        string,
        {
          meta: ComboItemMeta;
          qty: number;
          sales: number;
          profit: number;
        }
      >();

      rawItems.forEach((it) => {
        const foodName = it.foodItemName || 'Unnamed Item';
        const foodNameLower = safeLower(foodName);
        const foodCatalog =
          (it.foodItemId ? foodItemLookup.byId.get(it.foodItemId) : null) ||
          foodItemLookup.byName.get(foodNameLower) ||
          null;

        const effectiveFoodType = it.foodType || foodCatalog?.foodType || 'non-veg';
        const variantName = it.variantName;

        let itemKey = '';
        let displayName = foodName;

        if (groupingMode === 'variant') {
          const varPart = variantName ? safeLower(variantName) : 'std';
          itemKey = `${it.foodItemId || foodNameLower}___${varPart}`;
          displayName = variantName ? `${foodName} (${variantName})` : foodName;
        } else {
          // Group by Food Item
          itemKey = `${it.foodItemId || foodNameLower}`;
          displayName = foodName;
        }

        const qty = typeof it.quantity === 'number' && it.quantity > 0 ? it.quantity : 1;
        const linePrice = typeof it.totalPrice === 'number' && it.totalPrice > 0 ? it.totalPrice : (it.unitPrice || 0) * qty;

        // Calculate material cost & profit for this item
        let materialCost = 0;
        if (foodCatalog) {
          const variant = variantName && foodCatalog.variants
            ? foodCatalog.variants.find((v) => safeLower(v.name || v.variantName) === safeLower(variantName))
            : null;
          const rawIngs = variant?.ingredients || foodCatalog.linkedIngredients || [];
          const rawPkgs = (variant as any)?.packagings || foodCatalog.linkedPackagings || [];
          rawIngs.forEach((ing: any) => {
            const cost = typeof ing?.amount === 'number' ? ing.amount : parseFloat(ing?.amount || ing?.cost || 0);
            materialCost += cost * qty;
          });
          rawPkgs.forEach((pkg: any) => {
            const cost = typeof pkg?.amount === 'number' ? pkg.amount : parseFloat(pkg?.amount || pkg?.cost || 0);
            materialCost += cost * qty;
          });
        }
        if (materialCost === 0) {
          materialCost = linePrice * 0.35; // reasonable 35% food cost estimate if recipe not linked
        }

        const netPayout = linePrice * (1 - commissionPct / 100);
        const itemProfit = typeof it.profitAmount === 'number' ? it.profitAmount : netPayout - materialCost;

        const existing = basketItemsMap.get(itemKey);
        if (existing) {
          existing.qty += qty;
          existing.sales += linePrice;
          existing.profit += itemProfit;
        } else {
          basketItemsMap.set(itemKey, {
            meta: {
              key: itemKey,
              foodItemId: it.foodItemId || foodCatalog?.id || 0,
              name: displayName,
              variantName: variantName,
              foodType: effectiveFoodType,
              unitPrice: it.unitPrice || linePrice / qty || 0
            },
            qty: qty,
            sales: linePrice,
            profit: itemProfit
          });
        }
      });

      const distinctItems = Array.from(basketItemsMap.values());
      totalItemsInOrders += distinctItems.reduce((acc, curr) => acc + curr.qty, 0);

      // Track individual item appearance in orders
      distinctItems.forEach((di) => {
        itemOrderCounts.set(di.meta.key, (itemOrderCounts.get(di.meta.key) || 0) + 1);
      });

      if (distinctItems.length < 2) {
        singleItemOrdersCount++;
        return; // No combo possible in a single-item basket
      }

      multiItemOrdersCount++;

      // Sort items deterministically by key to ensure commutative combinations: {A, B} === {B, A}
      distinctItems.sort((a, b) => a.meta.key.localeCompare(b.meta.key));

      // Limit combinations per order to prevent combinatorial explosion on unusually huge orders
      const cappedItems = distinctItems.slice(0, 10);
      const K = cappedItems.length;

      // 3. Generate Pairs (2-item combos)
      for (let i = 0; i < K; i++) {
        for (let j = i + 1; j < K; j++) {
          const itemA = cappedItems[i];
          const itemB = cappedItems[j];
          const comboKey = `pair::${itemA.meta.key}___${itemB.meta.key}`;

          const existing = combosMap.get(comboKey);
          const comboSales = itemA.sales + itemB.sales;
          const comboProfit = itemA.profit + itemB.profit;

          if (existing) {
            existing.orderCount++;
            existing.totalSales += comboSales;
            existing.totalProfit += comboProfit;
            existing.platformCounts[orderPlatform] = (existing.platformCounts[orderPlatform] || 0) + 1;
            if (existing.orderIds.length < 5) existing.orderIds.push(o.id);
            if (existing.sampleDates.length < 3) existing.sampleDates.push(orderDate.toLocaleDateString());
          } else {
            combosMap.set(comboKey, {
              items: [itemA.meta, itemB.meta],
              size: 2,
              orderCount: 1,
              totalSales: comboSales,
              totalProfit: comboProfit,
              platformCounts: { [orderPlatform]: 1 },
              orderIds: [o.id],
              sampleDates: [orderDate.toLocaleDateString()]
            });
          }
        }
      }

      // 4. Generate Trios (3-item combos)
      if (K >= 3) {
        for (let i = 0; i < K; i++) {
          for (let j = i + 1; j < K; j++) {
            for (let k = j + 1; k < K; k++) {
              const itemA = cappedItems[i];
              const itemB = cappedItems[j];
              const itemC = cappedItems[k];
              const comboKey = `trio::${itemA.meta.key}___${itemB.meta.key}___${itemC.meta.key}`;

              const existing = combosMap.get(comboKey);
              const comboSales = itemA.sales + itemB.sales + itemC.sales;
              const comboProfit = itemA.profit + itemB.profit + itemC.profit;

              if (existing) {
                existing.orderCount++;
                existing.totalSales += comboSales;
                existing.totalProfit += comboProfit;
                existing.platformCounts[orderPlatform] = (existing.platformCounts[orderPlatform] || 0) + 1;
                if (existing.orderIds.length < 5) existing.orderIds.push(o.id);
                if (existing.sampleDates.length < 3) existing.sampleDates.push(orderDate.toLocaleDateString());
              } else {
                combosMap.set(comboKey, {
                  items: [itemA.meta, itemB.meta, itemC.meta],
                  size: 3,
                  orderCount: 1,
                  totalSales: comboSales,
                  totalProfit: comboProfit,
                  platformCounts: { [orderPlatform]: 1 },
                  orderIds: [o.id],
                  sampleDates: [orderDate.toLocaleDateString()]
                });
              }
            }
          }
        }
      }
    });

    // 5. Convert accumulated combos to full rich records
    const allCombos: ComboRecord[] = [];

    combosMap.forEach((c, id) => {
      // Find top platform
      let topPlatform = 'Direct';
      let maxPlatformCount = 0;
      Object.entries(c.platformCounts).forEach(([plat, cnt]) => {
        if (cnt > maxPlatformCount) {
          maxPlatformCount = cnt;
          topPlatform = plat;
        }
      });

      const regularSum = c.items.reduce((acc, it) => acc + (it.unitPrice || 0), 0);
      // Suggested Bundle Price: ~10% off rounded nicely to ending in 9 or 0
      let suggestedPrice = regularSum > 0 ? Math.round((regularSum * 0.9) / 10) * 10 - 1 : 0;
      if (suggestedPrice <= 0 || suggestedPrice >= regularSum) {
        suggestedPrice = Math.max(regularSum - 20, Math.round(regularSum * 0.9));
      }
      const savings = Math.max(regularSum - suggestedPrice, 0);
      const discountPct = regularSum > 0 ? Math.round((savings / regularSum) * 100) : 10;

      const basketPenetration = multiItemOrdersCount > 0 ? (c.orderCount / multiItemOrdersCount) * 100 : 0;
      const overallSupport = totalFilteredOrders > 0 ? (c.orderCount / totalFilteredOrders) * 100 : 0;

      allCombos.push({
        id,
        items: c.items,
        itemNames: c.items.map((it) => it.name),
        size: c.size,
        orderCount: c.orderCount,
        basketPenetration: Math.round(basketPenetration * 10) / 10,
        overallSupport: Math.round(overallSupport * 10) / 10,
        totalSales: Math.round(c.totalSales),
        totalProfit: Math.round(c.totalProfit),
        avgOrderValue: c.orderCount > 0 ? Math.round(c.totalSales / c.orderCount) : 0,
        regularPriceSum: Math.round(regularSum),
        suggestedBundlePrice: Math.round(suggestedPrice),
        bundleSavings: Math.round(savings),
        discountPercentage: discountPct,
        topPlatform,
        platformCounts: c.platformCounts,
        orderIds: c.orderIds,
        sampleDates: c.sampleDates
      });
    });

    return {
      allCombos,
      itemOrderCounts,
      totalFilteredOrders,
      singleItemOrdersCount,
      multiItemOrdersCount,
      totalItemsInOrders,
      totalOrderSalesInScope
    };
  }, [
    orders,
    resolvedDateRange,
    selectedPlatform,
    groupingMode,
    foodItemLookup,
    commissionMap
  ]);

  // ==========================================
  // FILTERED & SORTED COMBOS
  // ==========================================
  const displayedCombos = useMemo(() => {
    let list = basketAnalysis.allCombos;

    // Filter by size
    if (comboSizeFilter === '2') {
      list = list.filter((c) => c.size === 2);
    } else if (comboSizeFilter === '3') {
      list = list.filter((c) => c.size === 3);
    }

    // Filter by min orders
    if (minOrders > 1) {
      list = list.filter((c) => c.orderCount >= minOrders);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = safeLower(searchQuery);
      list = list.filter((c) => c.items.some((it) => safeLower(it.name).includes(q)));
    }

    // Sort
    const sorted = [...list].sort((a, b) => {
      if (sortBy === 'frequency') {
        if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
        return b.totalSales - a.totalSales;
      }
      if (sortBy === 'sales') {
        if (b.totalSales !== a.totalSales) return b.totalSales - a.totalSales;
        return b.orderCount - a.orderCount;
      }
      if (sortBy === 'profit') {
        if (b.totalProfit !== a.totalProfit) return b.totalProfit - a.totalProfit;
        return b.orderCount - a.orderCount;
      }
      // 'affinity'
      if (b.basketPenetration !== a.basketPenetration) return b.basketPenetration - a.basketPenetration;
      return b.orderCount - a.orderCount;
    });

    return sorted;
  }, [basketAnalysis.allCombos, comboSizeFilter, minOrders, searchQuery, sortBy]);

  // Top 10 for graphical visualizer
  const top10Combos = useMemo(() => {
    return displayedCombos.slice(0, 10);
  }, [displayedCombos]);

  // Max values for relative bar graph widths
  const maxMetricVal = useMemo(() => {
    if (top10Combos.length === 0) return 1;
    if (chartMetric === 'count') {
      return Math.max(...top10Combos.map((c) => c.orderCount), 1);
    }
    if (chartMetric === 'sales') {
      return Math.max(...top10Combos.map((c) => c.totalSales), 1);
    }
    return Math.max(...top10Combos.map((c) => c.totalProfit), 1);
  }, [top10Combos, chartMetric]);

  // ==========================================
  // 2D CO-OCCURRENCE AFFINITY MATRIX (HEATMAP)
  // Top 7 most popular dishes co-ordering grid
  // ==========================================
  const affinityMatrixData = useMemo(() => {
    // Pick top 7 individual items by order frequency
    const itemEntries = Array.from(basketAnalysis.itemOrderCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);

    if (itemEntries.length < 2) return null;

    // Lookup item details
    const matrixItems = itemEntries.map(([key, count]) => {
      // Find a representative meta
      let meta: ComboItemMeta | null = null;
      for (const c of basketAnalysis.allCombos) {
        const found = c.items.find((it) => it.key === key);
        if (found) {
          meta = found;
          break;
        }
      }
      return {
        key,
        name: meta?.name || key,
        foodType: meta?.foodType || 'non-veg',
        individualCount: count
      };
    });

    // Build 2D grid
    // grid[rowIdx][colIdx] = co-occurrence count
    let maxCoOccurrence = 1;
    const grid: number[][] = matrixItems.map((rowItem) => {
      return matrixItems.map((colItem) => {
        if (rowItem.key === colItem.key) {
          return rowItem.individualCount;
        }
        // Find pair combo
        const pair = basketAnalysis.allCombos.find(
          (c) =>
            c.size === 2 &&
            c.items.some((it) => it.key === rowItem.key) &&
            c.items.some((it) => it.key === colItem.key)
        );
        const cnt = pair ? pair.orderCount : 0;
        if (cnt > maxCoOccurrence) maxCoOccurrence = cnt;
        return cnt;
      });
    });

    return {
      items: matrixItems,
      grid,
      maxCoOccurrence
    };
  }, [basketAnalysis]);

  // Overall KPI highlights
  const topCombo = displayedCombos.length > 0 ? displayedCombos[0] : null;
  const multiBasketRate =
    basketAnalysis.totalFilteredOrders > 0
      ? Math.round((basketAnalysis.multiItemOrdersCount / basketAnalysis.totalFilteredOrders) * 100)
      : 0;
  const avgItemsPerOrder =
    basketAnalysis.totalFilteredOrders > 0
      ? (basketAnalysis.totalItemsInOrders / basketAnalysis.totalFilteredOrders).toFixed(1)
      : '0.0';
  const totalCombosRevenue = useMemo(() => {
    return displayedCombos.reduce((acc, curr) => acc + curr.totalSales, 0);
  }, [displayedCombos]);

  return (
    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-4 md:p-6 shadow-2xl space-y-6 text-zinc-100">
      {/* =========================================================================
          HEADER & DATA CONTROLS
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-zinc-900">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2">
                Best Combo Orders & Basket Intelligence
                <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-300 border border-amber-500/30">
                  AI Pair Mining
                </span>
              </h2>
              <p className="text-xs md:text-sm text-zinc-400 font-medium">
                Detect dishes and beverages most frequently ordered together to design lucrative menu combos, bundle
                offers, and cross-sell promotions.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-amber-400' : ''}`} />
              <span>Refresh</span>
            </button>
          )}

          {/* Quick Stats Pill */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs font-semibold text-zinc-300">
            <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            <span>
              <strong className="text-white">{displayedCombos.length}</strong> Combos Found
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          CONTROL BAR: DATE, PLATFORM, COMBO SIZE, GROUPING, SEARCH
          ========================================================================= */}
      <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Time Filter */}
          <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800">
            <Calendar className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Period:</span>
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as any)}
              className="bg-transparent text-xs font-bold text-zinc-100 focus:outline-none cursor-pointer pr-2"
            >
              <option value="this_month" className="bg-zinc-900">This Month</option>
              <option value="last_month" className="bg-zinc-900">Last Month</option>
              <option value="this_week" className="bg-zinc-900">This Week</option>
              <option value="last_week" className="bg-zinc-900">Last Week</option>
              <option value="today" className="bg-zinc-900">Today</option>
              <option value="yesterday" className="bg-zinc-900">Yesterday</option>
              <option value="all" className="bg-zinc-900">All Time</option>
              <option value="custom" className="bg-zinc-900">Custom Date Range...</option>
            </select>
          </div>

          {/* Custom Date Pickers */}
          {timeFilter === 'custom' && (
            <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 text-xs">
              <span className="text-zinc-500 font-bold">From:</span>
              <input
                type="date"
                value={customFromDate}
                onChange={(e) => setCustomFromDate(e.target.value)}
                className="bg-zinc-800 text-zinc-200 px-2 py-0.5 rounded text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
              />
              <span className="text-zinc-500 font-bold">To:</span>
              <input
                type="date"
                value={customToDate}
                onChange={(e) => setCustomToDate(e.target.value)}
                className="bg-zinc-800 text-zinc-200 px-2 py-0.5 rounded text-xs focus:outline-none focus:ring-1 focus:ring-amber-400"
              />
            </div>
          )}

          {/* Platform Filter */}
          <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Channel:</span>
            <select
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="bg-transparent text-xs font-bold text-zinc-100 focus:outline-none cursor-pointer pr-2"
            >
              <option value="ALL" className="bg-zinc-900">All Platforms</option>
              {availablePlatforms.map((plat) => (
                <option key={plat} value={plat} className="bg-zinc-900">
                  {plat}
                </option>
              ))}
            </select>
          </div>

          {/* Combo Size Filter */}
          <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Size:</span>
            <select
              value={comboSizeFilter}
              onChange={(e) => setComboSizeFilter(e.target.value as any)}
              className="bg-transparent text-xs font-bold text-zinc-100 focus:outline-none cursor-pointer pr-2"
            >
              <option value="all" className="bg-zinc-900">All Sizes (Pairs & Trios)</option>
              <option value="2" className="bg-zinc-900">2-Item Pairs (A + B)</option>
              <option value="3" className="bg-zinc-900">3-Item Trios (A + B + C)</option>
            </select>
          </div>

          {/* Grouping Mode: Food Item vs Variant */}
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setGroupingMode('item')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                groupingMode === 'item' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
              }`}
              title="Combine variants under the food item (e.g. Biryani + Coke)"
            >
              By Food Item
            </button>
            <button
              type="button"
              onClick={() => setGroupingMode('variant')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                groupingMode === 'variant' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
              }`}
              title="Keep exact variants separate (e.g. Biryani [Full] + Coke [500ml])"
            >
              By Variant
            </button>
          </div>

          {/* Min Orders Slider/Selector */}
          <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 text-xs">
            <span className="text-zinc-400 font-semibold uppercase">Min Orders:</span>
            <select
              value={minOrders}
              onChange={(e) => setMinOrders(Number(e.target.value))}
              className="bg-transparent font-bold text-amber-400 focus:outline-none cursor-pointer"
            >
              <option value={1} className="bg-zinc-900">1+ orders</option>
              <option value={2} className="bg-zinc-900">2+ orders</option>
              <option value={3} className="bg-zinc-900">3+ orders</option>
              <option value={5} className="bg-zinc-900">5+ orders</option>
              <option value={10} className="bg-zinc-900">10+ orders</option>
            </select>
          </div>
        </div>

        {/* Secondary controls row: Search & Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/60">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Search dishes in combos (e.g. Biryani, Burger, Coke)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900/90 text-xs font-medium text-zinc-200 placeholder-zinc-500 pl-9 pr-3 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-amber-400 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Sort By:</span>
            <div className="flex items-center bg-zinc-900 rounded-xl p-0.5 border border-zinc-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => setSortBy('frequency')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  sortBy === 'frequency' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Frequency
              </button>
              <button
                type="button"
                onClick={() => setSortBy('sales')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  sortBy === 'sales' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setSortBy('profit')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  sortBy === 'profit' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Profit
              </button>
              <button
                type="button"
                onClick={() => setSortBy('affinity')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  sortBy === 'affinity' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Affinity %
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          HERO INSIGHT KPI SUMMARY CARDS
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Top Recommended Combo */}
        <div className="bg-gradient-to-br from-amber-950/30 via-zinc-900 to-zinc-900 border border-amber-500/20 rounded-2xl p-4.5 space-y-2 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              #1 Ranked Combo
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-400/10 text-amber-300 border border-amber-400/20">
              {topCombo ? `${topCombo.orderCount} Orders` : 'N/A'}
            </span>
          </div>
          <div>
            <div className="text-base font-extrabold text-white truncate" title={topCombo?.itemNames.join(' + ') || 'None'}>
              {topCombo ? topCombo.itemNames.join(' + ') : 'No Combos Yet'}
            </div>
            <div className="text-xs text-zinc-400 flex items-center gap-2 mt-0.5">
              <span>Revenue: <strong className="text-emerald-400">{topCombo ? formatINR(topCombo.totalSales) : '₹0'}</strong></span>
              <span>•</span>
              <span className="text-amber-300 font-semibold">{topCombo ? `${topCombo.basketPenetration}% of baskets` : '0%'}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Basket Conversion Rate */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4.5 space-y-2 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-sky-400" />
              Multi-Item Baskets
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-sky-400/10 text-sky-300 border border-sky-400/20">
              {multiBasketRate}%
            </span>
          </div>
          <div>
            <div className="text-2xl font-black text-white">
              {basketAnalysis.multiItemOrdersCount}{' '}
              <span className="text-xs font-normal text-zinc-400">/ {basketAnalysis.totalFilteredOrders} orders</span>
            </div>
            <div className="text-xs text-zinc-400 mt-0.5">
              {basketAnalysis.singleItemOrdersCount} orders had only 1 item
            </div>
          </div>
        </div>

        {/* Card 3: Total Combo Revenue */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4.5 space-y-2 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Combo Sales Volume
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-400/10 text-emerald-300 border border-emerald-400/20">
              Filtered
            </span>
          </div>
          <div>
            <div className="text-2xl font-black text-emerald-400">
              {formatINR(totalCombosRevenue)}
            </div>
            <div className="text-xs text-zinc-400 mt-0.5">
              Average basket ticket: <strong className="text-white">{topCombo ? formatINR(topCombo.avgOrderValue) : '₹0'}</strong>
            </div>
          </div>
        </div>

        {/* Card 4: Avg Basket Size */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4.5 space-y-2 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Avg Dishes Per Order
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-purple-400/10 text-purple-300 border border-purple-400/20">
              Intensity
            </span>
          </div>
          <div>
            <div className="text-2xl font-black text-white">
              {avgItemsPerOrder}{' '}
              <span className="text-xs font-normal text-zinc-400">items/order</span>
            </div>
            <div className="text-xs text-zinc-400 mt-0.5">
              Total items sold: <strong className="text-zinc-200">{basketAnalysis.totalItemsInOrders}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          VIEW MODE TOGGLES (LEADERBOARD / AFFINITY MATRIX / SMART CARDS / LEDGER)
          ========================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 bg-zinc-900 p-1.5 rounded-2xl border border-zinc-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveViewSection('visual')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition cursor-pointer ${
              activeViewSection === 'visual'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg shadow-amber-500/20'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Ranked Visual Leaderboard</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveViewSection('cards')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition cursor-pointer ${
              activeViewSection === 'cards'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg shadow-amber-500/20'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Smart Combo Bundles</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/20 text-black font-extrabold">
              Launch
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveViewSection('matrix')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition cursor-pointer ${
              activeViewSection === 'matrix'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg shadow-amber-500/20'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Grid className="w-4 h-4" />
            <span>Affinity Matrix (Heatmap)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveViewSection('ledger')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition cursor-pointer ${
              activeViewSection === 'ledger'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg shadow-amber-500/20'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Detailed Ledger Table</span>
          </button>
        </div>

        {/* Info label */}
        <div className="text-xs text-zinc-400 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-zinc-500" />
          <span>Showing data for <strong>{resolvedDateRange.label}</strong></span>
        </div>
      </div>

      {/* =========================================================================
          SECTION 1: RANKED GRAPHICAL LEADERBOARD (BAR GRAPH & PROGRESS METRICS)
          ========================================================================= */}
      {activeViewSection === 'visual' && (
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-5 md:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-400" />
                Top 10 Most Co-Ordered Combinations
              </h3>
              <p className="text-xs text-zinc-400">
                Visual ranking of combinations by order count, customer affinity, and sales impact.
              </p>
            </div>

            {/* Metric Switch for the Bar Graph */}
            <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => setChartMetric('count')}
                className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                  chartMetric === 'count' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                By Orders Count
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('sales')}
                className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                  chartMetric === 'sales' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                By Sales (₹)
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('profit')}
                className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                  chartMetric === 'profit' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                By Profit (₹)
              </button>
            </div>
          </div>

          {top10Combos.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-zinc-300">No combo orders found in this period</p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Try selecting "All Time" or adjusting the Minimum Orders filter to discover co-occurrences across more orders.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTimeFilter('all');
                  setMinOrders(1);
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition"
              >
                Reset to All Time
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {top10Combos.map((combo, idx) => {
                const rank = idx + 1;
                const metricValue =
                  chartMetric === 'count'
                    ? combo.orderCount
                    : chartMetric === 'sales'
                    ? combo.totalSales
                    : combo.totalProfit;

                const pct = Math.max(Math.min((metricValue / maxMetricVal) * 100, 100), 4);

                const rankBadgeClass =
                  rank === 1
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-amber-500/20'
                    : rank === 2
                    ? 'bg-slate-300/20 text-slate-200 border-slate-300/40'
                    : rank === 3
                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                    : 'bg-zinc-800 text-zinc-400 border-zinc-700';

                return (
                  <div
                    key={combo.id}
                    onClick={() => setInspectedCombo(combo)}
                    className="group bg-zinc-900/40 hover:bg-zinc-900 border border-zinc-800/80 hover:border-amber-500/40 rounded-2xl p-4 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-lg space-y-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      {/* Left: Rank & Combo Items */}
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black border ${rankBadgeClass} shrink-0`}
                        >
                          #{rank}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {combo.items.map((it, itemIdx) => {
                            const badge = getFoodTypeBadge(it.foodType);
                            return (
                              <React.Fragment key={it.key || itemIdx}>
                                {itemIdx > 0 && (
                                  <span className="text-amber-400 font-extrabold text-sm px-1">+</span>
                                )}
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border ${badge.borderColor} ${badge.bgColor} ${badge.textColor}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dotColor}`} />
                                  <span>{it.name}</span>
                                </span>
                              </React.Fragment>
                            );
                          })}

                          <span className="text-[10px] px-2 py-0.5 rounded-md font-extrabold uppercase bg-zinc-800 text-zinc-400 ml-1">
                            {combo.size}-Item Combo
                          </span>
                        </div>
                      </div>

                      {/* Right: Key Figures */}
                      <div className="flex items-center gap-4 text-xs shrink-0">
                        <div className="text-right">
                          <div className="text-zinc-400 text-[11px] font-semibold">Frequency</div>
                          <div className="font-extrabold text-white text-sm">
                            {combo.orderCount}{' '}
                            <span className="text-[10px] text-amber-400 font-bold">({combo.basketPenetration}%)</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-zinc-400 text-[11px] font-semibold">Gross Sales</div>
                          <div className="font-extrabold text-emerald-400 text-sm">
                            {formatINR(combo.totalSales)}
                          </div>
                        </div>

                        <div className="text-right hidden sm:block">
                          <div className="text-zinc-400 text-[11px] font-semibold">Est. Profit</div>
                          <div className="font-extrabold text-amber-300 text-sm">
                            {formatINR(combo.totalProfit)}
                          </div>
                        </div>

                        <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-amber-400 group-hover:translate-x-1 transition" />
                      </div>
                    </div>

                    {/* Proportional Graphic Bar */}
                    <div className="space-y-1.5">
                      <div className="w-full bg-zinc-800/80 rounded-full h-2.5 overflow-hidden p-0.5">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-400 font-medium">
                        <span className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          Top Channel: <strong className="text-zinc-200">{combo.topPlatform}</strong>
                        </span>
                        <span>
                          Avg Order Value: <strong className="text-zinc-200">{formatINR(combo.avgOrderValue)}</strong>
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

      {/* =========================================================================
          SECTION 2: SMART COMBO BUNDLE CARDS (READY TO LAUNCH IN MENU)
          ========================================================================= */}
      {activeViewSection === 'cards' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-yellow-400" />
                Recommended Menu Combos Ready for Launch
              </h3>
              <p className="text-xs text-zinc-400">
                Actionable bundles with pre-calculated discount incentives and profit projections based on customer demand.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedCombos.slice(0, 6).map((combo, idx) => {
              const rank = idx + 1;
              return (
                <div
                  key={combo.id}
                  className="bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800 hover:border-amber-500/50 rounded-3xl p-5 transition shadow-lg hover:shadow-amber-500/10 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                        <Trophy className="w-3 h-3" />
                        Bundle #{rank}
                      </span>
                      <span className="text-xs font-extrabold text-zinc-400">
                        {combo.orderCount} orders placed
                      </span>
                    </div>

                    {/* Dish Items In Combo */}
                    <div className="space-y-2 py-2">
                      {combo.items.map((it, itemIdx) => {
                        const badge = getFoodTypeBadge(it.foodType);
                        return (
                          <div
                            key={it.key || itemIdx}
                            className="flex items-center justify-between bg-zinc-900/80 px-3 py-2 rounded-xl border border-zinc-800 text-xs"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span className={`w-2 h-2 rounded-full ${badge.dotColor} shrink-0`} />
                              <span className="font-bold text-white truncate">{it.name}</span>
                            </div>
                            <span className="text-zinc-400 font-semibold shrink-0">
                              {it.unitPrice > 0 ? formatINR(it.unitPrice) : 'Menu Price'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Pricing Incentive */}
                    <div className="bg-zinc-900/90 rounded-2xl p-3.5 border border-zinc-800/80 space-y-2">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Individual Menu Total:</span>
                        <span className="line-through">{formatINR(combo.regularPriceSum)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-zinc-300">Suggested Combo:</span>
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            Save {combo.discountPercentage}%
                          </span>
                        </div>
                        <span className="text-lg font-black text-amber-400">
                          {formatINR(combo.suggestedBundlePrice)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer & Action Suggestion */}
                  <div className="space-y-3 pt-2 border-t border-zinc-800/80">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>Customer Affinity:</span>
                      <strong className="text-amber-300">{combo.basketPenetration}% of baskets</strong>
                    </div>

                    <div className="p-2.5 rounded-xl bg-amber-500/5 border border-amber-500/20 text-[11px] text-zinc-300">
                      💡 <strong>Launch Tip:</strong> Create this as a single combo item on <strong>{combo.topPlatform}</strong> at {formatINR(combo.suggestedBundlePrice)} to increase average order volume.
                    </div>

                    <button
                      type="button"
                      onClick={() => setInspectedCombo(combo)}
                      className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs transition cursor-pointer"
                    >
                      Inspect Combo Breakdown
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 3: ITEM AFFINITY CORRELATION MATRIX (HEATMAP)
          ========================================================================= */}
      {activeViewSection === 'matrix' && (
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-5 md:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Grid className="w-4 h-4 text-amber-400" />
                Item-to-Item Co-Occurrence Affinity Matrix (Heatmap)
              </h3>
              <p className="text-xs text-zinc-400">
                Symmetric cross-tabulation showing how frequently the top dishes are ordered simultaneously in the same bill.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-zinc-900 border border-zinc-700" /> Low
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-600/40 border border-amber-500/40" /> Medium
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 border border-amber-300" /> High
              </span>
            </div>
          </div>

          {!affinityMatrixData || affinityMatrixData.items.length < 2 ? (
            <div className="text-center py-12 text-zinc-400 text-xs font-semibold">
              Not enough distinct multi-item orders in this period to build the correlation matrix. Try expanding the date range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr>
                    <th className="p-3 text-zinc-500 font-bold uppercase text-[10px] bg-zinc-950/60 rounded-tl-xl border-b border-zinc-800">
                      Dishes
                    </th>
                    {affinityMatrixData.items.map((colItem) => (
                      <th
                        key={colItem.key}
                        className="p-3 text-center text-zinc-300 font-extrabold max-w-[120px] truncate border-b border-zinc-800 bg-zinc-950/60"
                        title={colItem.name}
                      >
                        <div className="truncate">{colItem.name}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {affinityMatrixData.items.map((rowItem, rIdx) => (
                    <tr key={rowItem.key} className="border-b border-zinc-800/60">
                      <td className="p-3 font-extrabold text-white max-w-[160px] truncate bg-zinc-950/30" title={rowItem.name}>
                        <div className="flex items-center gap-2 truncate">
                          <span className={`w-2 h-2 rounded-full ${getFoodTypeBadge(rowItem.foodType).dotColor} shrink-0`} />
                          <span className="truncate">{rowItem.name}</span>
                        </div>
                      </td>
                      {affinityMatrixData.items.map((colItem, cIdx) => {
                        const val = affinityMatrixData.grid[rIdx][cIdx];
                        const isDiag = rIdx === cIdx;
                        const intensity = isDiag ? 0 : Math.min(val / (affinityMatrixData.maxCoOccurrence || 1), 1);

                        // Cell styling based on intensity
                        let cellBg = 'bg-zinc-900/40 text-zinc-500';
                        if (isDiag) {
                          cellBg = 'bg-zinc-800/30 text-zinc-400 font-normal italic';
                        } else if (val > 0) {
                          if (intensity > 0.6) {
                            cellBg = 'bg-amber-400 text-black font-black shadow-inner shadow-amber-300';
                          } else if (intensity > 0.3) {
                            cellBg = 'bg-amber-500/40 text-amber-200 font-bold border border-amber-500/30';
                          } else {
                            cellBg = 'bg-amber-950/30 text-amber-400 font-semibold';
                          }
                        }

                        return (
                          <td
                            key={colItem.key}
                            className={`p-3 text-center transition cursor-default ${cellBg}`}
                            title={
                              isDiag
                                ? `${rowItem.name}: Total ${val} individual orders`
                                : `${rowItem.name} + ${colItem.name}: Co-ordered ${val} times`
                            }
                          >
                            <div className="font-extrabold">{val > 0 ? val : '-'}</div>
                            {isDiag && <span className="text-[9px] block uppercase text-zinc-500">Solo</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          SECTION 4: DETAILED LEDGER TABLE
          ========================================================================= */}
      {activeViewSection === 'ledger' && (
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-5 md:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                Comprehensive Combo Ledger ({displayedCombos.length} Matches)
              </h3>
              <p className="text-xs text-zinc-400">
                All co-occurring combinations sorted by {sortBy}. Click any row to view individual order details.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400 uppercase text-[10px] font-black tracking-wider">
                  <th className="py-3 px-3 w-12 text-center">Rank</th>
                  <th className="py-3 px-3">Combination Items</th>
                  <th className="py-3 px-3 w-20 text-center">Size</th>
                  <th className="py-3 px-3 text-right">Orders</th>
                  <th className="py-3 px-3 text-right">Basket %</th>
                  <th className="py-3 px-3 text-right">Sales (₹)</th>
                  <th className="py-3 px-3 text-right">Profit (₹)</th>
                  <th className="py-3 px-3 text-right">Avg Ticket</th>
                  <th className="py-3 px-3 text-center">Top Platform</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {displayedCombos.map((combo, idx) => {
                  const rank = idx + 1;
                  return (
                    <tr
                      key={combo.id}
                      onClick={() => setInspectedCombo(combo)}
                      className="hover:bg-zinc-800/40 transition cursor-pointer group"
                    >
                      <td className="py-3 px-3 text-center font-black text-zinc-500 group-hover:text-amber-400">
                        #{rank}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-bold text-white">
                          {combo.items.map((it, itemIdx) => {
                            const badge = getFoodTypeBadge(it.foodType);
                            return (
                              <React.Fragment key={it.key || itemIdx}>
                                {itemIdx > 0 && <span className="text-amber-400 font-extrabold">+</span>}
                                <span className="inline-flex items-center gap-1 bg-zinc-900 px-2 py-0.5 rounded-md border border-zinc-800">
                                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dotColor}`} />
                                  <span>{it.name}</span>
                                </span>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                          {combo.size} Dishes
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-black text-amber-400">
                        {combo.orderCount}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-zinc-300">
                        {combo.basketPenetration}%
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-emerald-400">
                        {formatINR(combo.totalSales)}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-amber-300">
                        {formatINR(combo.totalProfit)}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-zinc-400">
                        {formatINR(combo.avgOrderValue)}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-zinc-300">
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[11px]">
                          {combo.topPlatform}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-amber-500 hover:text-black text-zinc-300 font-bold text-xs transition"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: DEEP DIVE INSPECTION MODAL FOR A SELECTED COMBO
          ========================================================================= */}
      {inspectedCombo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl max-w-xl w-full p-6 space-y-5 shadow-2xl relative animate-in fade-in zoom-in duration-150">
            <button
              type="button"
              onClick={() => setInspectedCombo(null)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 border border-amber-400/30">
                Combo Intelligence Card
              </span>
              <h3 className="text-lg font-black text-white mt-1">
                {inspectedCombo.itemNames.join(' + ')}
              </h3>
              <p className="text-xs text-zinc-400">
                Appeared in <strong>{inspectedCombo.orderCount} orders</strong> ({inspectedCombo.basketPenetration}% of all multi-item orders).
              </p>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-zinc-950/80 p-3 rounded-2xl border border-zinc-800 text-center">
                <div className="text-[10px] font-bold text-zinc-500 uppercase">Gross Sales</div>
                <div className="text-base font-black text-emerald-400">{formatINR(inspectedCombo.totalSales)}</div>
              </div>
              <div className="bg-zinc-950/80 p-3 rounded-2xl border border-zinc-800 text-center">
                <div className="text-[10px] font-bold text-zinc-500 uppercase">Est. Profit</div>
                <div className="text-base font-black text-amber-400">{formatINR(inspectedCombo.totalProfit)}</div>
              </div>
              <div className="bg-zinc-950/80 p-3 rounded-2xl border border-zinc-800 text-center">
                <div className="text-[10px] font-bold text-zinc-500 uppercase">Avg Order Ticket</div>
                <div className="text-base font-black text-white">{formatINR(inspectedCombo.avgOrderValue)}</div>
              </div>
            </div>

            {/* Platform breakdown */}
            <div className="bg-zinc-950/50 p-4 rounded-2xl border border-zinc-800 space-y-2">
              <div className="text-xs font-bold text-zinc-300">Channel Distribution</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(inspectedCombo.platformCounts).map(([plat, cnt]) => {
                  const pct = Math.round((cnt / inspectedCombo.orderCount) * 100);
                  return (
                    <div
                      key={plat}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
                    >
                      <span className="font-bold text-white">{plat}:</span>
                      <span className="text-amber-400 font-extrabold">{cnt} orders</span>
                      <span className="text-zinc-500 text-[10px]">({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recommended Combo Pricing Action */}
            <div className="bg-gradient-to-r from-amber-500/10 to-yellow-500/10 p-4 rounded-2xl border border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Recommended Combo Deal
                </span>
                <span className="text-xs text-zinc-400">Save {inspectedCombo.discountPercentage}%</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">
                  Separate Items Total: <span className="line-through">{formatINR(inspectedCombo.regularPriceSum)}</span>
                </span>
                <span className="text-base font-black text-amber-400">
                  {formatINR(inspectedCombo.suggestedBundlePrice)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInspectedCombo(null)}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BestCombosTab;
