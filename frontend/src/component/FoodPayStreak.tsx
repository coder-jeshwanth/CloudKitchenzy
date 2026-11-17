import React, { useState, useEffect, useMemo } from 'react';
import {
  Flame,
  Trophy,
  TrendingUp,
  ShoppingBag,
  Search,
  RefreshCw,
  Sparkles,
  X,
  PieChart,
  Scale,
  Wallet,
  Percent,
  Store
} from 'lucide-react';
import {
  fetchAllFoodItems,
  fetchOrdersAll,
  fetchDeliveryApps,
  fetchMenuCategories
} from '../apiConfig';
import { matchesDayOfWeek, DAY_FILTER_OPTIONS } from './Reporting';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

interface FoodItem {
  id: number;
  name: string;
  imageUrl?: string;
  foodType?: string;
  categoryNames?: string[];
  categoryIds?: number[];
  price?: number | string;
  variants?: any[];
  linkedRecipes?: any[];
}

interface OrderItemDto {
  id?: number;
  foodItemId: number;
  foodItemName: string;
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
  restaurantDeliveryCharge?: number;
  deliveryCharge?: number;
  createdAt: string;
  items?: OrderItemDto[];
}

interface FoodPayStreakProps {
  triggerToast?: (message: string) => void;
}

type MetricType = 'profit' | 'sales' | 'count';
type DateFilterType = 'all' | 'today' | 'yesterday' | '7days' | 'month' | 'custom';

export interface RacerItem {
  id: number;
  name: string;
  imageUrl: string;
  foodType: string;
  categoryNames: string[];
  profit: number;
  sales: number;
  count: number;
  orderCount: number;
  rank: number;
  progressPct: number;
}

export const FoodPayStreak: React.FC<FoodPayStreakProps> = ({ triggerToast }) => {
  // Raw Data States
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [deliveryApps, setDeliveryApps] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Filters
  const [metric, setMetric] = useState<MetricType>('profit');
  const [dateFilter, setDateFilter] = useState<DateFilterType>('all');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [selectedDay, setSelectedDay] = useState<string>('ALL');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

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

  // Custom date picker states
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [fromDate, setFromDate] = useState<string>(todayStr);
  const [toDate, setToDate] = useState<string>(todayStr);

  // Animation trigger state for re-racing
  const [raceTrigger, setRaceTrigger] = useState<number>(0);
  const [isAnimationActive, setIsAnimationActive] = useState<boolean>(true);

  // Detail Modal
  const [selectedRacer, setSelectedRacer] = useState<RacerItem | null>(null);

  // View Mode: 'race' | 'pie'
  const [activeView, setActiveView] = useState<'race' | 'pie'>('race');
  const [hoveredPieIndex, setHoveredPieIndex] = useState<number | null>(null);

  // Load all items & orders
  const loadData = async () => {
    try {
      setIsLoading(true);
      const [itemsRes, ordersRes, catsRes, appsRes] = await Promise.all([
        fetchAllFoodItems().catch(() => []),
        fetchOrdersAll('ALL').catch(() => []),
        fetchMenuCategories().catch(() => []),
        fetchDeliveryApps().catch(() => [])
      ]);

      setFoodItems(Array.isArray(itemsRes) ? itemsRes : []);
      setOrders(Array.isArray(ordersRes) ? ordersRes : []);
      setCategories(Array.isArray(catsRes) ? catsRes : []);
      setDeliveryApps(Array.isArray(appsRes) ? appsRes : []);

      // Trigger racing animation on fresh load
      triggerRaceAnimation();
    } catch (err) {
      console.error('Failed to load food pay streak data:', err);
      if (triggerToast) triggerToast('Failed to load Food Pay Streak data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const triggerRaceAnimation = () => {
    setIsAnimationActive(false);
    setTimeout(() => {
      setRaceTrigger((prev) => prev + 1);
      setIsAnimationActive(true);
    }, 50);
  };

  // Extract platforms from orders + delivery apps
  const availablePlatforms = useMemo(() => {
    const pSet = new Set<string>();
    orders.forEach((o) => {
      if (o.orderMode && o.orderMode.trim()) pSet.add(o.orderMode.trim());
    });
    deliveryApps.forEach((a) => {
      if (a.name && a.name.trim()) pSet.add(a.name.trim());
    });
    return Array.from(pSet).sort();
  }, [orders, deliveryApps]);

  // Filter orders by date and platform
  const filteredOrders = useMemo(() => {
    const now = new Date();
    return orders.filter((o) => {
      // Exclude cancelled orders
      if (o.status && o.status.toUpperCase() === 'CANCELLED') return false;
      if (!o.createdAt) return false;

      const orderDate = new Date(o.createdAt);
      if (isNaN(orderDate.getTime())) return false;

      // Platform filter
      if (selectedPlatform !== 'ALL') {
        if (!o.orderMode || o.orderMode.trim().toLowerCase() !== selectedPlatform.trim().toLowerCase()) {
          return false;
        }
      }

      // Day of Week Filter
      if (!matchesDayOfWeek(orderDate, selectedDay)) return false;

      // Date filter
      const orderDateStr = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}-${String(orderDate.getDate()).padStart(2, '0')}`;
      if (dateFilter === 'today') {
        return orderDateStr === todayStr;
      }
      if (dateFilter === 'yesterday') {
        return orderDateStr === yesterdayStr;
      }
      if (dateFilter === '7days') {
        const diffMs = now.getTime() - orderDate.getTime();
        return diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
      }
      if (dateFilter === 'month') {
        return orderDate.getFullYear() === now.getFullYear() && orderDate.getMonth() === now.getMonth();
      }
      if (dateFilter === 'custom') {
        const from = fromDate || '1970-01-01';
        const to = toDate || '2099-12-31';
        return orderDateStr >= from && orderDateStr <= to;
      }
      // 'all' filter with Year and Month dropdowns
      if (selectedYear !== 'ALL' && orderDate.getFullYear() !== Number(selectedYear)) {
        return false;
      }
      if (selectedMonth !== 'ALL' && orderDate.getMonth() !== Number(selectedMonth)) {
        return false;
      }
      return true; // 'all'
    });
  }, [orders, dateFilter, selectedYear, selectedMonth, selectedDay, selectedPlatform, todayStr, yesterdayStr, fromDate, toDate]);

  // Aggregate stats per food item from filtered orders
  // Ensuring ALL N food items in the menu exist in the race
  const racersList: RacerItem[] = useMemo(() => {
    // 1. Build map of orders performance by food item
    const statsMap = new Map<
      string,
      { profit: number; sales: number; count: number; orderCount: number }
    >();

    filteredOrders.forEach((order) => {
      const orderItems = order.items || [];
      const orderSubtotal = orderItems.reduce((sum, it) => sum + (Number(it.totalPrice) || 0), 0);
      const orderItemsProfitSum = orderItems.reduce((sum, it) => sum + (Number(it.profitAmount) || 0), 0);
      const orderTotalAmount = typeof order.totalAmount === 'number' ? order.totalAmount : orderSubtotal;
      const orderTotalProfit = typeof order.totalProfit === 'number'
        ? order.totalProfit
        : (orderItemsProfitSum - (order.restaurantDeliveryCharge || 0));

      const orderSeenItems = new Set<string>();

      orderItems.forEach((item) => {
        const matchedFood = foodItems.find((f) =>
          (item.foodItemId && f.id === item.foodItemId) ||
          (f.name && item.foodItemName && f.name.trim().toLowerCase() === item.foodItemName.trim().toLowerCase())
        );
        const key = matchedFood
          ? String(matchedFood.id)
          : String(item.foodItemId || item.foodItemName?.trim().toLowerCase());

        if (!statsMap.has(key)) {
          statsMap.set(key, { profit: 0, sales: 0, count: 0, orderCount: 0 });
        }
        const stat = statsMap.get(key)!;
        const qty = item.quantity || 1;
        let s = Number(item.totalPrice) || 0;
        let p = typeof item.profitAmount === 'number' ? item.profitAmount : Math.round(s * 0.35);

        // Proportionally align item sales and profit to the order's actual totalAmount & totalProfit
        // This factors in delivery fees, restaurant delivery charges, and platform commissions
        if (orderSubtotal > 0 && orderTotalAmount !== orderSubtotal) {
          s = s * (orderTotalAmount / orderSubtotal);
        }
        if (orderItemsProfitSum > 0 && orderTotalProfit !== orderItemsProfitSum) {
          p = p * (orderTotalProfit / orderItemsProfitSum);
        } else if (orderSubtotal > 0 && orderItemsProfitSum === 0 && orderTotalProfit !== 0) {
          p = (s / orderTotalAmount) * orderTotalProfit;
        }

        stat.sales += s;
        stat.profit += p;
        stat.count += qty;

        if (!orderSeenItems.has(key)) {
          stat.orderCount += 1;
          orderSeenItems.add(key);
        }
      });
    });

    // 2. Map every single menu food item to a racer
    const racers: RacerItem[] = foodItems.map((food) => {
      const idKey = String(food.id);
      const nameKey = food.name ? food.name.trim().toLowerCase() : '';

      // Match by ID or Name
      const stats = statsMap.get(idKey) || (nameKey ? statsMap.get(nameKey) : null) || {
        profit: 0,
        sales: 0,
        count: 0,
        orderCount: 0
      };

      const fallbackImg = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';

      return {
        id: food.id,
        name: food.name || 'Unnamed Food Item',
        imageUrl: food.imageUrl && food.imageUrl.trim() ? food.imageUrl : fallbackImg,
        foodType: (food.foodType || 'veg').toLowerCase(),
        categoryNames: food.categoryNames || [],
        profit: Math.round(stats.profit * 100) / 100,
        sales: Math.round(stats.sales * 100) / 100,
        count: stats.count,
        orderCount: stats.orderCount,
        rank: 1,
        progressPct: 0
      };
    });

    // 3. Filter by Category if selected
    let filteredRacers = racers;
    if (selectedCategory !== 'ALL') {
      filteredRacers = filteredRacers.filter((r) =>
        r.categoryNames.some((c) => c.toLowerCase() === selectedCategory.toLowerCase())
      );
    }

    // 4. Filter by Search query
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      filteredRacers = filteredRacers.filter((r) =>
        r.name.toLowerCase().includes(q) ||
        r.categoryNames.some((c) => c.toLowerCase().includes(q))
      );
    }

    // 5. Sort by selected metric descending
    filteredRacers.sort((a, b) => {
      if (b[metric] !== a[metric]) {
        return b[metric] - a[metric];
      }
      // Tie breaker: sales or count
      return b.sales - a.sales;
    });

    // 6. Calculate Rank and Progress percentage
    const maxVal = filteredRacers.length > 0 ? filteredRacers[0][metric] : 0;

    return filteredRacers.map((racer, index) => {
      const currentVal = racer[metric];
      let pct = 0;
      if (maxVal > 0) {
        // Percentage relative to #1 leader
        // Scale so leader reaches ~94% (leaving space for the circle and finish line)
        // Minimum non-zero value gets 6% so it's visibly out of the starting gate
        if (currentVal > 0) {
          pct = Math.max((currentVal / maxVal) * 92, 6);
        } else {
          pct = 0; // At start gate
        }
      }
      return {
        ...racer,
        rank: index + 1,
        progressPct: isAnimationActive ? Math.min(Math.round(pct * 10) / 10, 93) : 0
      };
    });
  }, [
    foodItems,
    filteredOrders,
    selectedCategory,
    searchQuery,
    metric,
    isAnimationActive
  ]);

  // Overall totals strictly aligned with Payouts order calculations
  const totalStats = useMemo(() => {
    if (selectedCategory === 'ALL' && !searchQuery.trim()) {
      const profit = filteredOrders.reduce((sum, o) => {
        const p = typeof o.totalProfit === 'number'
          ? o.totalProfit
          : (o.items || []).reduce((isum: number, it: any) => isum + (Number(it.profitAmount) || 0), 0) - (o.restaurantDeliveryCharge || 0);
        return sum + p;
      }, 0);

      const sales = filteredOrders.reduce((sum, o) => {
        const s = typeof o.totalAmount === 'number'
          ? o.totalAmount
          : (o.items || []).reduce((isum: number, it: any) => isum + (Number(it.totalPrice) || 0), 0);
        return sum + s;
      }, 0);

      let unitsCount = 0;
      filteredOrders.forEach((o) => {
        (o.items || []).forEach((it: any) => {
          unitsCount += it.quantity || 1;
        });
      });

      return {
        profit: Math.round(profit * 100) / 100,
        sales: Math.round(sales * 100) / 100,
        orderCount: filteredOrders.length,
        unitsCount
      };
    } else {
      let profit = 0;
      let sales = 0;
      let unitsCount = 0;

      racersList.forEach((r) => {
        profit += r.profit;
        sales += r.sales;
        unitsCount += r.count;
      });

      return {
        profit: Math.round(profit * 100) / 100,
        sales: Math.round(sales * 100) / 100,
        orderCount: racersList.reduce((sum, r) => sum + r.orderCount, 0),
        unitsCount
      };
    }
  }, [filteredOrders, selectedCategory, searchQuery, racersList]);

  // Format currency in INR
  const formatINR = (val: number) => {
    return '₹' + val.toLocaleString('en-IN');
  };

  const formatShortINR = (val: number) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
    return `₹${Math.round(val)}`;
  };

  // Top 3 Podium Racers
  const topRacers = racersList.slice(0, 3);

  // Format metric value according to current metric selection
  const formatMetricValue = (val: number, currentMetric: MetricType) => {
    if (currentMetric === 'count') {
      return `${Math.round(val)} sold`;
    }
    return formatINR(val);
  };

  const PIE_COLORS = [
    '#FACC15', // Vibrant Yellow
    '#10B981', // Emerald
    '#38BDF8', // Sky Blue
    '#F43F5E', // Rose
    '#A855F7', // Purple
    '#FB923C', // Orange
    '#2DD4BF', // Teal
    '#818CF8', // Indigo
    '#EC4899', // Pink
    '#64748B', // Slate for 'Others'
  ];

  // Helper for generating SVG Donut / Pie path
  const getDonutSlicePath = (
    cx: number,
    cy: number,
    rInner: number,
    rOuter: number,
    startAngleDeg: number,
    endAngleDeg: number
  ): string => {
    const sweep = endAngleDeg - startAngleDeg;
    if (sweep <= 0) return '';

    if (sweep >= 359.99) {
      const midAngle = startAngleDeg + 180;
      const a1 = ((startAngleDeg - 90) * Math.PI) / 180;
      const aMid = ((midAngle - 90) * Math.PI) / 180;

      const x1Out = cx + rOuter * Math.cos(a1);
      const y1Out = cy + rOuter * Math.sin(a1);
      const xMidOut = cx + rOuter * Math.cos(aMid);
      const yMidOut = cy + rOuter * Math.sin(aMid);

      const x1In = cx + rInner * Math.cos(a1);
      const y1In = cy + rInner * Math.sin(a1);
      const xMidIn = cx + rInner * Math.cos(aMid);
      const yMidIn = cy + rInner * Math.sin(aMid);

      return `M ${x1Out} ${y1Out} A ${rOuter} ${rOuter} 0 0 1 ${xMidOut} ${yMidOut} A ${rOuter} ${rOuter} 0 0 1 ${x1Out} ${y1Out} M ${x1In} ${y1In} A ${rInner} ${rInner} 0 0 0 ${xMidIn} ${yMidIn} A ${rInner} ${rInner} 0 0 0 ${x1In} ${y1In} Z`;
    }

    const radStart = ((startAngleDeg - 90) * Math.PI) / 180;
    const radEnd = ((endAngleDeg - 90) * Math.PI) / 180;

    const x1 = cx + rOuter * Math.cos(radStart);
    const y1 = cy + rOuter * Math.sin(radStart);
    const x2 = cx + rOuter * Math.cos(radEnd);
    const y2 = cy + rOuter * Math.sin(radEnd);

    const x3 = cx + rInner * Math.cos(radEnd);
    const y3 = cy + rInner * Math.sin(radEnd);
    const x4 = cx + rInner * Math.cos(radStart);
    const y4 = cy + rInner * Math.sin(radStart);

    const largeArcFlag = sweep > 180 ? 1 : 0;

    return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArcFlag} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${largeArcFlag} 0 ${x4} ${y4} Z`;
  };

  // Filter racers with value > 0 for current metric
  const positiveRacers = useMemo(() => {
    return racersList.filter((r) => (r[metric] || 0) > 0);
  }, [racersList, metric]);

  const totalPieMetric = useMemo(() => {
    return positiveRacers.reduce((acc, r) => acc + (r[metric] || 0), 0);
  }, [positiveRacers, metric]);

  // Veg vs Non-Veg metrics breakdown
  const vegShare = useMemo(() => {
    let vegTotal = 0;
    let nonVegTotal = 0;
    positiveRacers.forEach((r) => {
      if (r.foodType === 'veg') {
        vegTotal += r[metric] || 0;
      } else {
        nonVegTotal += r[metric] || 0;
      }
    });
    const total = vegTotal + nonVegTotal;
    return {
      vegVal: vegTotal,
      vegPct: total > 0 ? (vegTotal / total) * 100 : 0,
      nonVegVal: nonVegTotal,
      nonVegPct: total > 0 ? (nonVegTotal / total) * 100 : 0,
    };
  }, [positiveRacers, metric]);

  // Compute pie chart slices with smart grouping for clean visualization
  const pieSlices = useMemo(() => {
    if (totalPieMetric <= 0 || positiveRacers.length === 0) return [];

    type RawSlice = {
      id: string | number;
      name: string;
      value: number;
      racer?: RacerItem;
      isOthers?: boolean;
      othersCount?: number;
      foodType?: string;
      imageUrl?: string;
    };

    const rawSlices: RawSlice[] = [];
    const MAX_VISIBLE_SLICES = 8;

    if (positiveRacers.length > MAX_VISIBLE_SLICES + 1) {
      const topItems = positiveRacers.slice(0, MAX_VISIBLE_SLICES);
      const remainingItems = positiveRacers.slice(MAX_VISIBLE_SLICES);

      topItems.forEach((r) => {
        rawSlices.push({
          id: r.id,
          name: r.name,
          value: r[metric] || 0,
          racer: r,
          isOthers: false,
          foodType: r.foodType,
          imageUrl: r.imageUrl
        });
      });

      const remainingSum = remainingItems.reduce((acc, r) => acc + (r[metric] || 0), 0);
      rawSlices.push({
        id: 'others',
        name: `Other Items (${remainingItems.length})`,
        value: remainingSum,
        isOthers: true,
        othersCount: remainingItems.length
      });
    } else {
      positiveRacers.forEach((r) => {
        rawSlices.push({
          id: r.id,
          name: r.name,
          value: r[metric] || 0,
          racer: r,
          isOthers: false,
          foodType: r.foodType,
          imageUrl: r.imageUrl
        });
      });
    }

    let accumulatedAngle = 0;
    return rawSlices.map((item, idx) => {
      const pct = (item.value / totalPieMetric) * 100;
      const angle = (item.value / totalPieMetric) * 360;
      const startAngle = accumulatedAngle;
      accumulatedAngle += angle;
      const endAngle = Math.min(accumulatedAngle, 360);
      const color = item.isOthers ? '#64748B' : PIE_COLORS[idx % PIE_COLORS.length];

      return {
        ...item,
        percentage: pct,
        startAngle,
        endAngle,
        color
      };
    });
  }, [positiveRacers, totalPieMetric, metric]);

  return (
    <div className="space-y-8 pb-16 animate-fade-in select-none">
      
      {/* =========================================================================
          HERO & HEADER BANNER
          ========================================================================= */}
      <div className="relative overflow-hidden bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-900 rounded-3xl p-6 md:p-8 shadow-2xl">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-yellow-400/10 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute -bottom-10 right-10 opacity-10 pointer-events-none text-9xl font-black italic text-yellow-400">
          STREAK
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 text-xs font-black uppercase tracking-wider">
              <Flame className="w-4 h-4 animate-bounce" />
              Live Menu Performance Race Track
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
              Food Pay Streak
              <span className="text-xs md:text-sm font-bold px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                {racersList.length} Menu Items Racing
              </span>
            </h1>
            <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
              Real-time race track of all menu items competing on sales, profit, and order count. Watch your top-performing dishes sprint towards the finish line!
            </p>
          </div>

          {/* Quick Metric Stats Banner */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl min-w-[130px]">
              <span className="text-xs text-zinc-400 uppercase block font-semibold">Total Profit</span>
              <span className="text-lg md:text-xl font-black text-white">{formatINR(totalStats.profit)}</span>
            </div>
            <div className="px-4 py-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl min-w-[130px]">
              <span className="text-xs text-zinc-400 uppercase block font-semibold">Total Sales</span>
              <span className="text-lg md:text-xl font-black text-yellow-400">{formatINR(totalStats.sales)}</span>
            </div>
            <div className="px-4 py-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl min-w-[120px]">
              <span className="text-xs text-zinc-400 uppercase block font-semibold">Total Orders</span>
              <span className="text-lg md:text-xl font-black text-white">{totalStats.orderCount} Orders</span>
            </div>
            <div className="px-4 py-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl min-w-[110px]">
              <span className="text-xs text-zinc-400 uppercase block font-semibold">Total Sold</span>
              <span className="text-lg md:text-xl font-black text-zinc-300">{totalStats.unitsCount} Units</span>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          PODIUM / TOP 3 LEADER SPOTLIGHT
          ========================================================================= */}
      {topRacers.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base md:text-lg font-black text-white tracking-tight flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-400" />
              Leaderboard Spotlight
            </h2>
            <span className="text-xs text-zinc-500">
              Ranked by <span className="text-yellow-400 font-bold uppercase">{metric}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {topRacers.map((racer, idx) => {
              const isFirst = idx === 0;
              const isSecond = idx === 1;

              const borderStyle = isFirst
                ? 'border-yellow-400/70 bg-gradient-to-b from-yellow-500/10 via-zinc-950 to-zinc-950 shadow-yellow-400/10 shadow-xl'
                : isSecond
                ? 'border-zinc-400/50 bg-gradient-to-b from-zinc-400/10 via-zinc-950 to-zinc-950'
                : 'border-amber-700/50 bg-gradient-to-b from-amber-700/10 via-zinc-950 to-zinc-950';

              const rankBadgeColor = isFirst
                ? 'bg-yellow-400 text-black shadow-yellow-400/40'
                : isSecond
                ? 'bg-zinc-200 text-black'
                : 'bg-amber-600 text-white';

              const medalLabel = isFirst ? '1st Place' : isSecond ? '2nd Place' : '3rd Place';

              return (
                <div
                  key={racer.id}
                  onClick={() => setSelectedRacer(racer)}
                  className={`relative p-5 rounded-3xl border transition-all duration-300 hover:scale-[1.02] cursor-pointer group flex flex-col justify-between space-y-4 ${borderStyle}`}
                >
                  {/* Top Badge & Food Image Circle */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {/* Food image in Circle */}
                      <div className="relative w-16 h-16 rounded-full p-1 bg-gradient-to-tr from-yellow-400 via-white to-yellow-500 shadow-md">
                        <img
                          src={racer.imageUrl}
                          alt={racer.name}
                          className="w-full h-full object-cover rounded-full bg-zinc-900"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                          }}
                        />
                        {/* Food type dot */}
                        <div className="absolute bottom-0 right-0 bg-zinc-950 p-1 rounded-full border border-zinc-800">
                          {racer.foodType === 'veg' ? (
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" title="Veg" />
                          ) : (
                            <div className="w-2.5 h-2.5 rounded-full bg-red-500" title="Non-Veg" />
                          )}
                        </div>
                      </div>

                      {/* Name & Categories */}
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                          {medalLabel}
                        </span>
                        <h3 className="text-base font-black text-white truncate max-w-[160px] group-hover:text-yellow-400 transition-colors">
                          {racer.name}
                        </h3>
                        <span className="text-xs text-zinc-500 truncate block">
                          {racer.categoryNames.join(', ') || 'Menu Item'}
                        </span>
                      </div>
                    </div>

                    {/* Rank Pill */}
                    <div className={`w-8 h-8 rounded-full font-black text-sm flex items-center justify-center shadow-md ${rankBadgeColor}`}>
                      #{racer.rank}
                    </div>
                  </div>

                  {/* Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-800/80">
                    <div>
                      <span className="text-[11px] text-zinc-400 block uppercase font-semibold">Profit</span>
                      <span className="text-sm font-black text-white">{formatShortINR(racer.profit)}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-400 block uppercase font-semibold">Sales</span>
                      <span className="text-sm font-black text-yellow-400">{formatShortINR(racer.sales)}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-400 block uppercase font-semibold">Count</span>
                      <span className="text-sm font-black text-white">{racer.count} sold</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          CONTROL & FILTER BAR
          ========================================================================= */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          
          {/* Primary Metric Filter Tabs: PROFIT / SALES / COUNT */}
          <div className="flex items-center gap-1.5 p-1 bg-zinc-900 rounded-2xl border border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setMetric('profit');
                triggerRaceAnimation();
              }}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-2 ${
                metric === 'profit'
                  ? 'bg-yellow-400 text-black shadow-lg font-black shadow-yellow-400/20 scale-102'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>1. Profit (₹)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMetric('sales');
                triggerRaceAnimation();
              }}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-2 ${
                metric === 'sales'
                  ? 'bg-yellow-400 text-black shadow-lg font-black shadow-yellow-400/20 scale-102'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>2. Sales (₹)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMetric('count');
                triggerRaceAnimation();
              }}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-2 ${
                metric === 'count'
                  ? 'bg-yellow-400 text-black shadow-lg font-black shadow-yellow-400/20 scale-102'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>3. Count (Qty)</span>
            </button>
          </div>

          {/* Complementary Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2.5">

            {/* Year Filter */}
            <div className="flex items-center gap-1 bg-zinc-900/90 px-2.5 py-1.5 rounded-xl border border-zinc-800">
              <span className="text-[11px] font-bold text-zinc-400 uppercase">Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setDateFilter('all');
                  triggerRaceAnimation();
                }}
                className={`bg-transparent text-zinc-200 text-xs md:text-sm font-bold focus:outline-none cursor-pointer ${
                  dateFilter !== 'all' ? 'opacity-60' : ''
                }`}
              >
                <option value="ALL" className="bg-zinc-950 text-white">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr} className="bg-zinc-950 text-white">
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Month Filter */}
            <div className="flex items-center gap-1 bg-zinc-900/90 px-2.5 py-1.5 rounded-xl border border-zinc-800">
              <span className="text-[11px] font-bold text-zinc-400 uppercase">Month:</span>
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setDateFilter('all');
                  triggerRaceAnimation();
                }}
                className={`bg-transparent text-zinc-200 text-xs md:text-sm font-bold focus:outline-none cursor-pointer ${
                  dateFilter !== 'all' ? 'opacity-60' : ''
                }`}
              >
                <option value="ALL" className="bg-zinc-950 text-white">All Months</option>
                {availableMonths.map((mIdx) => (
                  <option key={mIdx} value={mIdx} className="bg-zinc-950 text-white">
                    {MONTH_NAMES[mIdx]}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Day Filter */}
            <div className="flex items-center gap-1 bg-zinc-900/90 px-2.5 py-1.5 rounded-xl border border-zinc-800">
              <span className="text-[11px] font-bold text-zinc-400 uppercase">Select Day:</span>
              <select
                value={selectedDay}
                onChange={(e) => {
                  setSelectedDay(e.target.value);
                  triggerRaceAnimation();
                }}
                className="bg-transparent text-zinc-200 text-xs md:text-sm font-bold focus:outline-none cursor-pointer"
              >
                {DAY_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            
            {/* 1. Date Filter */}
            <div className="flex items-center gap-1 bg-zinc-900/90 px-2.5 py-1.5 rounded-xl border border-zinc-800">
              <span className="text-[11px] font-bold text-zinc-400 uppercase">Period:</span>
              <select
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value as DateFilterType);
                  triggerRaceAnimation();
                }}
                className="bg-transparent text-zinc-200 text-xs md:text-sm font-bold focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-zinc-950 text-white">All Time</option>
                <option value="today" className="bg-zinc-950 text-white">Today</option>
                <option value="yesterday" className="bg-zinc-950 text-white">Yesterday</option>
                <option value="7days" className="bg-zinc-950 text-white">Last 7 Days</option>
                <option value="month" className="bg-zinc-950 text-white">This Month</option>
                <option value="custom" className="bg-zinc-950 text-white">Custom Range...</option>
              </select>
            </div>

            {/* Custom Date Range Pickers */}
            {dateFilter === 'custom' && (
              <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    triggerRaceAnimation();
                  }}
                  className="bg-transparent text-zinc-200 text-xs font-bold focus:outline-none"
                />
                <span className="text-zinc-600 font-bold">•</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    triggerRaceAnimation();
                  }}
                  className="bg-transparent text-zinc-200 text-xs font-bold focus:outline-none"
                />
              </div>
            )}

            {/* 2. Platform Filter */}
            <div className="flex items-center gap-1 bg-zinc-900/90 px-2.5 py-1.5 rounded-xl border border-zinc-800">
              <span className="text-[11px] font-bold text-zinc-400 uppercase">Platform:</span>
              <select
                value={selectedPlatform}
                onChange={(e) => {
                  setSelectedPlatform(e.target.value);
                  triggerRaceAnimation();
                }}
                className="bg-transparent text-zinc-200 text-xs md:text-sm font-bold focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-zinc-950 text-white">All Platforms</option>
                {availablePlatforms.map((p) => (
                  <option key={p} value={p} className="bg-zinc-950 text-white">
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Category Filter */}
            <div className="flex items-center gap-1 bg-zinc-900/90 px-2.5 py-1.5 rounded-xl border border-zinc-800">
              <span className="text-[11px] font-bold text-zinc-400 uppercase">Category:</span>
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  triggerRaceAnimation();
                }}
                className="bg-transparent text-zinc-200 text-xs md:text-sm font-bold focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-zinc-950 text-white">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name} className="bg-zinc-950 text-white">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Search Filter */}
            <div className="relative flex items-center bg-zinc-900/90 px-3 py-1.5 rounded-xl border border-zinc-800">
              <Search className="w-3.5 h-3.5 text-zinc-500 mr-2 shrink-0" />
              <input
                type="text"
                placeholder="Search food item..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent text-white text-xs md:text-sm focus:outline-none placeholder-zinc-500 w-36 md:w-44"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-zinc-500 hover:text-white ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              title="Refresh Live Orders Data"
              className="p-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-yellow-400 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

          </div>
        </div>
      </div>

      {/* =========================================================================
          VIEW MODE TABS (RACE TRACK vs PIE CHART) - BELOW FILTERS, LEFT SIDE
          ========================================================================= */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveView('race')}
          className={`flex items-center gap-2.5 px-5 py-2.5 rounded-2xl font-black text-xs md:text-sm tracking-wider uppercase transition-all duration-200 cursor-pointer ${
            activeView === 'race'
              ? 'bg-yellow-400 text-zinc-950 shadow-lg shadow-yellow-400/20'
              : 'bg-zinc-950 text-zinc-400 hover:text-white hover:bg-zinc-900 border border-zinc-900'
          }`}
        >
          <Flame className="w-4 h-4" />
          Race Track
        </button>

        <button
          type="button"
          onClick={() => setActiveView('pie')}
          className={`flex items-center gap-2.5 px-5 py-2.5 rounded-2xl font-black text-xs md:text-sm tracking-wider uppercase transition-all duration-200 cursor-pointer ${
            activeView === 'pie'
              ? 'bg-yellow-400 text-zinc-950 shadow-lg shadow-yellow-400/20'
              : 'bg-zinc-950 text-zinc-400 hover:text-white hover:bg-zinc-900 border border-zinc-900'
          }`}
        >
          <PieChart className="w-4 h-4" />
          Pie Chart
        </button>
      </div>

      {/* =========================================================================
          THE RACE TRACK LANES (N NUMBER OF RACE TRACKS)
          ========================================================================= */}
      {activeView === 'race' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-7 shadow-2xl space-y-6">
        
        {/* Track Legend Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-zinc-900 gap-2">
          <div className="flex items-center gap-3">
            <span className="text-xs font-black text-yellow-400 tracking-wider uppercase px-2.5 py-1 rounded bg-yellow-400/10 border border-yellow-400/20">
              🏁 RACE ARENA
            </span>
            <span className="text-xs text-zinc-400">
              Showing <span className="text-white font-bold">{racersList.length}</span> individual race tracks
            </span>
          </div>

          <div className="flex items-center gap-6 text-xs text-zinc-400 font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Veg
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Non-Veg
            </span>
            <span className="flex items-center gap-1.5 text-yellow-400 font-bold">
              🏁 Finish Line: 100% Leader Mark
            </span>
          </div>
        </div>

        {/* Tracks List */}
        {isLoading ? (
          <div className="py-24 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-yellow-400 animate-spin mx-auto" />
            <p className="text-sm font-bold text-zinc-300">Summoning racers to the starting line...</p>
          </div>
        ) : racersList.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <ShoppingBag className="w-10 h-10 text-zinc-600 mx-auto" />
            <p className="text-base font-bold text-white">No food items found matching your filters</p>
            <p className="text-xs text-zinc-500">Try clearing search or changing the selected category/platform</p>
          </div>
        ) : (
          <div className="space-y-4">
            {racersList.map((racer, idx) => {
              const isTop1 = racer.rank === 1;
              const isTop2 = racer.rank === 2;
              const isTop3 = racer.rank === 3;

              // Rank Badge colors
              const rankBadgeClass = isTop1
                ? 'bg-yellow-400 text-black border-yellow-300 shadow-md shadow-yellow-400/30'
                : isTop2
                ? 'bg-zinc-200 text-black border-white'
                : isTop3
                ? 'bg-amber-600 text-white border-amber-500'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800';

              // Display metric formatted string
              const metricDisplay =
                metric === 'profit'
                  ? formatINR(racer.profit)
                  : metric === 'sales'
                  ? formatINR(racer.sales)
                  : `${racer.count} orders`;

              return (
                <div
                  key={`${racer.id}-${raceTrigger}`}
                  onClick={() => setSelectedRacer(racer)}
                  className="group relative cursor-pointer"
                >
                  {/* Track Container Lane */}
                  <div className="relative w-full h-24 md:h-28 bg-gradient-to-r from-zinc-950 via-zinc-900/60 to-zinc-950 border border-zinc-900/80 hover:border-yellow-400/50 rounded-2xl overflow-hidden shadow-md transition-all duration-300 flex items-center">
                    
                    {/* Road Visuals: Lane Number & Start Line (Left) */}
                    <div className="absolute left-0 inset-y-0 w-16 md:w-20 bg-zinc-950 border-r border-zinc-800/80 flex flex-col items-center justify-center z-10 select-none">
                      <span className="text-[10px] text-zinc-500 font-bold uppercase">LANE</span>
                      <span className="text-sm md:text-base font-black text-zinc-300">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className={`mt-1 px-1.5 py-0.5 rounded text-[10px] font-black border ${rankBadgeClass}`}>
                        #{racer.rank}
                      </div>
                    </div>

                    {/* Asphalt road dashed dividing line running along middle of track */}
                    <div className="absolute left-16 md:left-20 right-14 md:right-20 top-1/2 -translate-y-1/2 border-b border-dashed border-zinc-800/60 pointer-events-none" />

                    {/* Finish Line (Right side checkered flag pattern) */}
                    <div className="absolute right-0 inset-y-0 w-14 md:w-20 bg-zinc-950 border-l border-zinc-800 flex flex-col items-center justify-center z-10 select-none">
                      {/* Checkered pattern strip */}
                      <div
                        className="w-full h-full opacity-20 flex items-center justify-center text-[10px] text-zinc-400 tracking-widest font-black [writing-mode:vertical-rl] rotate-180"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(45deg, #facc15 0, #facc15 8px, transparent 0, transparent 16px)'
                        }}
                      >
                        FINISH
                      </div>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                        <span className="text-lg">🏁</span>
                        <span className="text-[9px] font-black text-yellow-400 tracking-wider uppercase">
                          FINISH
                        </span>
                      </div>
                    </div>

                    {/* =============================================================
                        THE RUNNER: Circular Food Image in FRONT + NAME ON BACKSIDE
                        ============================================================= */}
                    <div
                      className="absolute inset-y-0 left-16 md:left-20 right-14 md:right-20 flex items-center pointer-events-none"
                    >
                      <div
                        className="flex items-center transition-all duration-1000 ease-out pointer-events-auto"
                        style={{
                          left: `${racer.progressPct}%`,
                          transform: `translateX(-${racer.progressPct}%)`,
                          position: 'absolute',
                          willChange: 'left, transform'
                        }}
                      >
                        {/* BACKSIDE: Aerodynamic Trailing Nameplate Badge */}
                        <div
                          className={`flex items-center gap-2 pl-3 pr-3.5 py-1.5 rounded-l-2xl border-y border-l transition-all duration-300 shadow-xl -mr-3 z-0 ${
                            isTop1
                              ? 'bg-zinc-900/95 border-yellow-400/80 shadow-yellow-400/20'
                              : isTop2
                              ? 'bg-zinc-900/95 border-zinc-300/80 shadow-zinc-300/10'
                              : isTop3
                              ? 'bg-zinc-900/95 border-amber-600/80'
                              : 'bg-zinc-950/95 border-zinc-800 hover:border-zinc-700'
                          }`}
                        >
                          {/* Food Name on Backside - Uniform width & padding */}
                          <div className="text-right w-[110px] md:w-[150px] shrink-0" title={racer.name}>
                            <div className="text-xs md:text-sm font-black text-white truncate tracking-tight group-hover:text-yellow-400 transition-colors">
                              {racer.name}
                            </div>
                            <div className="flex items-center justify-end gap-1.5 text-[10px] md:text-[11px] font-bold">
                              <span className="text-yellow-400">{metricDisplay}</span>
                              <span className="text-zinc-500">•</span>
                              <span className="text-zinc-400">{racer.count} sold</span>
                            </div>
                          </div>
                        </div>

                        {/* LEADING FRONT: Circular Food Photo Avatar */}
                        <div className="relative shrink-0 z-20 group-hover:scale-110 transition-transform duration-200">
                          <div
                            className={`w-14 h-14 md:w-16 md:h-16 rounded-full p-0.5 shadow-2xl bg-zinc-950 border-2 transition-all ${
                              isTop1
                                ? 'border-yellow-400 shadow-yellow-400/50 animate-pulse'
                                : isTop2
                                ? 'border-zinc-200 shadow-zinc-200/30'
                                : isTop3
                                ? 'border-amber-600'
                                : 'border-zinc-700 group-hover:border-yellow-400/80'
                            }`}
                          >
                            <img
                              src={racer.imageUrl}
                              alt={racer.name}
                              className="w-full h-full object-cover rounded-full bg-zinc-900"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src =
                                  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                              }}
                            />

                            {/* Food type dot indicator */}
                            <div className="absolute bottom-0 right-0 bg-zinc-950 p-1 rounded-full border border-zinc-800 shadow">
                              {racer.foodType === 'veg' ? (
                                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" title="Veg" />
                              ) : (
                                <div className="w-2.5 h-2.5 rounded-full bg-red-500" title="Non-Veg" />
                              )}
                            </div>

                            {/* Top 1 Crown Overlay */}
                            {isTop1 && (
                              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-base filter drop-shadow">
                                👑
                              </div>
                            )}
                          </div>
                        </div>

                      </div>
                    </div>

                    {/* Progress percentage on track */}
                    <div className="absolute right-16 md:right-24 bottom-2 text-[10px] text-zinc-600 font-bold pointer-events-none">
                      {Math.round(racer.progressPct)}% SPRINT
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
          THE PIE / DONUT CHART VIEW
          ========================================================================= */}
      {activeView === 'pie' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-7 shadow-2xl space-y-6 animate-fade-in">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-zinc-900 gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-black text-yellow-400 tracking-wider uppercase px-2.5 py-1 rounded bg-yellow-400/10 border border-yellow-400/20 flex items-center gap-1.5">
                <PieChart className="w-3.5 h-3.5" />
                PIE DISTRIBUTION
              </span>
              <span className="text-xs text-zinc-400">
                Visualizing <span className="text-white font-bold">{positiveRacers.length}</span> contributing items by{' '}
                <span className="text-yellow-400 font-bold uppercase">{metric}</span>
              </span>
            </div>

            {/* Veg vs Non-Veg share pills */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-zinc-400">Veg:</span>
                <span className="font-bold text-white">{vegShare.vegPct.toFixed(1)}%</span>
                <span className="text-zinc-500 font-mono text-[11px]">({formatMetricValue(vegShare.vegVal, metric)})</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                <span className="text-zinc-400">Non-Veg:</span>
                <span className="font-bold text-white">{vegShare.nonVegPct.toFixed(1)}%</span>
                <span className="text-zinc-500 font-mono text-[11px]">({formatMetricValue(vegShare.nonVegVal, metric)})</span>
              </div>
            </div>
          </div>

          {/* If no positive data */}
          {pieSlices.length === 0 ? (
            <div className="py-20 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-600">
                <PieChart className="w-8 h-8" />
              </div>
              <p className="text-sm font-semibold text-zinc-400">
                No performance data found for the current filter criteria.
              </p>
              <p className="text-xs text-zinc-600">
                Try selecting a broader date range or clearing the category/platform filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-2">
              {/* Donut Chart Visualization (Left Side) */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center space-y-4">
                <div className="relative w-[300px] h-[300px] sm:w-[320px] sm:h-[320px] flex items-center justify-center">
                  <svg
                    viewBox="0 0 340 340"
                    className="w-full h-full transform transition-transform duration-300"
                  >
                    {pieSlices.map((slice, idx) => {
                      const isHovered = hoveredPieIndex === idx;
                      const rOuter = isHovered ? 146 : 138;
                      const rInner = isHovered ? 82 : 86;
                      const pathData = getDonutSlicePath(170, 170, rInner, rOuter, slice.startAngle, slice.endAngle);

                      return (
                        <path
                          key={slice.id}
                          d={pathData}
                          fill={slice.color}
                          stroke="#09090b"
                          strokeWidth={isHovered ? 2.5 : 1.5}
                          className="transition-all duration-200 cursor-pointer"
                          style={{
                            opacity: hoveredPieIndex !== null && !isHovered ? 0.45 : 1,
                            filter: isHovered ? `drop-shadow(0 0 8px ${slice.color}99)` : undefined,
                            transformOrigin: '170px 170px'
                          }}
                          onMouseEnter={() => setHoveredPieIndex(idx)}
                          onMouseLeave={() => setHoveredPieIndex(null)}
                          onClick={() => {
                            if (slice.racer) {
                              setSelectedRacer(slice.racer);
                            }
                          }}
                        >
                          <title>{`${slice.name}: ${formatMetricValue(slice.value, metric)} (${slice.percentage.toFixed(1)}%)`}</title>
                        </path>
                      );
                    })}
                  </svg>

                  {/* Donut Center Display */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-6 text-center">
                    {hoveredPieIndex !== null && pieSlices[hoveredPieIndex] ? (
                      <div className="space-y-1 animate-fade-in max-w-[150px]">
                        <span
                          className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full inline-block border"
                          style={{
                            backgroundColor: `${pieSlices[hoveredPieIndex].color}20`,
                            color: pieSlices[hoveredPieIndex].color,
                            borderColor: `${pieSlices[hoveredPieIndex].color}40`
                          }}
                        >
                          {pieSlices[hoveredPieIndex].percentage.toFixed(1)}% SHARE
                        </span>
                        <h4 className="text-xs sm:text-sm font-black text-white truncate" title={pieSlices[hoveredPieIndex].name}>
                          {pieSlices[hoveredPieIndex].name}
                        </h4>
                        <p className="text-sm sm:text-base font-black text-yellow-400">
                          {formatMetricValue(pieSlices[hoveredPieIndex].value, metric)}
                        </p>
                        {pieSlices[hoveredPieIndex].racer && (
                          <span className="text-[10px] text-zinc-500 font-semibold block">
                            Rank #{pieSlices[hoveredPieIndex].racer?.rank}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">
                          TOTAL {metric.toUpperCase()}
                        </span>
                        <h3 className="text-lg sm:text-xl font-black text-white">
                          {formatMetricValue(totalPieMetric, metric)}
                        </h3>
                        <span className="text-[10px] font-bold text-yellow-400/90 block">
                          {positiveRacers.length} Items Contributing
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-zinc-500 text-center font-medium">
                  Hover slices to inspect • Click to view item stats
                </div>
              </div>

              {/* Legend & Breakdown Cards (Right Side) */}
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex items-center justify-between pb-1 border-b border-zinc-900 text-xs font-bold text-zinc-400">
                  <span>Menu Item Performance</span>
                  <span>Contribution ({metric.toUpperCase()})</span>
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {pieSlices.map((slice, idx) => {
                    const isHovered = hoveredPieIndex === idx;

                    return (
                      <div
                        key={slice.id}
                        onMouseEnter={() => setHoveredPieIndex(idx)}
                        onMouseLeave={() => setHoveredPieIndex(null)}
                        onClick={() => {
                          if (slice.racer) {
                            setSelectedRacer(slice.racer);
                          }
                        }}
                        className={`p-3 rounded-2xl border transition-all duration-200 ${
                          isHovered
                            ? 'bg-zinc-900 border-yellow-400/40 shadow-lg shadow-black/40 scale-[1.01]'
                            : 'bg-zinc-900/40 border-zinc-800/80 hover:bg-zinc-900/80 hover:border-zinc-700'
                        } ${slice.racer ? 'cursor-pointer' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-1.5">
                          {/* Item identity */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Color Dot */}
                            <span
                              className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                              style={{ backgroundColor: slice.color }}
                            />

                            {/* Thumbnail or Fallback */}
                            {slice.imageUrl ? (
                              <div className="w-7 h-7 rounded-lg overflow-hidden shrink-0 border border-zinc-800">
                                <img
                                  src={slice.imageUrl}
                                  alt={slice.name}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src =
                                      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                                  }}
                                />
                              </div>
                            ) : (
                              <div className="w-7 h-7 rounded-lg bg-zinc-800 flex items-center justify-center shrink-0 text-zinc-500">
                                <PieChart className="w-3.5 h-3.5" />
                              </div>
                            )}

                            {/* Name & Badge */}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs md:text-sm font-bold text-white truncate block">
                                  {slice.name}
                                </span>
                                {slice.foodType && (
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      slice.foodType === 'veg' ? 'bg-emerald-500' : 'bg-rose-500'
                                    }`}
                                    title={slice.foodType === 'veg' ? 'Veg' : 'Non-Veg'}
                                  />
                                )}
                              </div>
                              {slice.racer && (
                                <span className="text-[10px] text-zinc-500 font-medium">
                                  Rank #{slice.racer.rank} • {slice.racer.orderCount} orders
                                </span>
                              )}
                              {slice.isOthers && (
                                <span className="text-[10px] text-zinc-500 font-medium">
                                  Combined stats of {slice.othersCount} smaller items
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Value & Percentage */}
                          <div className="text-right shrink-0">
                            <span className="text-xs md:text-sm font-black text-yellow-400 block font-mono">
                              {formatMetricValue(slice.value, metric)}
                            </span>
                            <span className="text-[11px] font-bold text-zinc-400">
                              {slice.percentage.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(slice.percentage, 100)}%`,
                              backgroundColor: slice.color
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          RACER DETAIL MODAL (Item Economics, Volumes, Investment, Revenue & Platform Payouts)
          ========================================================================= */}
      {selectedRacer && (() => {
        const matchedFood = foodItems.find(
          (f) => f.id === selectedRacer.id || (f.name && f.name.trim().toLowerCase() === selectedRacer.name.trim().toLowerCase())
        );

        interface PlatformDetail {
          name: string;
          orderCount: number;
          quantity: number;
          grossRevenue: number;
          commissionRate: number;
          commissionAmount: number;
          kitchenRevenue: number;
          profit: number;
        }
        const platformMap = new Map<string, PlatformDetail>();

        interface VariantDetail {
          name: string;
          quantity: number;
          revenue: number;
          profit: number;
        }
        const variantMap = new Map<string, VariantDetail>();

        let totalGrossRevenue = 0;
        let totalNetProfit = 0;
        let totalQuantity = 0;
        let totalCommissionDeducted = 0;

        filteredOrders.forEach((order) => {
          const orderItems = order.items || [];
          const orderSubtotal = orderItems.reduce((sum, it) => sum + (Number(it.totalPrice) || 0), 0);
          const orderItemsProfitSum = orderItems.reduce((sum, it) => sum + (Number(it.profitAmount) || 0), 0);
          const orderTotalAmount = typeof order.totalAmount === 'number' ? order.totalAmount : orderSubtotal;
          const orderTotalProfit = typeof order.totalProfit === 'number'
            ? order.totalProfit
            : (orderItemsProfitSum - (order.restaurantDeliveryCharge || 0));

          const platformName = order.orderMode || 'Offline';
          const app = deliveryApps.find(
            (a) => a.name.toLowerCase() === platformName.toLowerCase()
          );
          const commRate = app ? Number(app.commission) || 0 : 0;

          orderItems.forEach((it) => {
            const matchesThis =
              (it.foodItemId && it.foodItemId === selectedRacer.id) ||
              (it.foodItemName && it.foodItemName.trim().toLowerCase() === selectedRacer.name.trim().toLowerCase());

            if (!matchesThis) return;

            const qty = it.quantity || 1;
            let s = Number(it.totalPrice) || 0;
            let p = typeof it.profitAmount === 'number' ? it.profitAmount : Math.round(s * 0.35);

            if (orderSubtotal > 0 && orderTotalAmount !== orderSubtotal) {
              s = s * (orderTotalAmount / orderSubtotal);
            }
            if (orderItemsProfitSum > 0 && orderTotalProfit !== orderItemsProfitSum) {
              p = p * (orderTotalProfit / orderItemsProfitSum);
            } else if (orderSubtotal > 0 && orderItemsProfitSum === 0 && orderTotalProfit !== 0) {
              p = (s / orderTotalAmount) * orderTotalProfit;
            }

            const commAmount = (s * commRate) / 100;
            const kitchenRev = s - commAmount;

            totalGrossRevenue += s;
            totalNetProfit += p;
            totalQuantity += qty;
            totalCommissionDeducted += commAmount;

            // Platform aggregation
            if (!platformMap.has(platformName)) {
              platformMap.set(platformName, {
                name: platformName,
                orderCount: 0,
                quantity: 0,
                grossRevenue: 0,
                commissionRate: commRate,
                commissionAmount: 0,
                kitchenRevenue: 0,
                profit: 0
              });
            }
            const pStat = platformMap.get(platformName)!;
            pStat.orderCount += 1;
            pStat.quantity += qty;
            pStat.grossRevenue += s;
            pStat.commissionAmount += commAmount;
            pStat.kitchenRevenue += kitchenRev;
            pStat.profit += p;

            // Variant aggregation
            const vKey = (it as any).variantName || 'Standard / Base';
            if (!variantMap.has(vKey)) {
              variantMap.set(vKey, {
                name: vKey,
                quantity: 0,
                revenue: 0,
                profit: 0
              });
            }
            const vStat = variantMap.get(vKey)!;
            vStat.quantity += qty;
            vStat.revenue += s;
            vStat.profit += p;
          });
        });

        const totalKitchenRevenue = totalGrossRevenue - totalCommissionDeducted;
        const totalInvested = Math.max(0, Math.round((totalKitchenRevenue - totalNetProfit) * 100) / 100);
        const estimatedMargin = totalGrossRevenue > 0
          ? Math.round((totalNetProfit / totalGrossRevenue) * 100)
          : 0;

        let unitName = 'pieces';
        let totalVolumeNumber = totalQuantity;
        const linkedRec = (matchedFood as any)?.linkedRecipes?.[0];
        if (linkedRec && linkedRec.unit) {
          unitName = linkedRec.unit;
          const recUnits = Number(linkedRec.recipeUnits) || 1;
          totalVolumeNumber = Math.round(totalQuantity * recUnits * 100) / 100;
        } else if (matchedFood?.variants && matchedFood.variants.length > 0) {
          unitName = 'portions';
        }

        const platformsList = Array.from(platformMap.values());
        const variantsList = Array.from(variantMap.values());

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in">
            <div className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto no-scrollbar">
              
              {/* Modal Top */}
              <div className="flex items-start justify-between pb-3 border-b border-zinc-900">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl p-0.5 bg-gradient-to-tr from-yellow-400 to-amber-500 shadow-xl shrink-0 overflow-hidden">
                    <img
                      src={selectedRacer.imageUrl}
                      alt={selectedRacer.name}
                      className="w-full h-full object-cover rounded-[14px] bg-zinc-900"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-yellow-400 text-black text-[11px] font-black font-mono">
                        Rank #{selectedRacer.rank}
                      </span>
                      <span className="text-xs text-zinc-400 uppercase font-bold tracking-wider">
                        {selectedRacer.foodType}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-white mt-1">
                      {selectedRacer.name}
                    </h3>
                    <p className="text-xs text-zinc-400 font-medium">
                      {selectedRacer.categoryNames.join(', ') || 'Menu Item'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedRacer(null)}
                  className="p-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer border border-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Core Financial & Volume Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {/* 1. Units / Volume Sold */}
                <div className="p-3 bg-zinc-900/60 rounded-2xl border border-zinc-900 space-y-1">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-[10.5px] uppercase font-bold tracking-wider">Sold Volume</span>
                    <Scale className="w-3.5 h-3.5 text-yellow-400" />
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg sm:text-xl font-black text-white font-mono">
                      {totalVolumeNumber}
                    </span>
                    <span className="text-xs font-bold text-yellow-400 uppercase font-mono">
                      {unitName}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-500 block">
                    {totalQuantity} items in {selectedRacer.orderCount} orders
                  </span>
                </div>

                {/* 2. Total Investment */}
                <div className="p-3 bg-zinc-900/60 rounded-2xl border border-zinc-900 space-y-1">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-[10.5px] uppercase font-bold tracking-wider">Total Invested</span>
                    <Wallet className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <span className="text-lg sm:text-xl font-black text-white font-mono block">
                    {formatINR(totalInvested)}
                  </span>
                  <span className="text-[10px] text-zinc-500 block">
                    Ingredients + Packaging cost
                  </span>
                </div>

                {/* 3. Total Gross Revenue */}
                <div className="p-3 bg-zinc-900/60 rounded-2xl border border-zinc-900 space-y-1">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-[10.5px] uppercase font-bold tracking-wider">Gross Revenue</span>
                    <TrendingUp className="w-3.5 h-3.5 text-yellow-400" />
                  </div>
                  <span className="text-lg sm:text-xl font-black text-yellow-400 font-mono block">
                    {formatINR(Math.round(totalGrossRevenue * 100) / 100)}
                  </span>
                  <span className="text-[10px] text-zinc-500 block">
                    Total billed to customers
                  </span>
                </div>

                {/* 4. Kitchen Net Revenue (Out of Commission) */}
                <div className="p-3 bg-zinc-900/60 rounded-2xl border border-zinc-900 space-y-1">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-[10.5px] uppercase font-bold tracking-wider">Kitchen Revenue</span>
                    <Store className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <span className="text-lg sm:text-xl font-black text-sky-400 font-mono block">
                    {formatINR(Math.round(totalKitchenRevenue * 100) / 100)}
                  </span>
                  <span className="text-[10px] text-zinc-500 block">
                    After platform commissions
                  </span>
                </div>

                {/* 5. Net Profit */}
                <div className="p-3 bg-zinc-900/60 rounded-2xl border border-zinc-900 space-y-1">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-[10.5px] uppercase font-bold tracking-wider">Net Profit</span>
                    <Flame className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <span className="text-lg sm:text-xl font-black text-emerald-400 font-mono block">
                    {formatINR(Math.round(totalNetProfit * 100) / 100)}
                  </span>
                  <span className="text-[10px] text-zinc-500 block">
                    Your profit on this dish
                  </span>
                </div>

                {/* 6. Estimated Margin */}
                <div className="p-3 bg-zinc-900/60 rounded-2xl border border-zinc-900 space-y-1">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-[10.5px] uppercase font-bold tracking-wider">Estimated Margin</span>
                    <Percent className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <span className="text-lg sm:text-xl font-black text-purple-400 font-mono block">
                    {estimatedMargin}%
                  </span>
                  <span className="text-[10px] text-zinc-500 block">
                    Profit margin on gross sales
                  </span>
                </div>
              </div>

              {/* Platform Breakdown: Kitchen Revenue & Commission by Platform */}
              <div className="space-y-2 bg-zinc-900/40 p-3.5 rounded-2xl border border-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white uppercase tracking-wider block">
                    Platform Breakdown (Kitchen Revenue vs Commission)
                  </span>
                  <span className="text-[10.5px] text-zinc-400 font-mono">
                    {platformsList.length} {platformsList.length === 1 ? 'platform' : 'platforms'}
                  </span>
                </div>

                {platformsList.length === 0 ? (
                  <p className="text-xs text-zinc-500 italic py-2">No orders recorded for this dish yet.</p>
                ) : (
                  <div className="space-y-2 pt-1">
                    {platformsList.map((p) => {
                      return (
                        <div
                          key={p.name}
                          className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-white text-xs px-2 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
                              {p.name}
                            </span>
                            <span className="text-[11px] text-zinc-400">
                              {p.quantity} sold ({p.orderCount} orders)
                            </span>
                          </div>

                          <div className="grid grid-cols-3 sm:flex items-center gap-3 sm:gap-4 font-mono text-[11px]">
                            <div>
                              <span className="text-[9.5px] text-zinc-500 uppercase block font-sans">Gross</span>
                              <span className="text-zinc-300 font-bold">{formatINR(Math.round(p.grossRevenue * 100) / 100)}</span>
                            </div>
                            <div>
                              <span className="text-[9.5px] text-zinc-500 uppercase block font-sans">
                                Comm ({p.commissionRate}%)
                              </span>
                              <span className="text-rose-400 font-bold">
                                -{formatINR(Math.round(p.commissionAmount * 100) / 100)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[9.5px] text-zinc-400 uppercase block font-sans font-bold">
                                Kitchen Received
                              </span>
                              <span className="text-yellow-400 font-black">
                                {formatINR(Math.round(p.kitchenRevenue * 100) / 100)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Variants Breakdown if multiple variants sold */}
              {variantsList.length > 1 && (
                <div className="space-y-2 bg-zinc-900/40 p-3 rounded-2xl border border-zinc-900">
                  <span className="text-xs font-black text-white uppercase tracking-wider block">
                    Portion & Variant Breakdown
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {variantsList.map((v) => (
                      <div
                        key={v.name}
                        className="p-2 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-zinc-200 block">{v.name}</span>
                          <span className="text-[10.5px] text-zinc-400 font-mono">{v.quantity} sold</span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="text-yellow-400 font-bold block">{formatINR(Math.round(v.revenue * 100) / 100)}</span>
                          <span className="text-emerald-400 text-[10.5px] block">+{formatINR(Math.round(v.profit * 100) / 100)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedRacer(null)}
                  className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xl border border-zinc-800 transition cursor-pointer"
                >
                  Close Item Details
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
};

export default FoodPayStreak;
