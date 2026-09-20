import React, { useState, useMemo, useCallback } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  IndianRupee,
  Layers,
  Search,
  ChevronDown,
  RefreshCw,
  Check,
  Tag,
  BarChart3,
  Activity,
  MousePointerClick
} from 'lucide-react';

export interface FoodVariant {
  id?: number | string;
  name?: string;
  variantName?: string;
  price?: number | string;
}

export interface ChannelPriceItem {
  id?: number | string;
  channelName?: string;
  platform?: string;
  price?: number;
  commissionPercentage?: number;
  profitAmount?: number;
}

export interface FoodItem {
  id: number;
  name: string;
  foodType?: 'veg' | 'non-veg' | 'egg' | string;
  price?: number | string;
  linkedIngredients?: unknown[];
  linkedPackagings?: unknown[];
  variants?: FoodVariant[];
  conditions?: { name: string; percentage: number }[];
  channelPrices?: ChannelPriceItem[];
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

interface PriceHistoryTabProps {
  orders: Order[];
  foodItems: FoodItem[];
  availablePlatforms: string[];
  deliveryAppsList?: Array<{ id: number; name: string; commission: number }>;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const PriceHistoryTab: React.FC<PriceHistoryTabProps> = ({
  orders,
  foodItems,
  availablePlatforms,
  deliveryAppsList = [],
  onRefresh,
  isLoading = false
}) => {
  // 1. Compile exhaustive list of food items (from catalog + historical orders)
  const allAvailableItems = useMemo(() => {
    const map = new Map<
      string,
      { id: number; name: string; foodType?: string; basePrice?: number; rawItem?: FoodItem }
    >();

    // Catalog items
    foodItems.forEach((item) => {
      const key = String(item.name || '').trim().toLowerCase();
      if (!key) return;
      map.set(key, {
        id: item.id,
        name: item.name,
        foodType: item.foodType,
        basePrice: typeof item.price === 'number' ? item.price : parseFloat(String(item.price || 0)) || 0,
        rawItem: item
      });
    });

    // Extract items from orders if not in catalog
    orders.forEach((o) => {
      (o.items || []).forEach((it) => {
        const key = String(it.foodItemName || '').trim().toLowerCase();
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

  // Selected Food Item - By default NO food item is selected!
  const [selectedItemName, setSelectedItemName] = useState<string>('');
  const [itemSearchQuery, setItemSearchQuery] = useState<string>('');
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState<boolean>(false);

  // Active item object (null if no item is selected)
  const activeItemObj = useMemo(() => {
    if (!selectedItemName) return null;
    return allAvailableItems.find(
      (it) => it.name.toLowerCase().trim() === selectedItemName.toLowerCase().trim()
    ) || null;
  }, [allAvailableItems, selectedItemName]);

  // Available variants for the selected item
  const availableVariants = useMemo(() => {
    if (!activeItemObj?.rawItem?.variants || activeItemObj.rawItem.variants.length === 0) {
      return [];
    }
    return activeItemObj.rawItem.variants;
  }, [activeItemObj]);

  const [selectedVariant, setSelectedVariant] = useState<string>('ALL');

  // Handle selecting a food item
  const handleSelectItem = (name: string) => {
    setSelectedItemName(name);
    setSelectedVariant('ALL');
    setIsItemDropdownOpen(false);
    setItemSearchQuery('');
  };

  // Platform Filter
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');

  // Date Filters
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'yesterday' | '7days' | '30days' | 'month' | 'custom'>('all');
  const [fromDate, setFromDate] = useState<string>(todayStr);
  const [toDate, setToDate] = useState<string>(todayStr);

  // Active graph display mode ('both' | 'timeline' | 'price_points')
  const [activeGraphView, setActiveGraphView] = useState<'both' | 'timeline' | 'price_points'>('both');

  // Hover states for interactive tooltips
  const [hoveredTimelineIdx, setHoveredTimelineIdx] = useState<number | null>(null);
  const [hoveredPricePointIdx, setHoveredPricePointIdx] = useState<number | null>(null);

  // Order log search & pagination
  const [orderLogSearch, setOrderLogSearch] = useState<string>('');
  const [orderLogPage, setOrderLogPage] = useState<number>(1);
  const itemsPerPage = 8;

  // Currency Formatter
  const formatINR = (val: number) => '₹' + Math.round(val).toLocaleString('en-IN');

  // Date Range Matcher
  const isOrderInDateRange = useCallback((orderDateStr: string) => {
    if (dateFilter === 'all') return true;
    if (!orderDateStr) return false;
    const od = new Date(orderDateStr);
    if (isNaN(od.getTime())) return false;

    const odStr = `${od.getFullYear()}-${String(od.getMonth() + 1).padStart(2, '0')}-${String(od.getDate()).padStart(2, '0')}`;

    if (dateFilter === 'today') {
      return odStr === todayStr;
    }
    if (dateFilter === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
      return odStr === yStr;
    }
    if (dateFilter === '7days') {
      const past7 = new Date();
      past7.setDate(past7.getDate() - 7);
      return od >= past7;
    }
    if (dateFilter === '30days') {
      const past30 = new Date();
      past30.setDate(past30.getDate() - 30);
      return od >= past30;
    }
    if (dateFilter === 'month') {
      const now = new Date();
      return od.getFullYear() === now.getFullYear() && od.getMonth() === now.getMonth();
    }
    if (dateFilter === 'custom') {
      if (fromDate && odStr < fromDate) return false;
      if (toDate && odStr > toDate) return false;
      return true;
    }
    return true;
  }, [dateFilter, todayStr, fromDate, toDate]);

  // Extract all matching order item rows for the active selection
  interface MatchedOrderItemRow {
    orderId: number;
    orderNumber: string;
    orderMode: string;
    createdAt: string;
    dateStr: string;
    timeStr: string;
    variantName?: string;
    unitPrice: number;
    quantity: number;
    totalPrice: number;
    profitAmount: number;
  }

  const matchedRows: MatchedOrderItemRow[] = useMemo(() => {
    if (!activeItemObj) return [];

    const targetName = activeItemObj.name.trim().toLowerCase();
    const targetId = activeItemObj.id;
    const results: MatchedOrderItemRow[] = [];

    orders.forEach((order) => {
      // 1. Status check: ignore strictly cancelled orders
      if (order.status && order.status.toLowerCase() === 'cancelled') return;

      // 2. Date filter check
      if (!isOrderInDateRange(order.createdAt)) return;

      // 3. Platform filter check
      if (selectedPlatform !== 'ALL') {
        const oPlatform = (order.orderMode || '').trim().toLowerCase();
        if (oPlatform !== selectedPlatform.trim().toLowerCase()) return;
      }

      // 4. Inspect items in this order
      (order.items || []).forEach((item) => {
        const iName = (item.foodItemName || '').trim().toLowerCase();
        const matchesName = iName === targetName;
        const matchesId = targetId > 0 && item.foodItemId === targetId;

        if (!matchesName && !matchesId) return;

        // Variant check
        if (selectedVariant !== 'ALL') {
          const varName = (item.variantName || '').trim().toLowerCase();
          if (varName !== selectedVariant.trim().toLowerCase()) return;
        }

        const qty = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
        const price = Number(item.unitPrice) > 0
          ? Number(item.unitPrice)
          : (Number(item.totalPrice) > 0 ? Number(item.totalPrice) / qty : (activeItemObj.basePrice || 0));
        const sales = Number(item.totalPrice) > 0 ? Number(item.totalPrice) : price * qty;
        const profit = typeof item.profitAmount === 'number'
          ? item.profitAmount
          : Math.round(sales * 0.35 * 100) / 100;

        const d = new Date(order.createdAt);
        const dateStr = !isNaN(d.getTime())
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : '';
        const timeStr = !isNaN(d.getTime())
          ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '';

        results.push({
          orderId: order.id,
          orderNumber: order.orderNumber || `#${order.id}`,
          orderMode: order.orderMode || 'Direct',
          createdAt: order.createdAt,
          dateStr,
          timeStr,
          variantName: item.variantName,
          unitPrice: Math.round(price * 100) / 100,
          quantity: qty,
          totalPrice: Math.round(sales * 100) / 100,
          profitAmount: Math.round(profit * 100) / 100
        });
      });
    });

    // Sort chronologically ascending for graphs
    results.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    return results;
  }, [orders, activeItemObj, selectedVariant, selectedPlatform, isOrderInDateRange]);

  // Summary Metrics (Sales, Profit, Order Count, ASP, etc.)
  const summaryMetrics = useMemo(() => {
    let totalSales = 0;
    let totalProfit = 0;
    let totalQuantity = 0;
    const orderIdSet = new Set<number>();
    let minPrice = Infinity;
    let maxPrice = -Infinity;

    matchedRows.forEach((r) => {
      totalSales += r.totalPrice;
      totalProfit += r.profitAmount;
      totalQuantity += r.quantity;
      orderIdSet.add(r.orderId);
      if (r.unitPrice < minPrice) minPrice = r.unitPrice;
      if (r.unitPrice > maxPrice) maxPrice = r.unitPrice;
    });

    const orderCount = orderIdSet.size;
    const profitMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;
    const avgSellingPrice = totalQuantity > 0 ? totalSales / totalQuantity : (activeItemObj?.basePrice || 0);

    const latestPrice = matchedRows.length > 0
      ? matchedRows[matchedRows.length - 1].unitPrice
      : (activeItemObj?.basePrice || 0);

    const initialPrice = matchedRows.length > 0
      ? matchedRows[0].unitPrice
      : (activeItemObj?.basePrice || 0);

    const priceChange = latestPrice - initialPrice;
    const priceChangePct = initialPrice > 0 ? (priceChange / initialPrice) * 100 : 0;

    return {
      totalSales: Math.round(totalSales * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      totalQuantity,
      orderCount,
      profitMargin: Math.round(profitMargin * 10) / 10,
      avgSellingPrice: Math.round(avgSellingPrice * 100) / 100,
      minPrice: minPrice === Infinity ? (activeItemObj?.basePrice || 0) : minPrice,
      maxPrice: maxPrice === -Infinity ? (activeItemObj?.basePrice || 0) : maxPrice,
      latestPrice,
      initialPrice,
      priceChange,
      priceChangePct: Math.round(priceChangePct * 10) / 10
    };
  }, [matchedRows, activeItemObj]);

  // =========================================================================
  // GRAPH 1: CHRONOLOGICAL PRICE HISTORY & ORDER VOLUME OVER TIME
  // =========================================================================
  const timelineChartData = useMemo(() => {
    if (matchedRows.length === 0) return { points: [], maxPrice: 0, minPrice: 0, maxOrders: 0 };

    // Group matching records by Date
    const dateMap = new Map<string, {
      dateStr: string;
      label: string;
      totalOrders: number;
      totalQuantity: number;
      totalSales: number;
      totalProfit: number;
      priceSum: number;
      priceCount: number;
      prices: number[];
      platforms: Set<string>;
    }>();

    matchedRows.forEach((r) => {
      const d = new Date(r.createdAt);
      const dateKey = r.dateStr || 'Unknown';
      const label = !isNaN(d.getTime())
        ? d.toLocaleDateString([], { month: 'short', day: 'numeric' })
        : dateKey;

      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, {
          dateStr: dateKey,
          label,
          totalOrders: 0,
          totalQuantity: 0,
          totalSales: 0,
          totalProfit: 0,
          priceSum: 0,
          priceCount: 0,
          prices: [],
          platforms: new Set()
        });
      }

      const entry = dateMap.get(dateKey)!;
      entry.totalOrders += 1;
      entry.totalQuantity += r.quantity;
      entry.totalSales += r.totalPrice;
      entry.totalProfit += r.profitAmount;
      entry.priceSum += r.unitPrice;
      entry.priceCount += 1;
      entry.prices.push(r.unitPrice);
      entry.platforms.add(r.orderMode);
    });

    const points = Array.from(dateMap.values()).map((e) => {
      const avgPrice = e.priceCount > 0 ? Math.round((e.priceSum / e.priceCount) * 100) / 100 : 0;
      return {
        dateStr: e.dateStr,
        label: e.label,
        price: avgPrice,
        latestPrice: e.prices[e.prices.length - 1],
        minPrice: Math.min(...e.prices),
        maxPrice: Math.max(...e.prices),
        orders: e.totalOrders,
        quantity: e.totalQuantity,
        sales: e.totalSales,
        profit: e.totalProfit,
        platforms: Array.from(e.platforms).join(', ')
      };
    });

    // If only 1 date point, duplicate for visual line continuity
    const chartPoints = points.length === 1
      ? [{ ...points[0], label: `${points[0].label} (Start)` }, { ...points[0], label: `${points[0].label} (Current)` }]
      : points;

    let maxP = 0;
    let minP = Infinity;
    let maxO = 0;

    chartPoints.forEach((pt) => {
      if (pt.price > maxP) maxP = pt.price;
      if (pt.price < minP) minP = pt.price;
      if (pt.orders > maxO) maxO = pt.orders;
    });

    if (minP === Infinity) minP = 0;
    if (maxP === 0) maxP = 100;
    if (maxO === 0) maxO = 10;

    return {
      points: chartPoints,
      maxPrice: Math.ceil(maxP * 1.15),
      minPrice: Math.max(0, Math.floor(minP * 0.85)),
      maxOrders: Math.ceil(maxO * 1.25)
    };
  }, [matchedRows]);

  // =========================================================================
  // GRAPH 2: PRICE POINT VS ORDER VOLUME ("In that price how many orders came")
  // =========================================================================
  const pricePointChartData = useMemo(() => {
    if (matchedRows.length === 0) {
      if (activeItemObj && activeItemObj.basePrice) {
        return {
          points: [{
            price: activeItemObj.basePrice,
            orders: 0,
            quantity: 0,
            sales: 0,
            profit: 0,
            sharePct: 0
          }],
          maxOrders: 10,
          maxSales: 1000,
          bestPrice: activeItemObj.basePrice,
          mostProfitablePrice: activeItemObj.basePrice
        };
      }
      return { points: [], maxOrders: 0, maxSales: 0, bestPrice: 0, mostProfitablePrice: 0 };
    }

    const priceMap = new Map<number, {
      price: number;
      orderCount: number;
      quantity: number;
      sales: number;
      profit: number;
      platforms: Set<string>;
    }>();

    let totalOrders = 0;

    matchedRows.forEach((r) => {
      totalOrders += 1;
      const p = r.unitPrice;
      if (!priceMap.has(p)) {
        priceMap.set(p, {
          price: p,
          orderCount: 0,
          quantity: 0,
          sales: 0,
          profit: 0,
          platforms: new Set()
        });
      }
      const entry = priceMap.get(p)!;
      entry.orderCount += 1;
      entry.quantity += r.quantity;
      entry.sales += r.totalPrice;
      entry.profit += r.profitAmount;
      entry.platforms.add(r.orderMode);
    });

    const sortedPricePoints = Array.from(priceMap.values())
      .sort((a, b) => a.price - b.price)
      .map((entry) => ({
        price: entry.price,
        orders: entry.orderCount,
        quantity: entry.quantity,
        sales: Math.round(entry.sales),
        profit: Math.round(entry.profit),
        sharePct: totalOrders > 0 ? Math.round((entry.orderCount / totalOrders) * 100) : 0,
        platforms: Array.from(entry.platforms).join(', ')
      }));

    let maxO = 0;
    let maxS = 0;
    let bestP = sortedPricePoints[0]?.price || 0;
    let maxPCount = -1;
    let mostProfitP = sortedPricePoints[0]?.price || 0;
    let maxPProfit = -1;

    sortedPricePoints.forEach((pt) => {
      if (pt.orders > maxO) maxO = pt.orders;
      if (pt.sales > maxS) maxS = pt.sales;
      if (pt.orders > maxPCount) {
        maxPCount = pt.orders;
        bestP = pt.price;
      }
      if (pt.profit > maxPProfit) {
        maxPProfit = pt.profit;
        mostProfitP = pt.price;
      }
    });

    return {
      points: sortedPricePoints,
      maxOrders: Math.ceil((maxO || 10) * 1.25),
      maxSales: Math.ceil((maxS || 1000) * 1.2),
      bestPrice: bestP,
      mostProfitablePrice: mostProfitP
    };
  }, [matchedRows, activeItemObj]);

  // Filtered Food Items for custom dropdown search
  const filteredSearchItems = useMemo(() => {
    if (!itemSearchQuery.trim()) return allAvailableItems;
    const q = itemSearchQuery.toLowerCase();
    return allAvailableItems.filter((it) => it.name.toLowerCase().includes(q));
  }, [allAvailableItems, itemSearchQuery]);

  // Paginated order log records
  const filteredOrderLogs = useMemo(() => {
    const reversed = [...matchedRows].reverse();
    if (!orderLogSearch.trim()) return reversed;
    const q = orderLogSearch.toLowerCase();
    return reversed.filter(
      (r) =>
        r.orderNumber.toLowerCase().includes(q) ||
        r.orderMode.toLowerCase().includes(q) ||
        r.dateStr.includes(q) ||
        String(r.unitPrice).includes(q)
    );
  }, [matchedRows, orderLogSearch]);

  const totalPages = Math.ceil(filteredOrderLogs.length / itemsPerPage) || 1;
  const paginatedOrderLogs = useMemo(() => {
    const start = (orderLogPage - 1) * itemsPerPage;
    return filteredOrderLogs.slice(start, start + itemsPerPage);
  }, [filteredOrderLogs, orderLogPage]);

  // Platform Channel Prices combining item channelPrices and deliveryAppsList
  const configuredChannelPrices = useMemo(() => {
    const cpList = activeItemObj?.rawItem?.channelPrices || [];
    if (cpList.length > 0) {
      return cpList.map((cp) => ({
        channelName: cp.channelName || cp.platform || 'Platform',
        price: Number(cp.price) || 0,
        commission: Number(cp.commissionPercentage) || 0,
        profit: Number(cp.profitAmount) || 0
      }));
    }

    // If no custom channel prices set, derive from deliveryAppsList
    if (deliveryAppsList.length > 0 && activeItemObj?.basePrice) {
      return deliveryAppsList.map((app) => {
        const comm = app.commission || 0;
        const estCut = activeItemObj.basePrice! * (comm / 100);
        return {
          channelName: app.name,
          price: activeItemObj.basePrice!,
          commission: comm,
          profit: Math.round(activeItemObj.basePrice! - estCut)
        };
      });
    }

    return [];
  }, [activeItemObj, deliveryAppsList]);

  // SVG Chart Dimension Standards
  const svgW = 860;
  const svgH = 300;
  const padLeft = 60;
  const padRight = 60;
  const padTop = 30;
  const padBottom = 45;
  const chartW = svgW - padLeft - padRight;
  const chartH = svgH - padTop - padBottom;

  return (
    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-6">
      {/* =========================================================================
          1. HEADER CONTROLS BAR: FOOD ITEM SELECTION, PLATFORM & DATE FILTERS
          ========================================================================= */}
      <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 pb-5 border-b border-zinc-900">
        {/* Left: Food Item Selection Dropdown & Info */}
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          <div className="relative">
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
              Select Food Item
            </span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsItemDropdownOpen(!isItemDropdownOpen)}
                className={`flex items-center justify-between gap-3 font-semibold text-sm px-4 py-2.5 rounded-2xl border transition cursor-pointer min-w-[260px] md:min-w-[300px] ${
                  activeItemObj
                    ? 'bg-zinc-900 hover:bg-zinc-800 text-white border-zinc-800 focus:border-yellow-400'
                    : 'bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-400 border-yellow-400/40 shadow-lg shadow-yellow-400/5 animate-pulse'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  {activeItemObj ? (
                    <>
                      {/* Food Type Icon */}
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          activeItemObj.foodType === 'veg'
                            ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50'
                            : activeItemObj.foodType === 'egg'
                            ? 'bg-amber-400 shadow-sm shadow-amber-400/50'
                            : 'bg-rose-500 shadow-sm shadow-rose-500/50'
                        }`}
                      />
                      <span className="truncate">{activeItemObj.name}</span>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 text-yellow-400 font-bold">
                      <MousePointerClick className="w-4 h-4" />
                      <span>Select a Food Item...</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {activeItemObj?.basePrice ? (
                    <span className="text-xs bg-yellow-400/10 text-yellow-400 px-2 py-0.5 rounded-lg font-bold border border-yellow-400/20">
                      ₹{activeItemObj.basePrice}
                    </span>
                  ) : null}
                  <ChevronDown className={`w-4 h-4 ${activeItemObj ? 'text-zinc-400' : 'text-yellow-400'} transition-transform ${isItemDropdownOpen ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {/* Custom Searchable Dropdown Popup */}
              {isItemDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsItemDropdownOpen(false)}
                  />
                  <div className="absolute top-full left-0 mt-2 w-80 md:w-96 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl z-50 p-2 space-y-2 backdrop-blur-xl">
                    {/* Search Field */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search food item name..."
                        value={itemSearchQuery}
                        onChange={(e) => setItemSearchQuery(e.target.value)}
                        className="w-full bg-zinc-950 text-xs text-white pl-9 pr-3 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400"
                        autoFocus
                      />
                    </div>

                    {/* Items List */}
                    <div className="max-h-64 overflow-y-auto space-y-1 scrollbar-thin">
                      {filteredSearchItems.length === 0 ? (
                        <div className="p-3 text-center text-xs text-zinc-500">
                          No food items match "{itemSearchQuery}"
                        </div>
                      ) : (
                        filteredSearchItems.map((item) => {
                          const isSelected = item.name === activeItemObj?.name;
                          return (
                            <button
                              key={`${item.id}-${item.name}`}
                              type="button"
                              onClick={() => handleSelectItem(item.name)}
                              className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left text-xs transition cursor-pointer ${
                                isSelected
                                  ? 'bg-yellow-400 text-black font-bold shadow-md shadow-yellow-400/20'
                                  : 'text-zinc-200 hover:bg-zinc-800'
                              }`}
                            >
                              <div className="flex items-center gap-2 truncate">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    item.foodType === 'veg'
                                      ? 'bg-emerald-400'
                                      : item.foodType === 'egg'
                                      ? 'bg-amber-400'
                                      : 'bg-rose-500'
                                  }`}
                                />
                                <span className="truncate">{item.name}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {item.basePrice ? (
                                  <span
                                    className={`text-[11px] px-1.5 py-0.5 rounded font-bold ${
                                      isSelected
                                        ? 'bg-black/20 text-black'
                                        : 'bg-zinc-800 text-yellow-400'
                                    }`}
                                  >
                                    ₹{item.basePrice}
                                  </span>
                                ) : null}
                                {isSelected && <Check className="w-3.5 h-3.5 text-black" />}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Optional Variant Filter (if selected item has variants) */}
          {activeItemObj && availableVariants.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
                Variant
              </span>
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs py-2.5 px-3 rounded-2xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
              >
                <option value="ALL">All Variants</option>
                {availableVariants.map((v, idx) => (
                  <option key={idx} value={v.name || v.variantName}>
                    {v.name || v.variantName} {v.price ? `(₹${v.price})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Right: Platform Filter, Date Presets, and Custom Range */}
        <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto xl:justify-end">
          {/* Platform Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Platform:</span>
            <select
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
            >
              <option value="ALL">All Platforms</option>
              {availablePlatforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Date Filter Presets */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Period:</span>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'all' | 'today' | 'yesterday' | '7days' | '30days' | 'month' | 'custom')}
              className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7days">Last 7 Days</option>
              <option value="30days">Last 30 Days</option>
              <option value="month">This Month</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          {/* Custom Date Pickers */}
          {dateFilter === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-zinc-900 text-zinc-200 text-xs font-semibold py-1.5 px-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
              />
              <span className="text-zinc-500 text-xs">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-zinc-900 text-zinc-200 text-xs font-semibold py-1.5 px-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
              />
            </div>
          )}

          {/* Refresh Button */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Refresh Data"
              className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl transition cursor-pointer disabled:opacity-50 ml-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-yellow-400 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* =========================================================================
          IF NO FOOD ITEM IS SELECTED: SHOW INFORMATIVE EMPTY STATE
          ========================================================================= */}
      {!activeItemObj ? (
        <div className="flex flex-col items-center justify-center py-24 px-6 text-center bg-zinc-900/20 border border-dashed border-zinc-800 rounded-3xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-xl shadow-yellow-400/5">
            <Tag className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h3 className="text-lg md:text-xl font-bold text-white">
              Please Select a Food Item
            </h3>
            <p className="text-xs md:text-sm text-zinc-400">
              Select any dish from the dropdown above to view its sales, profit, order count, and dual price history & demand graphs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsItemDropdownOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-400 text-black text-xs md:text-sm font-bold shadow-lg shadow-yellow-400/20 hover:bg-yellow-300 transition cursor-pointer mt-2"
          >
            <Search className="w-4 h-4" />
            <span>Browse All {allAvailableItems.length} Food Items</span>
          </button>
        </div>
      ) : (
        <>
          {/* =========================================================================
              2. SUMMARY KPI CARDS (SALES, PROFIT, ORDER COUNT, ASP, MARGIN)
              ========================================================================= */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Sales */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1 relative overflow-hidden">
              <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase">
                <span>Total Sales</span>
                <IndianRupee className="w-4 h-4 text-yellow-400" />
              </div>
              <span className="text-xl md:text-2xl font-black text-yellow-400 tracking-tight block">
                {formatINR(summaryMetrics.totalSales)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                From {summaryMetrics.totalQuantity} total units sold
              </span>
            </div>

            {/* Total Profit */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1 relative overflow-hidden">
              <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase">
                <span>Total Profit</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <span className="text-xl md:text-2xl font-black text-white tracking-tight block">
                {formatINR(summaryMetrics.totalProfit)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Net Margin: <strong className="text-emerald-400">{summaryMetrics.profitMargin}%</strong>
              </span>
            </div>

            {/* Order Count */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1 relative overflow-hidden">
              <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase">
                <span>Order Count</span>
                <ShoppingBag className="w-4 h-4 text-cyan-400" />
              </div>
              <span className="text-xl md:text-2xl font-black text-white tracking-tight block">
                {summaryMetrics.orderCount} Orders
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Avg. {summaryMetrics.orderCount > 0 ? (summaryMetrics.totalQuantity / summaryMetrics.orderCount).toFixed(1) : 0} items/order
              </span>
            </div>

            {/* Price Metrics (ASP & Observed Range) */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1 relative overflow-hidden">
              <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase">
                <span>Selling Price</span>
                <Tag className="w-4 h-4 text-purple-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl md:text-2xl font-black text-yellow-400 tracking-tight">
                  {formatINR(summaryMetrics.avgSellingPrice)}
                </span>
                <span className="text-[11px] text-zinc-400 font-medium">ASP</span>
              </div>
              <div className="text-[11px] text-zinc-500 flex items-center justify-between">
                <span>Range: ₹{summaryMetrics.minPrice} – ₹{summaryMetrics.maxPrice}</span>
                {summaryMetrics.priceChange !== 0 && (
                  <span className={`font-bold flex items-center ${summaryMetrics.priceChange > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {summaryMetrics.priceChange > 0 ? '+' : ''}{summaryMetrics.priceChangePct}%
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* View Switcher Controls for Charts */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-yellow-400" />
              <span className="text-sm font-bold text-white tracking-wide">
                Dual Interactive Analytics Graphs
              </span>
            </div>

            <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveGraphView('both')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  activeGraphView === 'both' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Show Both Graphs
              </button>
              <button
                type="button"
                onClick={() => setActiveGraphView('timeline')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                  activeGraphView === 'timeline' ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-yellow-400'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />
                <span>Price History Timeline</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveGraphView('price_points')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                  activeGraphView === 'price_points' ? 'bg-emerald-400 text-black' : 'text-zinc-400 hover:text-emerald-400'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                <span>Orders by Price Point</span>
              </button>
            </div>
          </div>

          {/* =========================================================================
              3. GRAPH 1: CHRONOLOGICAL PRICE HISTORY & ORDERS TIMELINE
              ========================================================================= */}
          {(activeGraphView === 'both' || activeGraphView === 'timeline') && (
            <div className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-yellow-400" />
                    <h3 className="text-sm md:text-base font-bold text-white">
                      Graph 1: Chronological Price History & Order Volume
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Tracking historical selling price fluctuations alongside order demand over dates ({selectedPlatform === 'ALL' ? 'All Platforms' : selectedPlatform})
                  </p>
                </div>

                {/* Legend */}
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <div className="flex items-center gap-1.5 text-yellow-400">
                    <span className="w-3 h-1 rounded-full bg-yellow-400" />
                    <span>Price History (₹)</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-cyan-400">
                    <span className="w-3 h-1 rounded-full bg-cyan-400" />
                    <span>Orders Received</span>
                  </div>
                </div>
              </div>

              {timelineChartData.points.length === 0 ? (
                <div className="py-16 text-center text-zinc-500 text-sm">
                  No historical order points recorded for {activeItemObj.name} under selected filters.
                </div>
              ) : (
                <div className="relative w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-72 select-none overflow-visible"
                    onMouseLeave={() => setHoveredTimelineIdx(null)}
                  >
                    <defs>
                      {/* Price Line Area Gradient */}
                      <linearGradient id="priceLineGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#facc15" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#facc15" stopOpacity="0.0" />
                      </linearGradient>

                      {/* Orders Line Area Gradient */}
                      <linearGradient id="ordersLineGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Gridlines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                      const y = padTop + chartH - pct * chartH;
                      const priceVal = Math.round(
                        timelineChartData.minPrice + pct * (timelineChartData.maxPrice - timelineChartData.minPrice)
                      );
                      const ordersVal = Math.round(pct * timelineChartData.maxOrders);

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
                          {/* Left Axis: Price (₹) */}
                          <text
                            x={padLeft - 8}
                            y={y + 4}
                            fill="#a1a1aa"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="end"
                          >
                            ₹{priceVal}
                          </text>
                          {/* Right Axis: Orders Count */}
                          <text
                            x={svgW - padRight + 8}
                            y={y + 4}
                            fill="#38bdf8"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="start"
                          >
                            {ordersVal}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bottom X Axis Baseline */}
                    <line
                      x1={padLeft}
                      y1={padTop + chartH}
                      x2={svgW - padRight}
                      y2={padTop + chartH}
                      stroke="#3f3f46"
                      strokeWidth="1"
                    />

                    {/* Compute SVG coordinates for points */}
                    {(() => {
                      const pts = timelineChartData.points;
                      const numPts = pts.length;
                      const stepX = numPts > 1 ? chartW / (numPts - 1) : chartW / 2;

                      const priceRange = timelineChartData.maxPrice - timelineChartData.minPrice || 1;
                      const ordersRange = timelineChartData.maxOrders || 1;

                      const coords = pts.map((pt, i) => {
                        const cx = padLeft + (numPts > 1 ? i * stepX : chartW / 2);
                        const cyPrice =
                          padTop + chartH - ((pt.price - timelineChartData.minPrice) / priceRange) * chartH;
                        const cyOrders = padTop + chartH - (pt.orders / ordersRange) * chartH;
                        return { ...pt, cx, cyPrice, cyOrders, index: i };
                      });

                      // Generate SVG smooth paths
                      const pricePath = coords.reduce(
                        (acc, curr, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${curr.cx} ${curr.cyPrice}`,
                        ''
                      );
                      const priceAreaPath = `${pricePath} L ${coords[coords.length - 1].cx} ${padTop + chartH} L ${coords[0].cx} ${padTop + chartH} Z`;

                      const ordersPath = coords.reduce(
                        (acc, curr, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${curr.cx} ${curr.cyOrders}`,
                        ''
                      );
                      const ordersAreaPath = `${ordersPath} L ${coords[coords.length - 1].cx} ${padTop + chartH} L ${coords[0].cx} ${padTop + chartH} Z`;

                      return (
                        <g>
                          {/* Area Fills */}
                          <path d={priceAreaPath} fill="url(#priceLineGrad)" />
                          <path d={ordersAreaPath} fill="url(#ordersLineGrad)" />

                          {/* Orders Line (Cyan) */}
                          <path
                            d={ordersPath}
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {/* Price Line (Yellow) */}
                          <path
                            d={pricePath}
                            fill="none"
                            stroke="#facc15"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {/* Data Dots & Interactive Touch Targets */}
                          {coords.map((c) => {
                            const isHovered = hoveredTimelineIdx === c.index;
                            return (
                              <g key={c.index}>
                                {/* X-axis date labels */}
                                <text
                                  x={c.cx}
                                  y={padTop + chartH + 20}
                                  fill={isHovered ? '#ffffff' : '#71717a'}
                                  fontSize="10"
                                  fontWeight={isHovered ? 'bold' : 'normal'}
                                  textAnchor="middle"
                                >
                                  {c.label}
                                </text>

                                {/* Orders Dot */}
                                <circle
                                  cx={c.cx}
                                  cy={c.cyOrders}
                                  r={isHovered ? 5 : 3.5}
                                  fill="#38bdf8"
                                  stroke="#09090b"
                                  strokeWidth="2"
                                />

                                {/* Price Dot */}
                                <circle
                                  cx={c.cx}
                                  cy={c.cyPrice}
                                  r={isHovered ? 6 : 4.5}
                                  fill="#facc15"
                                  stroke="#09090b"
                                  strokeWidth="2.5"
                                  className="transition-all"
                                />

                                {/* Vertical Crosshair Line on Hover */}
                                {isHovered && (
                                  <line
                                    x1={c.cx}
                                    y1={padTop}
                                    x2={c.cx}
                                    y2={padTop + chartH}
                                    stroke="#facc15"
                                    strokeWidth="1"
                                    strokeDasharray="3 3"
                                    opacity="0.6"
                                  />
                                )}

                                {/* Invisible wide hit target for hover */}
                                <rect
                                  x={c.cx - stepX / 2}
                                  y={padTop}
                                  width={stepX}
                                  height={chartH}
                                  fill="transparent"
                                  className="cursor-pointer"
                                  onMouseEnter={() => setHoveredTimelineIdx(c.index)}
                                />
                              </g>
                            );
                          })}
                        </g>
                      );
                    })()}
                  </svg>

                  {/* Hover Tooltip Overlay */}
                  {hoveredTimelineIdx !== null && timelineChartData.points[hoveredTimelineIdx] && (
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-zinc-950/95 border border-zinc-700 text-white px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md pointer-events-none flex items-center gap-6 z-20">
                      <div>
                        <span className="text-[10px] text-zinc-400 font-bold uppercase block">Date</span>
                        <span className="text-xs font-black text-white">
                          {timelineChartData.points[hoveredTimelineIdx].dateStr}
                        </span>
                      </div>
                      <div className="border-l border-zinc-800 pl-4">
                        <span className="text-[10px] text-yellow-400 font-bold uppercase block">Selling Price</span>
                        <span className="text-sm font-black text-yellow-400">
                          ₹{timelineChartData.points[hoveredTimelineIdx].price}
                        </span>
                      </div>
                      <div className="border-l border-zinc-800 pl-4">
                        <span className="text-[10px] text-cyan-400 font-bold uppercase block">Orders</span>
                        <span className="text-sm font-black text-cyan-400">
                          {timelineChartData.points[hoveredTimelineIdx].orders} orders ({timelineChartData.points[hoveredTimelineIdx].quantity} units)
                        </span>
                      </div>
                      <div className="border-l border-zinc-800 pl-4">
                        <span className="text-[10px] text-zinc-400 font-bold uppercase block">Sales / Profit</span>
                        <span className="text-xs font-black text-white">
                          {formatINR(timelineChartData.points[hoveredTimelineIdx].sales)} |{' '}
                          <span className="text-emerald-400">{formatINR(timelineChartData.points[hoveredTimelineIdx].profit)}</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              4. GRAPH 2: PRICE POINT VS ORDER VOLUME ("In that price how many orders came")
              ========================================================================= */}
          {(activeGraphView === 'both' || activeGraphView === 'price_points') && (
            <div className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm md:text-base font-bold text-white">
                      Graph 2: Orders Received at Each Price Point (Demand Curve)
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Shows exact order volume and revenue elasticity: "At this price, how many orders came"
                  </p>
                </div>

                {/* Badges for Best Selling & Most Profitable Price */}
                <div className="flex items-center gap-3 text-xs font-semibold">
                  {pricePointChartData.bestPrice > 0 && (
                    <span className="bg-emerald-400/10 text-emerald-400 border border-emerald-400/20 px-2.5 py-1 rounded-lg">
                      Top Volume: ₹{pricePointChartData.bestPrice}
                    </span>
                  )}
                  {pricePointChartData.mostProfitablePrice > 0 && (
                    <span className="bg-purple-400/10 text-purple-400 border border-purple-400/20 px-2.5 py-1 rounded-lg">
                      Top Profit: ₹{pricePointChartData.mostProfitablePrice}
                    </span>
                  )}
                </div>
              </div>

              {pricePointChartData.points.length === 0 ? (
                <div className="py-16 text-center text-zinc-500 text-sm">
                  No orders recorded to construct price point distribution.
                </div>
              ) : (
                <div className="relative w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-72 select-none overflow-visible"
                    onMouseLeave={() => setHoveredPricePointIdx(null)}
                  >
                    <defs>
                      {/* Emerald Demand Curve Gradient */}
                      <linearGradient id="demandLineGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4ade80" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#4ade80" stopOpacity="0.0" />
                      </linearGradient>

                      {/* Purple Revenue Gradient */}
                      <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#c084fc" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#c084fc" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Gridlines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                      const y = padTop + chartH - pct * chartH;
                      const ordersVal = Math.round(pct * pricePointChartData.maxOrders);
                      const salesVal = Math.round(pct * pricePointChartData.maxSales);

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
                          {/* Left: Orders Came at that Price */}
                          <text
                            x={padLeft - 8}
                            y={y + 4}
                            fill="#4ade80"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="end"
                          >
                            {ordersVal} orders
                          </text>
                          {/* Right: Revenue at that Price */}
                          <text
                            x={svgW - padRight + 8}
                            y={y + 4}
                            fill="#c084fc"
                            fontSize="10"
                            fontWeight="600"
                            textAnchor="start"
                          >
                            ₹{salesVal}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bottom X-axis baseline */}
                    <line
                      x1={padLeft}
                      y1={padTop + chartH}
                      x2={svgW - padRight}
                      y2={padTop + chartH}
                      stroke="#3f3f46"
                      strokeWidth="1"
                    />

                    {/* Plot points for each distinct price point */}
                    {(() => {
                      const pts = pricePointChartData.points;
                      const numPts = pts.length;
                      const colWidth = Math.min(60, (chartW / numPts) * 0.55);
                      const stepX = numPts > 1 ? chartW / (numPts - 1) : chartW / 2;

                      const ordersRange = pricePointChartData.maxOrders || 1;
                      const salesRange = pricePointChartData.maxSales || 1;

                      const coords = pts.map((pt, i) => {
                        const cx = padLeft + (numPts > 1 ? i * stepX : chartW / 2);
                        const cyOrders = padTop + chartH - (pt.orders / ordersRange) * chartH;
                        const cySales = padTop + chartH - (pt.sales / salesRange) * chartH;
                        const barH = (pt.orders / ordersRange) * chartH;
                        return { ...pt, cx, cyOrders, cySales, barH, index: i };
                      });

                      // Line Path connecting order counts across price points
                      const demandPath = coords.reduce(
                        (acc, curr, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${curr.cx} ${curr.cyOrders}`,
                        ''
                      );
                      const demandAreaPath = `${demandPath} L ${coords[coords.length - 1].cx} ${padTop + chartH} L ${coords[0].cx} ${padTop + chartH} Z`;

                      // Secondary Line Path connecting Sales Revenue
                      const salesPath = coords.reduce(
                        (acc, curr, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${curr.cx} ${curr.cySales}`,
                        ''
                      );

                      return (
                        <g>
                          {/* Shaded Area under Demand Line */}
                          <path d={demandAreaPath} fill="url(#demandLineGrad)" />

                          {/* Revenue Trend Line (Purple) */}
                          <path
                            d={salesPath}
                            fill="none"
                            stroke="#c084fc"
                            strokeWidth="2"
                            strokeDasharray="4 4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {/* Orders Demand Line (Emerald) */}
                          <path
                            d={demandPath}
                            fill="none"
                            stroke="#4ade80"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {/* Column Bars & Dots for each Price Point */}
                          {coords.map((c) => {
                            const isHovered = hoveredPricePointIdx === c.index;
                            const isBest = c.price === pricePointChartData.bestPrice;

                            return (
                              <g key={c.index}>
                                {/* Subtle background bar column */}
                                <rect
                                  x={c.cx - colWidth / 2}
                                  y={c.cyOrders}
                                  width={colWidth}
                                  height={c.barH}
                                  rx="4"
                                  fill="#4ade80"
                                  fillOpacity={isHovered ? '0.3' : '0.12'}
                                  stroke={isHovered ? '#4ade80' : 'none'}
                                  strokeWidth="1"
                                />

                                {/* X-axis Price Point Label */}
                                <text
                                  x={c.cx}
                                  y={padTop + chartH + 20}
                                  fill={isBest ? '#facc15' : isHovered ? '#ffffff' : '#a1a1aa'}
                                  fontSize="11"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  ₹{c.price}
                                </text>

                                {/* Dot on Demand Line */}
                                <circle
                                  cx={c.cx}
                                  cy={c.cyOrders}
                                  r={isHovered ? 7 : 5}
                                  fill="#4ade80"
                                  stroke="#09090b"
                                  strokeWidth="2.5"
                                  className="transition-all"
                                />

                                {/* Dot on Sales Line */}
                                <circle
                                  cx={c.cx}
                                  cy={c.cySales}
                                  r={isHovered ? 5 : 3.5}
                                  fill="#c084fc"
                                  stroke="#09090b"
                                  strokeWidth="2"
                                />

                                {/* Top badge on best selling price */}
                                {isBest && (
                                  <g>
                                    <rect
                                      x={c.cx - 24}
                                      y={c.cyOrders - 24}
                                      width="48"
                                      height="16"
                                      rx="8"
                                      fill="#facc15"
                                    />
                                    <text
                                      x={c.cx}
                                      y={c.cyOrders - 12}
                                      fill="#000000"
                                      fontSize="9"
                                      fontWeight="black"
                                      textAnchor="middle"
                                    >
                                      PEAK
                                    </text>
                                  </g>
                                )}

                                {/* Hover Crosshair */}
                                {isHovered && (
                                  <line
                                    x1={c.cx}
                                    y1={padTop}
                                    x2={c.cx}
                                    y2={padTop + chartH}
                                    stroke="#4ade80"
                                    strokeWidth="1"
                                    strokeDasharray="3 3"
                                    opacity="0.6"
                                  />
                                )}

                                {/* Touch hit target */}
                                <rect
                                  x={c.cx - stepX / 2}
                                  y={padTop}
                                  width={stepX}
                                  height={chartH}
                                  fill="transparent"
                                  className="cursor-pointer"
                                  onMouseEnter={() => setHoveredPricePointIdx(c.index)}
                                />
                              </g>
                            );
                          })}
                        </g>
                      );
                    })()}
                  </svg>

                  {/* Hover Tooltip Overlay */}
                  {hoveredPricePointIdx !== null && pricePointChartData.points[hoveredPricePointIdx] && (
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-zinc-950/95 border border-zinc-700 text-white px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md pointer-events-none flex items-center gap-6 z-20">
                      <div>
                        <span className="text-[10px] text-zinc-400 font-bold uppercase block">Price Point</span>
                        <span className="text-sm font-black text-yellow-400">
                          ₹{pricePointChartData.points[hoveredPricePointIdx].price}
                        </span>
                      </div>
                      <div className="border-l border-zinc-800 pl-4">
                        <span className="text-[10px] text-emerald-400 font-bold uppercase block">Orders Came</span>
                        <span className="text-sm font-black text-emerald-400">
                          {pricePointChartData.points[hoveredPricePointIdx].orders} orders ({pricePointChartData.points[hoveredPricePointIdx].quantity} units)
                        </span>
                      </div>
                      <div className="border-l border-zinc-800 pl-4">
                        <span className="text-[10px] text-purple-400 font-bold uppercase block">Total Sales</span>
                        <span className="text-sm font-black text-purple-400">
                          {formatINR(pricePointChartData.points[hoveredPricePointIdx].sales)}
                        </span>
                      </div>
                      <div className="border-l border-zinc-800 pl-4">
                        <span className="text-[10px] text-zinc-400 font-bold uppercase block">Volume Share</span>
                        <span className="text-xs font-black text-white">
                          {pricePointChartData.points[hoveredPricePointIdx].sharePct}% of item orders
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              5. CHANNEL PRICE MATRIX & CONFIGURED PLATFORM PRICING
              ========================================================================= */}
          {configuredChannelPrices.length > 0 && (
            <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-yellow-400" />
                <h3 className="text-sm font-bold text-white">
                  Configured Menu Channel Prices for {activeItemObj.name}
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {configuredChannelPrices.map((cp, idx) => (
                  <div key={idx} className="bg-zinc-950 p-3 rounded-xl border border-zinc-900 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">{cp.channelName}</span>
                      <span className="text-[10px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded font-medium">
                        {cp.commission}% comm.
                      </span>
                    </div>
                    <div className="text-lg font-black text-yellow-400">₹{cp.price}</div>
                    {cp.profit > 0 && (
                      <div className="text-[10px] text-emerald-400 font-semibold">
                        Est. Profit: ₹{cp.profit}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================================
              6. DETAILED HISTORICAL ORDER TRANSACTION LOG TABLE
              ========================================================================= */}
          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-yellow-400" />
                <h3 className="text-sm font-bold text-white">
                  Historical Price & Order Records ({filteredOrderLogs.length} entries)
                </h3>
              </div>

              {/* Quick Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search order #, platform, price..."
                  value={orderLogSearch}
                  onChange={(e) => {
                    setOrderLogSearch(e.target.value);
                    setOrderLogPage(1);
                  }}
                  className="w-full bg-zinc-950 text-xs text-white pl-8 pr-3 py-1.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400"
                />
              </div>
            </div>

            {/* Table Viewport */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3">Date & Time</th>
                    <th className="py-2.5 px-3">Order #</th>
                    <th className="py-2.5 px-3">Platform</th>
                    {availableVariants.length > 0 && <th className="py-2.5 px-3">Variant</th>}
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Quantity</th>
                    <th className="py-2.5 px-3 text-right">Total Sales</th>
                    <th className="py-2.5 px-3 text-right">Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900">
                  {paginatedOrderLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={availableVariants.length > 0 ? 8 : 7}
                        className="py-8 text-center text-zinc-500"
                      >
                        No matching order transactions found.
                      </td>
                    </tr>
                  ) : (
                    paginatedOrderLogs.map((r, idx) => (
                      <tr key={`${r.orderId}-${idx}`} className="hover:bg-zinc-900/50 transition">
                        <td className="py-2.5 px-3 text-zinc-300 font-medium">
                          <div>{r.dateStr}</div>
                          <div className="text-[10px] text-zinc-500">{r.timeStr}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-white">
                          {r.orderNumber}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                            {r.orderMode}
                          </span>
                        </td>
                        {availableVariants.length > 0 && (
                          <td className="py-2.5 px-3 text-zinc-400 font-medium">
                            {r.variantName || '—'}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-right font-bold text-yellow-400">
                          ₹{r.unitPrice}
                        </td>
                        <td className="py-2.5 px-3 text-right text-zinc-300">
                          {r.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-white">
                          {formatINR(r.totalPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                          {formatINR(r.profitAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-zinc-900 text-xs text-zinc-400">
                <span>
                  Showing {(orderLogPage - 1) * itemsPerPage + 1} to{' '}
                  {Math.min(orderLogPage * itemsPerPage, filteredOrderLogs.length)} of{' '}
                  {filteredOrderLogs.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setOrderLogPage((p) => Math.max(1, p - 1))}
                    disabled={orderLogPage === 1}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 rounded-lg text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Prev
                  </button>
                  <span className="px-2 font-bold text-white">
                    {orderLogPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOrderLogPage((p) => Math.min(totalPages, p + 1))}
                    disabled={orderLogPage === totalPages}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 rounded-lg text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default PriceHistoryTab;
