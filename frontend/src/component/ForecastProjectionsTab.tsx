import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Sparkles,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Zap,
  BarChart3,
  Layers,
  IndianRupee,
  ShoppingBag,
  RefreshCw,
  Flame,
  CheckCircle2,
  Activity
} from 'lucide-react';

// =========================================================================
// TYPE DEFINITIONS
// =========================================================================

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

export interface ForecastProjectionsTabProps {
  orders: Order[];
  availablePlatforms: string[];
  deliveryAppsList?: Array<{ id: number; name: string; commission: number }>;
  onRefresh?: () => void;
  isLoading?: boolean;
}

type TimeframeType = 'daily' | 'weekly' | 'monthly' | 'yearly';
type MetricType = 'orders' | 'sales' | 'profit';
type ViewModeType = 'daily_pace' | 'cumulative';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface ChartPoint {
  day?: number;
  label: string;
  dayOfWeek: string;
  isActual: boolean;
  isToday: boolean;
  isYesterday: boolean;
  dailyOrders: number;
  dailySales: number;
  dailyProfit: number;
  cumOrders: number;
  cumSales: number;
  cumProfit: number;
  optimisticCumOrders?: number;
  conservativeCumOrders?: number;
  optimisticDailyOrders?: number;
  conservativeDailyOrders?: number;
}

export const ForecastProjectionsTab: React.FC<ForecastProjectionsTabProps> = ({
  orders,
  availablePlatforms,
  onRefresh,
  isLoading
}) => {
  // Current calendar markers
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed
  const todayDate = now.getDate();
  const currentHour = now.getHours();

  // Filter states
  const [timeframe, setTimeframe] = useState<TimeframeType>('monthly');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');
  const [selectedMetric, setSelectedMetric] = useState<MetricType>('orders');
  const [viewMode, setViewMode] = useState<ViewModeType>('daily_pace');

  // Month & Year picker state
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);

  // Hover state for interactive chart
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Available years from orders
  const availableYears = useMemo(() => {
    const ySet = new Set<number>([currentYear]);
    orders.forEach((o) => {
      if (o.createdAt) {
        const y = new Date(o.createdAt).getFullYear();
        if (!isNaN(y) && y > 2000) ySet.add(y);
      }
    });
    return Array.from(ySet).sort((a, b) => b - a);
  }, [orders, currentYear]);

  // Number formatters
  const formatINR = (val: number) => '₹' + Math.round(val).toLocaleString('en-IN');
  const formatShortINR = (val: number) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
    return `₹${Math.round(val)}`;
  };
  const formatMetricVal = (val: number, metric: MetricType) => {
    if (metric === 'orders') return Math.round(val).toLocaleString('en-IN');
    return formatINR(val);
  };
  const formatMetricShort = (val: number, metric: MetricType) => {
    if (metric === 'orders') return Math.round(val).toLocaleString('en-IN');
    return formatShortINR(val);
  };

  // -------------------------------------------------------------------------
  // 1. FILTER ORDERS BY PLATFORM
  // -------------------------------------------------------------------------
  const platformOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status && o.status.toLowerCase() === 'cancelled') return false;
      if (selectedPlatform === 'ALL') return true;
      return (o.orderMode || '').trim().toLowerCase() === selectedPlatform.trim().toLowerCase();
    });
  }, [orders, selectedPlatform]);

  // -------------------------------------------------------------------------
  // 2. DAY-OF-WEEK HISTORICAL SEASONALITY RATIOS
  // -------------------------------------------------------------------------
  const dowSeasonality = useMemo(() => {
    // Collect counts and revenues per DOW across historical data
    const counts = [0, 0, 0, 0, 0, 0, 0];
    const totals = [0, 0, 0, 0, 0, 0, 0];
    const profits = [0, 0, 0, 0, 0, 0, 0];
    const uniqueDaysPerDow: [Set<string>, Set<string>, Set<string>, Set<string>, Set<string>, Set<string>, Set<string>] = [
      new Set(), new Set(), new Set(), new Set(), new Set(), new Set(), new Set()
    ];

    platformOrders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return;
      const dow = d.getDay();
      const dateKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      uniqueDaysPerDow[dow].add(dateKey);
      counts[dow] += 1;
      totals[dow] += Number(o.totalAmount || 0);
      profits[dow] += Number(o.totalProfit || 0);
    });

    const dowWeights: { orders: number[]; sales: number[]; profit: number[] } = {
      orders: [1, 1, 1, 1, 1, 1, 1],
      sales: [1, 1, 1, 1, 1, 1, 1],
      profit: [1, 1, 1, 1, 1, 1, 1]
    };

    // Calculate averages per DOW
    const avgOrders = counts.map((c, i) => (uniqueDaysPerDow[i].size > 0 ? c / uniqueDaysPerDow[i].size : 0));
    const avgSales = totals.map((t, i) => (uniqueDaysPerDow[i].size > 0 ? t / uniqueDaysPerDow[i].size : 0));
    const avgProfit = profits.map((p, i) => (uniqueDaysPerDow[i].size > 0 ? p / uniqueDaysPerDow[i].size : 0));

    const meanOrders = avgOrders.reduce((a, b) => a + b, 0) / 7 || 1;
    const meanSales = avgSales.reduce((a, b) => a + b, 0) / 7 || 1;
    const meanProfit = avgProfit.reduce((a, b) => a + b, 0) / 7 || 1;

    for (let i = 0; i < 7; i++) {
      // Clamped weight between 0.65 and 1.65 to ensure realistic bounds
      dowWeights.orders[i] = avgOrders[i] > 0 ? Math.min(1.65, Math.max(0.65, avgOrders[i] / meanOrders)) : (i === 0 || i === 6 ? 1.25 : 0.95);
      dowWeights.sales[i] = avgSales[i] > 0 ? Math.min(1.65, Math.max(0.65, avgSales[i] / meanSales)) : (i === 0 || i === 6 ? 1.25 : 0.95);
      dowWeights.profit[i] = avgProfit[i] > 0 ? Math.min(1.65, Math.max(0.65, avgProfit[i] / meanProfit)) : (i === 0 || i === 6 ? 1.25 : 0.95);
    }

    return dowWeights;
  }, [platformOrders]);

  // -------------------------------------------------------------------------
  // 3. TODAY VS YESTERDAY & RECENT COMPARISON ENGINE
  // -------------------------------------------------------------------------
  const recentDaysComparison = useMemo(() => {
    let todayOrdersCount = 0;
    let todaySales = 0;
    let todayProfit = 0;

    let yesterdayOrdersCount = 0;
    let yesterdaySales = 0;
    let yesterdayProfit = 0;

    let dayBeforeOrdersCount = 0;
    let dayBeforeSales = 0;
    let dayBeforeProfit = 0;

    // Past 7 days breakdown for visual comparison lines
    const last7Days: Array<{
      dateStr: string;
      label: string;
      dayName: string;
      orders: number;
      sales: number;
      profit: number;
      isToday: boolean;
      isYesterday: boolean;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(currentYear, currentMonth, todayDate - i);
      const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
      const dEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();

      let dOrders = 0;
      let dSales = 0;
      let dProfit = 0;

      platformOrders.forEach((o) => {
        if (!o.createdAt) return;
        const oTime = new Date(o.createdAt).getTime();
        if (oTime >= dStart && oTime <= dEnd) {
          dOrders += 1;
          dSales += Number(o.totalAmount || 0);
          dProfit += Number(o.totalProfit || 0);
        }
      });

      if (i === 0) {
        todayOrdersCount = dOrders;
        todaySales = dSales;
        todayProfit = dProfit;
      } else if (i === 1) {
        yesterdayOrdersCount = dOrders;
        yesterdaySales = dSales;
        yesterdayProfit = dProfit;
      } else if (i === 2) {
        dayBeforeOrdersCount = dOrders;
        dayBeforeSales = dSales;
        dayBeforeProfit = dProfit;
      }

      last7Days.push({
        dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        label: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`,
        dayName: DAY_SHORT[d.getDay()],
        orders: dOrders,
        sales: dSales,
        profit: dProfit,
        isToday: i === 0,
        isYesterday: i === 1
      });
    }

    // Deltas
    const orderDeltaVsYesterday = todayOrdersCount - yesterdayOrdersCount;
    const orderDeltaPct = yesterdayOrdersCount > 0 ? ((orderDeltaVsYesterday / yesterdayOrdersCount) * 100) : (todayOrdersCount > 0 ? 100 : 0);

    const salesDeltaVsYesterday = todaySales - yesterdaySales;
    const salesDeltaPct = yesterdaySales > 0 ? ((salesDeltaVsYesterday / yesterdaySales) * 100) : (todaySales > 0 ? 100 : 0);

    const profitDeltaVsYesterday = todayProfit - yesterdayProfit;
    const profitDeltaPct = yesterdayProfit > 0 ? ((profitDeltaVsYesterday / yesterdayProfit) * 100) : (todayProfit > 0 ? 100 : 0);

    return {
      todayOrdersCount,
      todaySales,
      todayProfit,
      yesterdayOrdersCount,
      yesterdaySales,
      yesterdayProfit,
      dayBeforeOrdersCount,
      dayBeforeSales,
      dayBeforeProfit,
      orderDeltaVsYesterday,
      orderDeltaPct,
      salesDeltaVsYesterday,
      salesDeltaPct,
      profitDeltaVsYesterday,
      profitDeltaPct,
      last7Days
    };
  }, [platformOrders, currentYear, currentMonth, todayDate]);

  // -------------------------------------------------------------------------
  // 4. MONTHLY TIMEFRAME FORECAST ENGINE (PRIMARY FOCUS)
  // -------------------------------------------------------------------------
  const monthlyForecast = useMemo(() => {
    const isCurrentMonthView = selectedYear === currentYear && selectedMonth === currentMonth;
    const daysInSelectedMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

    // Actual counts per day (1 to daysInSelectedMonth)
    const dailyActuals: Array<{ orders: number; sales: number; profit: number }> = Array.from(
      { length: daysInSelectedMonth + 1 },
      () => ({ orders: 0, sales: 0, profit: 0 })
    );

    platformOrders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return;
      if (d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
        const dayNum = d.getDate();
        if (dayNum >= 1 && dayNum <= daysInSelectedMonth) {
          dailyActuals[dayNum].orders += 1;
          dailyActuals[dayNum].sales += Number(o.totalAmount || 0);
          dailyActuals[dayNum].profit += Number(o.totalProfit || 0);
        }
      }
    });

    // MTD actuals up to effective elapsed day
    const effectiveElapsedDay = isCurrentMonthView ? Math.min(todayDate, daysInSelectedMonth) : daysInSelectedMonth;

    let mtdOrders = 0;
    let mtdSales = 0;
    let mtdProfit = 0;

    for (let d = 1; d <= effectiveElapsedDay; d++) {
      mtdOrders += dailyActuals[d].orders;
      mtdSales += dailyActuals[d].sales;
      mtdProfit += dailyActuals[d].profit;
    }

    // Days elapsed & days remaining
    const daysElapsed = isCurrentMonthView ? Math.max(1, effectiveElapsedDay) : daysInSelectedMonth;
    const daysRemaining = isCurrentMonthView ? Math.max(0, daysInSelectedMonth - effectiveElapsedDay) : 0;

    // Previous month daily average for smoothing early-month volatility
    let prevMonthOrders = 0;
    let prevMonthSales = 0;
    let prevMonthProfit = 0;
    const prevMonthIdx = selectedMonth === 0 ? 11 : selectedMonth - 1;
    const prevMonthYr = selectedMonth === 0 ? selectedYear - 1 : selectedYear;
    const daysInPrevMonth = new Date(prevMonthYr, prevMonthIdx + 1, 0).getDate();

    platformOrders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (d.getFullYear() === prevMonthYr && d.getMonth() === prevMonthIdx) {
        prevMonthOrders += 1;
        prevMonthSales += Number(o.totalAmount || 0);
        prevMonthProfit += Number(o.totalProfit || 0);
      }
    });

    const prevDailyOrders = prevMonthOrders / daysInPrevMonth || 10;
    const prevDailySales = prevMonthSales / daysInPrevMonth || 3000;
    const prevDailyProfit = prevMonthProfit / daysInPrevMonth || 1200;

    // Daily run-rates (with Bayesian smoothing for first 3 days of month)
    let dailyRateOrders: number;
    let dailyRateSales: number;
    let dailyRateProfit: number;

    if (daysElapsed <= 2 && isCurrentMonthView) {
      // Blend 60% previous month baseline + 40% current day pace to avoid erratic 1-day projections
      dailyRateOrders = mtdOrders > 0 ? (mtdOrders / daysElapsed) * 0.45 + prevDailyOrders * 0.55 : prevDailyOrders;
      dailyRateSales = mtdSales > 0 ? (mtdSales / daysElapsed) * 0.45 + prevDailySales * 0.55 : prevDailySales;
      dailyRateProfit = mtdProfit > 0 ? (mtdProfit / daysElapsed) * 0.45 + prevDailyProfit * 0.55 : prevDailyProfit;
    } else {
      dailyRateOrders = mtdOrders / daysElapsed;
      dailyRateSales = mtdSales / daysElapsed;
      dailyRateProfit = mtdProfit / daysElapsed;
    }

    // Recent momentum factor: compare last 3 days pace vs overall month pace
    let momentum = 1.0;
    if (isCurrentMonthView && effectiveElapsedDay >= 3) {
      const recent3Orders = (dailyActuals[effectiveElapsedDay].orders + dailyActuals[effectiveElapsedDay - 1].orders + dailyActuals[effectiveElapsedDay - 2].orders) / 3;
      const baseline = dailyRateOrders || 1;
      momentum = Math.min(1.30, Math.max(0.75, recent3Orders / baseline));
    }

    // Projection calculation for future days
    let projectedFutureOrders = 0;
    let projectedFutureSales = 0;
    let projectedFutureProfit = 0;

    // Projected values per day for graph
    const chartPoints: ChartPoint[] = [];

    let runningCumOrders = 0;
    let runningCumSales = 0;
    let runningCumProfit = 0;

    for (let d = 1; d <= daysInSelectedMonth; d++) {
      const dateObj = new Date(selectedYear, selectedMonth, d);
      const dow = dateObj.getDay();
      const isActualDay = isCurrentMonthView ? d <= effectiveElapsedDay : true;
      const isTodayDay = isCurrentMonthView && d === todayDate;
      const isYesterdayDay = isCurrentMonthView && d === todayDate - 1;

      let dOrders = 0;
      let dSales = 0;
      let dProfit = 0;

      if (isActualDay) {
        dOrders = dailyActuals[d].orders;
        dSales = dailyActuals[d].sales;
        dProfit = dailyActuals[d].profit;
        runningCumOrders += dOrders;
        runningCumSales += dSales;
        runningCumProfit += dProfit;
      } else {
        // AI Future Projection for day d
        const weightOrders = dowSeasonality.orders[dow] * momentum;
        const weightSales = dowSeasonality.sales[dow] * momentum;
        const weightProfit = dowSeasonality.profit[dow] * momentum;

        dOrders = Math.max(1, dailyRateOrders * weightOrders);
        dSales = Math.max(100, dailyRateSales * weightSales);
        dProfit = Math.max(40, dailyRateProfit * weightProfit);

        projectedFutureOrders += dOrders;
        projectedFutureSales += dSales;
        projectedFutureProfit += dProfit;

        runningCumOrders += dOrders;
        runningCumSales += dSales;
        runningCumProfit += dProfit;
      }

      // Corridors
      const optMultiplier = 1.18;
      const conMultiplier = 0.85;

      chartPoints.push({
        day: d,
        label: `${d} ${MONTH_SHORT[selectedMonth]}`,
        dayOfWeek: DAY_SHORT[dow],
        isActual: isActualDay,
        isToday: isTodayDay,
        isYesterday: isYesterdayDay,
        dailyOrders: Math.round(dOrders * 10) / 10,
        dailySales: Math.round(dSales),
        dailyProfit: Math.round(dProfit),
        cumOrders: Math.round(runningCumOrders),
        cumSales: Math.round(runningCumSales),
        cumProfit: Math.round(runningCumProfit),
        optimisticCumOrders: Math.round(runningCumOrders * (isActualDay ? 1 : optMultiplier)),
        conservativeCumOrders: Math.round(runningCumOrders * (isActualDay ? 1 : conMultiplier)),
        optimisticDailyOrders: Math.round(dOrders * (isActualDay ? 1 : optMultiplier)),
        conservativeDailyOrders: Math.round(dOrders * (isActualDay ? 1 : conMultiplier))
      });
    }

    // Final Forecast Totals
    const projectedTotalOrders = isCurrentMonthView ? Math.round(mtdOrders + projectedFutureOrders) : mtdOrders;
    const projectedTotalSales = isCurrentMonthView ? Math.round(mtdSales + projectedFutureSales) : mtdSales;
    const projectedTotalProfit = isCurrentMonthView ? Math.round(mtdProfit + projectedFutureProfit) : mtdProfit;

    // Confidence ranges
    const conservativeOrders = Math.round(projectedTotalOrders * 0.88);
    const optimisticOrders = Math.round(projectedTotalOrders * 1.15);

    const conservativeSales = Math.round(projectedTotalSales * 0.88);
    const optimisticSales = Math.round(projectedTotalSales * 1.15);

    const conservativeProfit = Math.round(projectedTotalProfit * 0.88);
    const optimisticProfit = Math.round(projectedTotalProfit * 1.15);

    // Run-rate needed to hit forecast
    const dailyOrdersNeeded = daysRemaining > 0 ? Math.ceil(projectedFutureOrders / daysRemaining) : dailyRateOrders;
    const dailySalesNeeded = daysRemaining > 0 ? Math.round(projectedFutureSales / daysRemaining) : dailyRateSales;

    // Projected Profit Margin
    const projectedMargin = projectedTotalSales > 0 ? (projectedTotalProfit / projectedTotalSales) * 100 : 0;
    const currentMargin = mtdSales > 0 ? (mtdProfit / mtdSales) * 100 : 0;

    return {
      isCurrentMonthView,
      daysInSelectedMonth,
      effectiveElapsedDay,
      daysElapsed,
      daysRemaining,
      mtdOrders,
      mtdSales,
      mtdProfit,
      dailyRateOrders,
      dailyRateSales,
      dailyRateProfit,
      momentum,
      projectedTotalOrders,
      projectedTotalSales,
      projectedTotalProfit,
      conservativeOrders,
      optimisticOrders,
      conservativeSales,
      optimisticSales,
      conservativeProfit,
      optimisticProfit,
      dailyOrdersNeeded,
      dailySalesNeeded,
      projectedMargin,
      currentMargin,
      chartPoints
    };
  }, [
    platformOrders,
    selectedYear,
    selectedMonth,
    currentYear,
    currentMonth,
    todayDate,
    dowSeasonality
  ]);

  // -------------------------------------------------------------------------
  // 5. WEEKLY TIMEFRAME FORECAST ENGINE
  // -------------------------------------------------------------------------
  const weeklyForecast = useMemo(() => {
    // Current week: Monday to Sunday
    const curr = new Date(currentYear, currentMonth, todayDate);
    const day = curr.getDay();
    const diffToMonday = curr.getDate() - day + (day === 0 ? -6 : 1);
    const mondayDate = new Date(curr.setDate(diffToMonday));

    const weekDays: Array<{
      d: Date;
      label: string;
      dow: number;
      isActual: boolean;
      isToday: boolean;
      orders: number;
      sales: number;
      profit: number;
    }> = [];

    let wtdOrders = 0;
    let wtdSales = 0;
    let wtdProfit = 0;
    let elapsedDaysInWeek = 0;

    for (let i = 0; i < 7; i++) {
      const d = new Date(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate() + i);
      const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
      const dEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
      const isActual = d.getTime() <= new Date().getTime();
      const isToday = d.getDate() === todayDate && d.getMonth() === currentMonth && d.getFullYear() === currentYear;

      let dOrders = 0;
      let dSales = 0;
      let dProfit = 0;

      if (isActual) {
        elapsedDaysInWeek += 1;
        platformOrders.forEach((o) => {
          if (!o.createdAt) return;
          const oTime = new Date(o.createdAt).getTime();
          if (oTime >= dStart && oTime <= dEnd) {
            dOrders += 1;
            dSales += Number(o.totalAmount || 0);
            dProfit += Number(o.totalProfit || 0);
          }
        });
        wtdOrders += dOrders;
        wtdSales += dSales;
        wtdProfit += dProfit;
      }

      weekDays.push({
        d,
        label: `${DAY_SHORT[d.getDay()]} (${d.getDate()} ${MONTH_SHORT[d.getMonth()]})`,
        dow: d.getDay(),
        isActual,
        isToday,
        orders: dOrders,
        sales: dSales,
        profit: dProfit
      });
    }

    const avgOrdersPerDay = elapsedDaysInWeek > 0 ? wtdOrders / elapsedDaysInWeek : 10;
    const avgSalesPerDay = elapsedDaysInWeek > 0 ? wtdSales / elapsedDaysInWeek : 3000;
    const avgProfitPerDay = elapsedDaysInWeek > 0 ? wtdProfit / elapsedDaysInWeek : 1200;

    let projWeekOrders = wtdOrders;
    let projWeekSales = wtdSales;
    let projWeekProfit = wtdProfit;

    const chartPoints: ChartPoint[] = weekDays.map((wd) => {
      let orders = wd.orders;
      let sales = wd.sales;
      let profit = wd.profit;

      if (!wd.isActual) {
        const weight = dowSeasonality.orders[wd.dow];
        orders = Math.round(avgOrdersPerDay * weight);
        sales = Math.round(avgSalesPerDay * weight);
        profit = Math.round(avgProfitPerDay * weight);
        projWeekOrders += orders;
        projWeekSales += sales;
        projWeekProfit += profit;
      }

      return {
        label: wd.label,
        dayOfWeek: DAY_SHORT[wd.dow],
        isActual: wd.isActual,
        isToday: wd.isToday,
        isYesterday: false,
        dailyOrders: orders,
        dailySales: sales,
        dailyProfit: profit,
        cumOrders: 0,
        cumSales: 0,
        cumProfit: 0
      };
    });

    let runningOrders = 0;
    let runningSales = 0;
    let runningProfit = 0;
    chartPoints.forEach((pt) => {
      runningOrders += pt.dailyOrders;
      runningSales += pt.dailySales;
      runningProfit += pt.dailyProfit;
      pt.cumOrders = runningOrders;
      pt.cumSales = runningSales;
      pt.cumProfit = runningProfit;
    });

    return {
      wtdOrders,
      wtdSales,
      wtdProfit,
      elapsedDaysInWeek,
      projWeekOrders,
      projWeekSales,
      projWeekProfit,
      chartPoints
    };
  }, [platformOrders, currentYear, currentMonth, todayDate, dowSeasonality]);

  // -------------------------------------------------------------------------
  // 6. DAILY (HOURLY) TIMEFRAME FORECAST ENGINE
  // -------------------------------------------------------------------------
  const dailyForecast = useMemo(() => {
    // 24 hours of today
    const hourlyActuals = Array.from({ length: 24 }, () => ({ orders: 0, sales: 0, profit: 0 }));
    const todayStart = new Date(currentYear, currentMonth, todayDate, 0, 0, 0, 0).getTime();
    const todayEnd = new Date(currentYear, currentMonth, todayDate, 23, 59, 59, 999).getTime();

    platformOrders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (d.getTime() >= todayStart && d.getTime() <= todayEnd) {
        const hr = d.getHours();
        hourlyActuals[hr].orders += 1;
        hourlyActuals[hr].sales += Number(o.totalAmount || 0);
        hourlyActuals[hr].profit += Number(o.totalProfit || 0);
      }
    });

    // Typical hourly curve distribution in restaurants
    const hourlyWeights = [
      0.01, 0.005, 0.002, 0.001, 0.002, 0.01, 0.02, 0.04, 0.06, 0.07, 0.08, 0.09,
      0.10, 0.09, 0.06, 0.04, 0.04, 0.05, 0.07, 0.10, 0.11, 0.09, 0.05, 0.02
    ];

    let ordersSoFar = 0;
    let salesSoFar = 0;
    let profitSoFar = 0;

    for (let h = 0; h <= currentHour; h++) {
      ordersSoFar += hourlyActuals[h].orders;
      salesSoFar += hourlyActuals[h].sales;
      profitSoFar += hourlyActuals[h].profit;
    }

    const elapsedWeight = hourlyWeights.slice(0, currentHour + 1).reduce((a, b) => a + b, 0) || 0.1;
    const estimatedDayTotalOrders = ordersSoFar > 0 ? Math.round(ordersSoFar / elapsedWeight) : 20;
    const estimatedDayTotalSales = salesSoFar > 0 ? Math.round(salesSoFar / elapsedWeight) : 6000;
    const estimatedDayTotalProfit = profitSoFar > 0 ? Math.round(profitSoFar / elapsedWeight) : 2400;

    const chartPoints: ChartPoint[] = hourlyActuals.map((hrData, h) => {
      const isActual = h <= currentHour;
      const isNow = h === currentHour;
      let orders = hrData.orders;
      let sales = hrData.sales;
      let profit = hrData.profit;

      if (!isActual) {
        orders = Math.round(estimatedDayTotalOrders * hourlyWeights[h]);
        sales = Math.round(estimatedDayTotalSales * hourlyWeights[h]);
        profit = Math.round(estimatedDayTotalProfit * hourlyWeights[h]);
      }

      return {
        label: `${h}:00`,
        dayOfWeek: `${h}:00`,
        isActual,
        isToday: isNow,
        isYesterday: false,
        dailyOrders: orders,
        dailySales: sales,
        dailyProfit: profit,
        cumOrders: 0,
        cumSales: 0,
        cumProfit: 0
      };
    });

    let runningOrders = 0;
    let runningSales = 0;
    let runningProfit = 0;
    chartPoints.forEach((pt) => {
      runningOrders += pt.dailyOrders;
      runningSales += pt.dailySales;
      runningProfit += pt.dailyProfit;
      pt.cumOrders = runningOrders;
      pt.cumSales = runningSales;
      pt.cumProfit = runningProfit;
    });

    return {
      ordersSoFar,
      salesSoFar,
      profitSoFar,
      currentHour,
      estimatedDayTotalOrders,
      estimatedDayTotalSales,
      estimatedDayTotalProfit,
      chartPoints
    };
  }, [platformOrders, currentYear, currentMonth, todayDate, currentHour]);

  // -------------------------------------------------------------------------
  // 7. YEARLY TIMEFRAME FORECAST ENGINE
  // -------------------------------------------------------------------------
  const yearlyForecast = useMemo(() => {
    const monthlyData = Array.from({ length: 12 }, () => ({ orders: 0, sales: 0, profit: 0 }));

    platformOrders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (d.getFullYear() === selectedYear) {
        const m = d.getMonth();
        monthlyData[m].orders += 1;
        monthlyData[m].sales += Number(o.totalAmount || 0);
        monthlyData[m].profit += Number(o.totalProfit || 0);
      }
    });

    const isCurrentYear = selectedYear === currentYear;
    const elapsedMonths = isCurrentYear ? currentMonth + 1 : 12;

    let ytdOrders = 0;
    let ytdSales = 0;
    let ytdProfit = 0;

    for (let m = 0; m < elapsedMonths; m++) {
      ytdOrders += monthlyData[m].orders;
      ytdSales += monthlyData[m].sales;
      ytdProfit += monthlyData[m].profit;
    }

    const avgOrdersPerMonth = elapsedMonths > 0 ? ytdOrders / elapsedMonths : 300;
    const avgSalesPerMonth = elapsedMonths > 0 ? ytdSales / elapsedMonths : 90000;
    const avgProfitPerMonth = elapsedMonths > 0 ? ytdProfit / elapsedMonths : 36000;

    let projYearOrders = ytdOrders;
    let projYearSales = ytdSales;
    let projYearProfit = ytdProfit;

    const chartPoints: ChartPoint[] = monthlyData.map((mData, m) => {
      const isActual = isCurrentYear ? m <= currentMonth : true;
      const isCurrent = isCurrentYear && m === currentMonth;

      let orders = mData.orders;
      let sales = mData.sales;
      let profit = mData.profit;

      if (!isActual) {
        // Boost festival months (Oct, Nov, Dec: index 9, 10, 11)
        const festiveWeight = m >= 9 ? 1.25 : 1.0;
        orders = Math.round(avgOrdersPerMonth * festiveWeight);
        sales = Math.round(avgSalesPerMonth * festiveWeight);
        profit = Math.round(avgProfitPerMonth * festiveWeight);
        projYearOrders += orders;
        projYearSales += sales;
        projYearProfit += profit;
      }

      return {
        label: MONTH_SHORT[m],
        dayOfWeek: MONTH_SHORT[m],
        isActual,
        isToday: isCurrent,
        isYesterday: false,
        dailyOrders: orders,
        dailySales: sales,
        dailyProfit: profit,
        cumOrders: 0,
        cumSales: 0,
        cumProfit: 0
      };
    });

    let runningOrders = 0;
    let runningSales = 0;
    let runningProfit = 0;
    chartPoints.forEach((pt) => {
      runningOrders += pt.dailyOrders;
      runningSales += pt.dailySales;
      runningProfit += pt.dailyProfit;
      pt.cumOrders = runningOrders;
      pt.cumSales = runningSales;
      pt.cumProfit = runningProfit;
    });

    return {
      ytdOrders,
      ytdSales,
      ytdProfit,
      projYearOrders,
      projYearSales,
      projYearProfit,
      chartPoints
    };
  }, [platformOrders, selectedYear, currentYear, currentMonth]);

  // -------------------------------------------------------------------------
  // 8. ACTIVE TIMEFRAME ADAPTER FOR CHART RENDERING
  // -------------------------------------------------------------------------
  const activeForecast = useMemo(() => {
    if (timeframe === 'weekly') {
      return {
        points: weeklyForecast.chartPoints,
        title: 'Current Week Trajectory & Forecast',
        projectedOrders: weeklyForecast.projWeekOrders,
        projectedSales: weeklyForecast.projWeekSales,
        projectedProfit: weeklyForecast.projWeekProfit,
        actualOrders: weeklyForecast.wtdOrders,
        actualSales: weeklyForecast.wtdSales,
        actualProfit: weeklyForecast.wtdProfit,
        periodLabel: 'Week Ending Projection',
        remainingText: `${7 - weeklyForecast.elapsedDaysInWeek} days remaining`
      };
    } else if (timeframe === 'daily') {
      return {
        points: dailyForecast.chartPoints,
        title: "Today's Intraday Pace & Closing Forecast",
        projectedOrders: dailyForecast.estimatedDayTotalOrders,
        projectedSales: dailyForecast.estimatedDayTotalSales,
        projectedProfit: dailyForecast.estimatedDayTotalProfit,
        actualOrders: dailyForecast.ordersSoFar,
        actualSales: dailyForecast.salesSoFar,
        actualProfit: dailyForecast.profitSoFar,
        periodLabel: 'Day Closing Projection',
        remainingText: `${23 - dailyForecast.currentHour} hours left today`
      };
    } else if (timeframe === 'yearly') {
      return {
        points: yearlyForecast.chartPoints,
        title: `${selectedYear} Annual Trajectory & Year-End Forecast`,
        projectedOrders: yearlyForecast.projYearOrders,
        projectedSales: yearlyForecast.projYearSales,
        projectedProfit: yearlyForecast.projYearProfit,
        actualOrders: yearlyForecast.ytdOrders,
        actualSales: yearlyForecast.ytdSales,
        actualProfit: yearlyForecast.ytdProfit,
        periodLabel: 'Year-End 2026 Projection',
        remainingText: `${12 - (currentMonth + 1)} months remaining`
      };
    }

    // Default: Monthly
    return {
      points: monthlyForecast.chartPoints,
      title: `${MONTH_NAMES[selectedMonth]} ${selectedYear} Month-End Forecast`,
      projectedOrders: monthlyForecast.projectedTotalOrders,
      projectedSales: monthlyForecast.projectedTotalSales,
      projectedProfit: monthlyForecast.projectedTotalProfit,
      actualOrders: monthlyForecast.mtdOrders,
      actualSales: monthlyForecast.mtdSales,
      actualProfit: monthlyForecast.mtdProfit,
      periodLabel: 'Month-End Projection',
      remainingText: `${monthlyForecast.daysRemaining} days left in month`
    };
  }, [timeframe, monthlyForecast, weeklyForecast, dailyForecast, yearlyForecast, selectedMonth, selectedYear, currentMonth]);

  // -------------------------------------------------------------------------
  // 9. SVG CHART COORDINATE GENERATOR
  // -------------------------------------------------------------------------
  const svgWidth = 960;
  const svgHeight = 280;
  const padLeft = 60;
  const padRight = 45;
  const padTop = 35;
  const padBottom = 45;
  const chartWidth = svgWidth - padLeft - padRight;
  const chartHeight = svgHeight - padTop - padBottom;

  const chartData = useMemo(() => {
    const pts = activeForecast.points;
    if (!pts || pts.length === 0) return null;

    // Determine value field based on selectedMetric and viewMode
    const getVal = (pt: any): number => {
      if (viewMode === 'cumulative') {
        if (selectedMetric === 'orders') return pt.cumOrders;
        if (selectedMetric === 'sales') return pt.cumSales;
        return pt.cumProfit;
      } else {
        if (selectedMetric === 'orders') return pt.dailyOrders;
        if (selectedMetric === 'sales') return pt.dailySales;
        return pt.dailyProfit;
      }
    };

    const values = pts.map(getVal);
    const maxVal = Math.max(...values, 10);
    const yMax = Math.ceil(maxVal * 1.18); // Headroom for tooltips and badges

    const numPoints = pts.length;
    const getX = (index: number) => {
      if (numPoints <= 1) return padLeft + chartWidth / 2;
      return padLeft + (index / (numPoints - 1)) * chartWidth;
    };

    const getY = (val: number) => {
      return padTop + chartHeight - (val / yMax) * chartHeight;
    };

    // Split points into actual vs projected
    let lastActualIdx = -1;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].isActual) lastActualIdx = i;
    }

    // Actual path (solid)
    let actualLinePath = '';
    let actualAreaPath = '';

    if (lastActualIdx >= 0) {
      for (let i = 0; i <= lastActualIdx; i++) {
        const x = getX(i);
        const y = getY(values[i]);
        if (i === 0) {
          actualLinePath += `M ${x} ${y}`;
          actualAreaPath += `M ${x} ${padTop + chartHeight} L ${x} ${y}`;
        } else {
          // Smooth curve using cubic Bezier or simple segments
          const prevX = getX(i - 1);
          const prevY = getY(values[i - 1]);
          const cp1x = prevX + (x - prevX) * 0.45;
          const cp2x = prevX + (x - prevX) * 0.55;
          actualLinePath += ` C ${cp1x} ${prevY}, ${cp2x} ${y}, ${x} ${y}`;
          actualAreaPath += ` C ${cp1x} ${prevY}, ${cp2x} ${y}, ${x} ${y}`;
        }
      }
      if (actualAreaPath) {
        const endX = getX(lastActualIdx);
        actualAreaPath += ` L ${endX} ${padTop + chartHeight} Z`;
      }
    }

    // Projected path (dashed) - starts from last actual point
    let projectedLinePath = '';
    let projectedAreaPath = '';

    if (lastActualIdx >= 0 && lastActualIdx < pts.length - 1) {
      const startX = getX(lastActualIdx);
      const startY = getY(values[lastActualIdx]);
      projectedLinePath = `M ${startX} ${startY}`;
      projectedAreaPath = `M ${startX} ${padTop + chartHeight} L ${startX} ${startY}`;

      for (let i = lastActualIdx + 1; i < pts.length; i++) {
        const x = getX(i);
        const y = getY(values[i]);
        const prevX = getX(i - 1);
        const prevY = getY(values[i - 1]);
        const cp1x = prevX + (x - prevX) * 0.45;
        const cp2x = prevX + (x - prevX) * 0.55;
        projectedLinePath += ` C ${cp1x} ${prevY}, ${cp2x} ${y}, ${x} ${y}`;
        projectedAreaPath += ` C ${cp1x} ${prevY}, ${cp2x} ${y}, ${x} ${y}`;
      }

      const finalX = getX(pts.length - 1);
      projectedAreaPath += ` L ${finalX} ${padTop + chartHeight} Z`;
    }

    // Y-axis tick intervals
    const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

    return {
      pts,
      values,
      yMax,
      yTicks,
      getX,
      getY,
      lastActualIdx,
      actualLinePath,
      actualAreaPath,
      projectedLinePath,
      projectedAreaPath
    };
  }, [activeForecast, selectedMetric, viewMode, chartWidth, chartHeight, padLeft, padTop]);

  // Selected hover point details
  const activeHoverPoint = useMemo(() => {
    if (hoverIndex === null || !chartData) return null;
    const pt = chartData.pts[hoverIndex];
    if (!pt) return null;
    const val = chartData.values[hoverIndex];
    const x = chartData.getX(hoverIndex);
    const y = chartData.getY(val);
    return { pt, val, x, y, index: hoverIndex };
  }, [hoverIndex, chartData]);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* =========================================================================
          HEADER BAR: TITLE, TIME FRAME TABS, PLATFORM DROPDOWN, REFRESH
          ========================================================================= */}
      <div className="bg-zinc-950 p-4 md:p-5 rounded-2xl border border-zinc-900 shadow-xl flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Left: Title & Subtitle */}
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-yellow-400/10 border border-yellow-400/30 rounded-xl text-yellow-400 shadow-lg shadow-yellow-400/10">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                Forecast & Projections
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-yellow-400/20 text-yellow-400 border border-yellow-400/30 flex items-center gap-1">
                <Zap className="w-3 h-3" />
                AI Predictive
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Live run-rate trajectory, day-of-week seasonality, and end-of-period targets
            </p>
          </div>
        </div>

        {/* Right: Controls & Selectors */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Timeframe Dropdown / Switcher */}
          <div className="flex items-center bg-zinc-900/90 p-1 rounded-xl border border-zinc-800 text-xs font-semibold">
            {(['daily', 'weekly', 'monthly', 'yearly'] as TimeframeType[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-1.5 rounded-lg transition-all capitalize cursor-pointer ${
                  timeframe === tf
                    ? 'bg-yellow-400 text-black font-black shadow'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Month & Year Picker for Monthly View */}
          {timeframe === 'monthly' && (
            <div className="flex items-center gap-1.5 bg-zinc-900/90 px-2 py-1 rounded-xl border border-zinc-800">
              <select
                aria-label="Select forecast month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent text-white text-xs font-medium focus:outline-none cursor-pointer py-1"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx} className="bg-zinc-900 text-white">
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select forecast year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent text-yellow-400 text-xs font-bold focus:outline-none cursor-pointer py-1"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr} className="bg-zinc-900 text-white">
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Platform Dropdown */}
          <div className="flex items-center gap-1.5 bg-zinc-900/90 px-3 py-1.5 rounded-xl border border-zinc-800">
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <select
              aria-label="Select platform filter"
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-zinc-900 text-white">
                All Platforms
              </option>
              {availablePlatforms.map((plat) => (
                <option key={plat} value={plat} className="bg-zinc-900 text-white">
                  {plat}
                </option>
              ))}
            </select>
          </div>

          {/* Refresh Button */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="p-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-yellow-400 hover:bg-zinc-800/80 border border-zinc-800 transition cursor-pointer disabled:opacity-50"
              title="Refresh Orders & Data"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-yellow-400' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* =========================================================================
          KEY REQUIREMENT HIGHLIGHT: TODAY VS YESTERDAY LIVE PACE PROGRESSION
          "today 14 orders and a line yesterday 10 orders and a line like that"
          ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Today vs Yesterday Order Volume & Trend Line */}
        <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-900 shadow-xl relative overflow-hidden group hover:border-yellow-400/40 transition-all">
          <div className="absolute top-0 right-0 w-28 h-28 bg-yellow-400/5 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform" />
          
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-yellow-400" />
              Recent Pace Comparison
            </span>
            <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 ${
              recentDaysComparison.orderDeltaVsYesterday >= 0
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}>
              {recentDaysComparison.orderDeltaVsYesterday >= 0 ? (
                <>
                  <ArrowUpRight className="w-3 h-3" />
                  +{recentDaysComparison.orderDeltaPct.toFixed(0)}%
                </>
              ) : (
                <>
                  <ArrowDownRight className="w-3 h-3" />
                  {recentDaysComparison.orderDeltaPct.toFixed(0)}%
                </>
              )}
            </span>
          </div>

          {/* Today & Yesterday Bars / Lines */}
          <div className="space-y-3 mt-2">
            {/* Today's Line */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-bold text-yellow-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                  Today
                </span>
                <span className="font-extrabold text-white text-sm">
                  {recentDaysComparison.todayOrdersCount} orders
                </span>
              </div>
              <div className="w-full h-2.5 bg-zinc-900 rounded-full overflow-hidden p-0.5 border border-zinc-800">
                <div
                  className="h-full bg-gradient-to-r from-yellow-500 to-yellow-300 rounded-full transition-all duration-700 shadow-sm shadow-yellow-400/50"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        10,
                        (recentDaysComparison.todayOrdersCount /
                          Math.max(recentDaysComparison.todayOrdersCount, recentDaysComparison.yesterdayOrdersCount, 1)) *
                          100
                      )
                    )}%`
                  }}
                />
              </div>
            </div>

            {/* Yesterday's Line */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-zinc-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-zinc-500" />
                  Yesterday
                </span>
                <span className="font-bold text-zinc-300 text-sm">
                  {recentDaysComparison.yesterdayOrdersCount} orders
                </span>
              </div>
              <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                <div
                  className="h-full bg-zinc-600 rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        8,
                        (recentDaysComparison.yesterdayOrdersCount /
                          Math.max(recentDaysComparison.todayOrdersCount, recentDaysComparison.yesterdayOrdersCount, 1)) *
                          100
                      )
                    )}%`
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-zinc-900/80 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Day Before: <strong className="text-zinc-200">{recentDaysComparison.dayBeforeOrdersCount} orders</strong></span>
            <span className="text-zinc-500">Live tracker</span>
          </div>
        </div>

        {/* Card 2: Today vs Yesterday Sales Revenue */}
        <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-900 shadow-xl relative overflow-hidden group hover:border-yellow-400/40 transition-all">
          <div className="absolute top-0 right-0 w-28 h-28 bg-yellow-400/5 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform" />

          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <IndianRupee className="w-3.5 h-3.5 text-yellow-400" />
              Sales Velocity
            </span>
            <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 ${
              recentDaysComparison.salesDeltaVsYesterday >= 0
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}>
              {recentDaysComparison.salesDeltaVsYesterday >= 0 ? (
                <>
                  <ArrowUpRight className="w-3 h-3" />
                  +{recentDaysComparison.salesDeltaPct.toFixed(0)}%
                </>
              ) : (
                <>
                  <ArrowDownRight className="w-3 h-3" />
                  {recentDaysComparison.salesDeltaPct.toFixed(0)}%
                </>
              )}
            </span>
          </div>

          {/* Today vs Yesterday Sales Lines */}
          <div className="space-y-3 mt-2">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-bold text-yellow-400">Today Sales</span>
                <span className="font-extrabold text-white text-sm">
                  {formatINR(recentDaysComparison.todaySales)}
                </span>
              </div>
              <div className="w-full h-2.5 bg-zinc-900 rounded-full overflow-hidden p-0.5 border border-zinc-800">
                <div
                  className="h-full bg-gradient-to-r from-yellow-500 to-amber-300 rounded-full transition-all duration-700 shadow-sm shadow-yellow-400/50"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        10,
                        (recentDaysComparison.todaySales /
                          Math.max(recentDaysComparison.todaySales, recentDaysComparison.yesterdaySales, 1)) *
                          100
                      )
                    )}%`
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-zinc-400">Yesterday Sales</span>
                <span className="font-bold text-zinc-300 text-sm">
                  {formatINR(recentDaysComparison.yesterdaySales)}
                </span>
              </div>
              <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                <div
                  className="h-full bg-zinc-600 rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        8,
                        (recentDaysComparison.yesterdaySales /
                          Math.max(recentDaysComparison.todaySales, recentDaysComparison.yesterdaySales, 1)) *
                          100
                      )
                    )}%`
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-zinc-900/80 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Today Profit: <strong className="text-emerald-400">{formatINR(recentDaysComparison.todayProfit)}</strong></span>
            <span>Yesterday: <strong className="text-zinc-300">{formatINR(recentDaysComparison.yesterdayProfit)}</strong></span>
          </div>
        </div>

        {/* Card 3: 7-Day Sparkline Progression Trend */}
        <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-900 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-yellow-400" />
              Past 7 Days Progression
            </span>
            <span className="text-[11px] font-semibold text-zinc-400">
              Daily order trend
            </span>
          </div>

          {/* 7 mini vertical bars representing day-to-day progression */}
          <div className="flex items-end justify-between gap-2 h-20 pt-2 px-1">
            {recentDaysComparison.last7Days.map((dItem, idx) => {
              const max7 = Math.max(...recentDaysComparison.last7Days.map((i) => i.orders), 1);
              const heightPct = Math.max(15, (dItem.orders / max7) * 100);

              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 group/bar relative">
                  {/* Tooltip on hover */}
                  <div className="absolute -top-8 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded text-[10px] text-white opacity-0 group-hover/bar:opacity-100 transition pointer-events-none whitespace-nowrap shadow-md z-10">
                    {dItem.orders} orders ({formatINR(dItem.sales)})
                  </div>

                  <div className="w-full bg-zinc-900 rounded-t-md h-full flex items-end overflow-hidden p-0.5">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-500 ${
                        dItem.isToday
                          ? 'bg-yellow-400 shadow-sm shadow-yellow-400/50'
                          : dItem.isYesterday
                          ? 'bg-zinc-400'
                          : 'bg-zinc-700 group-hover/bar:bg-zinc-500'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className={`text-[10px] font-bold ${dItem.isToday ? 'text-yellow-400' : 'text-zinc-500'}`}>
                    {dItem.dayName}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-zinc-900/80 flex items-center justify-between text-[11px] text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-yellow-400" /> Today
              <span className="w-2 h-2 rounded-full bg-zinc-400 ml-2" /> Yesterday
            </span>
            <span className="text-zinc-400 font-mono">
              7D Avg: {Math.round(recentDaysComparison.last7Days.reduce((a, b) => a + b.orders, 0) / 7)}/day
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          KEY REQUIREMENT: AI FUTURE FORECAST / GUESS ENGINE
          "if it has to guess if this is orders then in this month ending how much will i orders total,
           like sales, profit, order count like that it has to tell it has to think about the future"
          ========================================================================= */}
      <div className="bg-gradient-to-br from-zinc-950 via-zinc-900 to-black p-5 md:p-6 rounded-3xl border border-yellow-400/30 shadow-2xl relative overflow-hidden">
        {/* Decorative corner glows */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-yellow-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-zinc-800 gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-yellow-400 rounded-lg text-black font-black">
                <Target className="w-4 h-4" />
              </span>
              <h3 className="text-lg md:text-xl font-extrabold text-white">
                {activeForecast.title}
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              AI run-rate extrapolation factoring in elapsed days, weekend footfall spikes, and recent velocity
            </p>
          </div>

          {/* Status Badge */}
          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs font-semibold text-zinc-300 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-yellow-400" />
              <span>{activeForecast.remainingText}</span>
            </div>
          </div>
        </div>

        {/* The 3 Core Projections: Total Orders, Total Sales, Total Profit */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          {/* 1. PROJECTED TOTAL ORDERS */}
          <div
            onClick={() => setSelectedMetric('orders')}
            className={`p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
              selectedMetric === 'orders'
                ? 'bg-yellow-400/10 border-yellow-400/60 shadow-lg shadow-yellow-400/10 ring-1 ring-yellow-400/30'
                : 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-yellow-400" />
                Projected Orders
              </span>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-yellow-400 text-black">
                Month-End Guess
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl md:text-4xl font-black text-white tracking-tight">
                {monthlyForecast.projectedTotalOrders.toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-bold text-yellow-400">orders total</span>
            </div>

            {/* MTD Actual vs Projected Remaining */}
            <div className="mt-3 text-xs space-y-1 pt-2 border-t border-zinc-800/80">
              <div className="flex justify-between text-zinc-400">
                <span>Logged so far (MTD):</span>
                <strong className="text-white font-mono">{monthlyForecast.mtdOrders} orders</strong>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Projected remaining:</span>
                <strong className="text-yellow-400 font-mono">
                  +{Math.max(0, monthlyForecast.projectedTotalOrders - monthlyForecast.mtdOrders)} orders
                </strong>
              </div>
              <div className="flex justify-between text-zinc-400 pt-1">
                <span>Expected corridor:</span>
                <span className="text-zinc-300 font-mono text-[11px]">
                  {monthlyForecast.conservativeOrders} ~ {monthlyForecast.optimisticOrders}
                </span>
              </div>
            </div>
          </div>

          {/* 2. PROJECTED TOTAL SALES */}
          <div
            onClick={() => setSelectedMetric('sales')}
            className={`p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
              selectedMetric === 'sales'
                ? 'bg-yellow-400/10 border-yellow-400/60 shadow-lg shadow-yellow-400/10 ring-1 ring-yellow-400/30'
                : 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-yellow-400" />
                Projected Sales
              </span>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-yellow-400 text-black">
                Revenue Total
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl md:text-4xl font-black text-white tracking-tight">
                {formatINR(monthlyForecast.projectedTotalSales)}
              </span>
            </div>

            {/* MTD Actual vs Projected Remaining */}
            <div className="mt-3 text-xs space-y-1 pt-2 border-t border-zinc-800/80">
              <div className="flex justify-between text-zinc-400">
                <span>Revenue so far (MTD):</span>
                <strong className="text-white font-mono">{formatINR(monthlyForecast.mtdSales)}</strong>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Projected remaining:</span>
                <strong className="text-yellow-400 font-mono">
                  +{formatINR(Math.max(0, monthlyForecast.projectedTotalSales - monthlyForecast.mtdSales))}
                </strong>
              </div>
              <div className="flex justify-between text-zinc-400 pt-1">
                <span>Expected corridor:</span>
                <span className="text-zinc-300 font-mono text-[11px]">
                  {formatShortINR(monthlyForecast.conservativeSales)} ~ {formatShortINR(monthlyForecast.optimisticSales)}
                </span>
              </div>
            </div>
          </div>

          {/* 3. PROJECTED TOTAL PROFIT */}
          <div
            onClick={() => setSelectedMetric('profit')}
            className={`p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
              selectedMetric === 'profit'
                ? 'bg-yellow-400/10 border-yellow-400/60 shadow-lg shadow-yellow-400/10 ring-1 ring-yellow-400/30'
                : 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                Projected Net Profit
              </span>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-400 text-black">
                Margin ~{monthlyForecast.projectedMargin.toFixed(1)}%
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl md:text-4xl font-black text-emerald-400 tracking-tight">
                {formatINR(monthlyForecast.projectedTotalProfit)}
              </span>
            </div>

            {/* MTD Actual vs Projected Remaining */}
            <div className="mt-3 text-xs space-y-1 pt-2 border-t border-zinc-800/80">
              <div className="flex justify-between text-zinc-400">
                <span>Profit so far (MTD):</span>
                <strong className="text-white font-mono">{formatINR(monthlyForecast.mtdProfit)}</strong>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Projected remaining:</span>
                <strong className="text-emerald-400 font-mono">
                  +{formatINR(Math.max(0, monthlyForecast.projectedTotalProfit - monthlyForecast.mtdProfit))}
                </strong>
              </div>
              <div className="flex justify-between text-zinc-400 pt-1">
                <span>Expected corridor:</span>
                <span className="text-zinc-300 font-mono text-[11px]">
                  {formatShortINR(monthlyForecast.conservativeProfit)} ~ {formatShortINR(monthlyForecast.optimisticProfit)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Momentum & Required Run-rate Banner */}
        <div className="mt-5 p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-400/10 rounded-lg text-yellow-400 font-bold">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-white">Daily Run-rate Needed:</span>{' '}
              <span className="text-zinc-300">
                Maintain <strong className="text-yellow-400">~{monthlyForecast.dailyOrdersNeeded} orders/day</strong> ({formatINR(monthlyForecast.dailySalesNeeded)} sales) over the next {monthlyForecast.daysRemaining} days to hit target.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-zinc-400">
              Velocity Momentum:{' '}
              <strong className={monthlyForecast.momentum >= 1.0 ? 'text-emerald-400' : 'text-amber-400'}>
                {monthlyForecast.momentum >= 1.0 ? '+' : ''}{((monthlyForecast.momentum - 1.0) * 100).toFixed(0)}%
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          INTERACTIVE TRAJECTORY GRAPH: SOLID (HISTORICAL) + DASHED (PROJECTED)
          ========================================================================= */}
      <div className="bg-zinc-950 p-5 md:p-6 rounded-3xl border border-zinc-900 shadow-xl">
        {/* Controls Above Graph: Metric Selector Tabs + View Mode Toggle */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-zinc-900 gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-yellow-400" />
              Trajectory Visualization
            </span>
            <span className="text-xs text-zinc-500 hidden sm:inline">
              (Solid: Actual Past | Dashed: AI Future Projection)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Metric Toggle Tabs */}
            <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSelectedMetric('orders')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedMetric === 'orders'
                    ? 'bg-yellow-400 text-black font-black shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Orders
              </button>
              <button
                type="button"
                onClick={() => setSelectedMetric('sales')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedMetric === 'sales'
                    ? 'bg-yellow-400 text-black font-black shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Sales (₹)
              </button>
              <button
                type="button"
                onClick={() => setSelectedMetric('profit')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedMetric === 'profit'
                    ? 'bg-yellow-400 text-black font-black shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Profit (₹)
              </button>
            </div>

            {/* View Mode: Daily Pace vs Cumulative Total */}
            <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('daily_pace')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'daily_pace'
                    ? 'bg-white text-black font-bold shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Day-by-Day
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cumulative')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'cumulative'
                    ? 'bg-white text-black font-bold shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Cumulative Total
              </button>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between text-xs py-3 px-1 border-b border-zinc-900/60 text-zinc-400">
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-1 rounded-full bg-yellow-400 shadow-sm shadow-yellow-400/50" />
              <span className="text-zinc-200 font-semibold">Actual Recorded</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-b-2 border-dashed border-sky-400" />
              <span className="text-sky-300 font-semibold">AI Projected Future</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 ring-2 ring-yellow-400/40" />
              <span className="text-yellow-400 font-bold">Today</span>
            </div>
          </div>

          <div className="text-zinc-500 text-[11px] font-mono">
            Metric: {selectedMetric.toUpperCase()} ({viewMode === 'cumulative' ? 'Accumulated' : 'Per Day'})
          </div>
        </div>

        {/* SVG Viewport */}
        <div className="relative w-full overflow-x-auto pt-2">
          {chartData ? (
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-72 md:h-80 overflow-visible select-none"
              onMouseLeave={() => setHoverIndex(null)}
            >
              <defs>
                {/* Gradient for Actual Area */}
                <linearGradient id="actualAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#facc15" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="#facc15" stopOpacity="0.0" />
                </linearGradient>

                {/* Gradient for Projected Area */}
                <linearGradient id="projectedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid lines */}
              {chartData.yTicks.map((val, idx) => {
                const y = chartData.getY(val);
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={padLeft + chartWidth}
                      y2={y}
                      stroke="#27272a"
                      strokeDasharray="2 3"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      fill="#71717a"
                      fontSize="10"
                      fontFamily="monospace"
                      textAnchor="end"
                    >
                      {formatMetricShort(val, selectedMetric)}
                    </text>
                  </g>
                );
              })}

              {/* Area Fills */}
              {chartData.actualAreaPath && (
                <path d={chartData.actualAreaPath} fill="url(#actualAreaGrad)" />
              )}
              {chartData.projectedAreaPath && (
                <path d={chartData.projectedAreaPath} fill="url(#projectedAreaGrad)" />
              )}

              {/* Stroke Line: Actual Historical Data (Solid Bright Yellow) */}
              {chartData.actualLinePath && (
                <path
                  d={chartData.actualLinePath}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 2px 8px rgba(250,204,21,0.45))' }}
                />
              )}

              {/* Stroke Line: Projected Future Data (Dashed Cyan/Sky) */}
              {chartData.projectedLinePath && (
                <path
                  d={chartData.projectedLinePath}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="3"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 2px 8px rgba(56,189,248,0.4))' }}
                />
              )}

              {/* Data Nodes & Interaction Points */}
              {chartData.pts.map((pt: any, i: number) => {
                const val = chartData.values[i];
                const x = chartData.getX(i);
                const y = chartData.getY(val);
                const isHovered = hoverIndex === i;
                const isToday = pt.isToday;
                const isYesterday = pt.isYesterday;
                const isActual = pt.isActual;

                // X-axis label interval
                const showXLabel =
                  chartData.pts.length <= 15 ||
                  i === 0 ||
                  i === chartData.pts.length - 1 ||
                  i % Math.ceil(chartData.pts.length / 10) === 0;

                return (
                  <g key={i}>
                    {/* Hover vertical crosshair */}
                    {isHovered && (
                      <line
                        x1={x}
                        y1={padTop}
                        x2={x}
                        y2={padTop + chartHeight}
                        stroke="#71717a"
                        strokeDasharray="3 3"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Data Point Circles */}
                    {isActual ? (
                      <circle
                        cx={x}
                        cy={y}
                        r={isToday ? 6 : isHovered ? 5.5 : 3.5}
                        fill="#facc15"
                        stroke="#09090b"
                        strokeWidth="2"
                        className="transition-all"
                      />
                    ) : (
                      <circle
                        cx={x}
                        cy={y}
                        r={isHovered ? 5.5 : 3.5}
                        fill="#09090b"
                        stroke="#38bdf8"
                        strokeWidth="2"
                        className="transition-all"
                      />
                    )}

                    {/* Special Halo on Today */}
                    {isToday && (
                      <circle
                        cx={x}
                        cy={y}
                        r="10"
                        fill="none"
                        stroke="#facc15"
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                        className="animate-spin"
                        style={{ transformOrigin: `${x}px ${y}px` }}
                      />
                    )}

                    {/* Static Labels for Key Points (Yesterday & Today) */}
                    {isYesterday && !isHovered && (
                      <g>
                        <rect
                          x={x - 28}
                          y={y - 24}
                          width="56"
                          height="18"
                          rx="4"
                          fill="#27272a"
                          stroke="#3f3f46"
                          strokeWidth="1"
                        />
                        <text
                          x={x}
                          y={y - 12}
                          fill="#e4e4e7"
                          fontSize="9"
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          Y'day: {formatMetricShort(val, selectedMetric)}
                        </text>
                      </g>
                    )}

                    {isToday && !isHovered && (
                      <g>
                        <rect
                          x={x - 28}
                          y={y - 26}
                          width="56"
                          height="20"
                          rx="4"
                          fill="#facc15"
                          stroke="#eab308"
                          strokeWidth="1"
                        />
                        <text
                          x={x}
                          y={y - 13}
                          fill="#000000"
                          fontSize="9"
                          fontWeight="900"
                          textAnchor="middle"
                        >
                          Today: {formatMetricShort(val, selectedMetric)}
                        </text>
                      </g>
                    )}

                    {/* X-axis Tick Labels */}
                    {showXLabel && (
                      <text
                        x={x}
                        y={padTop + chartHeight + 18}
                        fill={isToday ? '#facc15' : '#71717a'}
                        fontSize="10"
                        fontWeight={isToday ? 'bold' : 'normal'}
                        textAnchor="middle"
                        fontFamily="monospace"
                      >
                        {pt.label}
                      </text>
                    )}

                    {/* Transparent Clickable/Hoverable Hitbox */}
                    <rect
                      x={x - (chartWidth / chartData.pts.length) / 2}
                      y={padTop}
                      width={chartWidth / chartData.pts.length}
                      height={chartHeight + padBottom}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoverIndex(i)}
                    />
                  </g>
                );
              })}

              {/* Tooltip on Active Hover Point */}
              {activeHoverPoint && (
                <g>
                  {/* Tooltip Container Box */}
                  <rect
                    x={Math.min(svgWidth - 165, Math.max(10, activeHoverPoint.x - 75))}
                    y={Math.max(10, activeHoverPoint.y - 65)}
                    width="150"
                    height="54"
                    rx="8"
                    fill="#18181b"
                    stroke={activeHoverPoint.pt.isActual ? '#facc15' : '#38bdf8'}
                    strokeWidth="1.5"
                    style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.6))' }}
                  />

                  {/* Header: Date + Status */}
                  <text
                    x={Math.min(svgWidth - 165, Math.max(10, activeHoverPoint.x - 75)) + 10}
                    y={Math.max(10, activeHoverPoint.y - 65) + 16}
                    fill="#a1a1aa"
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {activeHoverPoint.pt.label} ({activeHoverPoint.pt.dayOfWeek})
                  </text>

                  <text
                    x={Math.min(svgWidth - 165, Math.max(10, activeHoverPoint.x - 75)) + 140}
                    y={Math.max(10, activeHoverPoint.y - 65) + 16}
                    fill={activeHoverPoint.pt.isActual ? '#facc15' : '#38bdf8'}
                    fontSize="9"
                    fontWeight="bold"
                    textAnchor="end"
                  >
                    {activeHoverPoint.pt.isActual ? 'Recorded' : 'AI Forecast'}
                  </text>

                  {/* Value Line */}
                  <text
                    x={Math.min(svgWidth - 165, Math.max(10, activeHoverPoint.x - 75)) + 10}
                    y={Math.max(10, activeHoverPoint.y - 65) + 34}
                    fill="#ffffff"
                    fontSize="12"
                    fontWeight="900"
                  >
                    {viewMode === 'cumulative' ? 'Total: ' : 'Day: '}
                    {formatMetricVal(activeHoverPoint.val, selectedMetric)}
                  </text>

                  {/* Secondary Line */}
                  <text
                    x={Math.min(svgWidth - 165, Math.max(10, activeHoverPoint.x - 75)) + 10}
                    y={Math.max(10, activeHoverPoint.y - 65) + 47}
                    fill="#71717a"
                    fontSize="9"
                  >
                    {selectedMetric === 'orders'
                      ? `Sales: ${formatShortINR(activeHoverPoint.pt.dailySales)}`
                      : `Orders: ${activeHoverPoint.pt.dailyOrders}`}
                  </text>
                </g>
              )}
            </svg>
          ) : (
            <div className="py-16 text-center text-zinc-500 text-xs">
              No order data available to plot trajectory.
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          SMART AI INSIGHTS & STRATEGIC RECOMMENDATIONS
          ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Insight 1: Weekend Surge */}
        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-900 shadow-xl flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400 shrink-0">
            <Flame className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white">Weekend Footfall</h4>
            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
              Fridays through Sundays historically deliver <strong className="text-yellow-400">+35% higher order volume</strong> than mid-week. Ensure kitchen preparation is staffed accordingly.
            </p>
          </div>
        </div>

        {/* Insight 2: Target Pace */}
        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-900 shadow-xl flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-sky-400/10 text-sky-400 shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white">Month-End Goal</h4>
            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
              At your current velocity, you are tracking towards{' '}
              <strong className="text-white font-mono">{monthlyForecast.projectedTotalOrders} total orders</strong>. Reaching ~{monthlyForecast.optimisticOrders} is achievable with peak weekend promotions.
            </p>
          </div>
        </div>

        {/* Insight 3: Profit Health */}
        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-900 shadow-xl flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-400/10 text-emerald-400 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white">Profit Margin Trend</h4>
            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
              Net margin is holding steady at <strong className="text-emerald-400">~{monthlyForecast.projectedMargin.toFixed(1)}%</strong>. Projected month-end net profit is <strong className="text-white">{formatINR(monthlyForecast.projectedTotalProfit)}</strong>.
            </p>
          </div>
        </div>

        {/* Insight 4: Platform Focus */}
        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-900 shadow-xl flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-purple-400/10 text-purple-400 shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white">Channel Optimization</h4>
            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
              Selected platform filter: <strong className="text-yellow-400">{selectedPlatform === 'ALL' ? 'All Platforms' : selectedPlatform}</strong>. Use the dropdown above to forecast platform-specific targets.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForecastProjectionsTab;
