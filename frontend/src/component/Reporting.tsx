import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  PieChart,
  TrendingUp,
  ShoppingBag,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Sparkles,
  RefreshCw,
  Clock,
  Scale,
  Package,
  Boxes
} from 'lucide-react';
import {
  fetchOrdersAll,
  fetchDeliveryApps,
  fetchAllIncomingInventory,
  fetchAllPackagingPurchases
} from '../apiConfig';

export interface ReportingExpenseItem {
  id: string;
  sourceType: 'inventory' | 'packaging';
  name: string;
  amount: number;
  timestamp: string;
  dateStr: string;
  year: number;
  month: number;
  category?: string;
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
  createdAt: string;
  updatedAt?: string;
  items?: OrderItemDto[];
}

interface ReportingProps {
  triggerToast?: (message: string) => void;
}

type TimeSlotKey = 'earlyMorning' | 'morning' | 'afternoon' | 'evening' | 'night' | 'lateNight';

interface TimeSlotDef {
  key: TimeSlotKey;
  label: string;
  hoursLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  emoji: string;
  startHour: number;
  endHour: number;
}

const TIME_SLOTS: TimeSlotDef[] = [
  {
    key: 'earlyMorning',
    label: 'Early Morning',
    hoursLabel: '5:00 AM – 7:00 AM',
    icon: Sunrise,
    emoji: '🌅',
    startHour: 5,
    endHour: 7
  },
  {
    key: 'morning',
    label: 'Morning',
    hoursLabel: '7:00 AM – 12:00 PM',
    icon: Sun,
    emoji: '☀️',
    startHour: 7,
    endHour: 12
  },
  {
    key: 'afternoon',
    label: 'Afternoon',
    hoursLabel: '12:00 PM – 4:00 PM',
    icon: Sun,
    emoji: '🌤️',
    startHour: 12,
    endHour: 16
  },
  {
    key: 'evening',
    label: 'Evening',
    hoursLabel: '4:00 PM – 7:00 PM',
    icon: Sunset,
    emoji: '🌆',
    startHour: 16,
    endHour: 19
  },
  {
    key: 'night',
    label: 'Night',
    hoursLabel: '7:00 PM – 11:00 PM',
    icon: Moon,
    emoji: '🌙',
    startHour: 19,
    endHour: 23
  },
  {
    key: 'lateNight',
    label: 'Late Night',
    hoursLabel: '11:00 PM – 5:00 AM',
    icon: Sparkles,
    emoji: '🌌',
    startHour: 23,
    endHour: 24
  }
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

type ReportingTab = 'timeslot' | 'sales_profit' | 'profit_expenses';

export const Reporting: React.FC<ReportingProps> = ({ triggerToast }) => {
  const [activeTab, setActiveTab] = useState<ReportingTab>('timeslot');
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<ReportingExpenseItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [deliveryAppNames, setDeliveryAppNames] = useState<string[]>([]);

  // ================= SECTION 1 STATES =================
  const [s1ChartType, setS1ChartType] = useState<'bar' | 'pie'>('pie');
  const [s1Metric, setS1Metric] = useState<'count' | 'sales' | 'profit'>('count');
  // Section 1 isolated date filter: 'today' | 'yesterday' | '7days' | 'month' | 'all' | 'custom'
  const [s1DateFilter, setS1DateFilter] = useState<string>('today');
  
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [s1FromDate, setS1FromDate] = useState<string>(todayStr);
  const [s1ToDate, setS1ToDate] = useState<string>(todayStr);
  const [s1SelectedPlatform, setS1SelectedPlatform] = useState<string>('ALL');
  const [s1HoveredSlot, setS1HoveredSlot] = useState<TimeSlotKey | null>(null);

  // ================= SECTION 2 STATES =================
  const [s2SelectedYear, setS2SelectedYear] = useState<string>('ALL');
  const [s2SelectedMonth, setS2SelectedMonth] = useState<string>('ALL');
  const [s2SelectedPlatform, setS2SelectedPlatform] = useState<string>('ALL');
  const [s2LineMetricView, setS2LineMetricView] = useState<'both' | 'sales' | 'profit'>('both');
  const [s2HoverIndex, setS2HoverIndex] = useState<number | null>(null);

  // ================= SECTION 3 STATES (PROFIT & EXPENSES) =================
  const [s3SelectedYear, setS3SelectedYear] = useState<string>('ALL');
  const [s3SelectedMonth, setS3SelectedMonth] = useState<string>('ALL');
  const [s3ExpenseType, setS3ExpenseType] = useState<'ALL' | 'inventory' | 'packaging'>('ALL');
  const [s3LineMetricView, setS3LineMetricView] = useState<'both' | 'profit' | 'expenses'>('both');
  const [s3HoverIndex, setS3HoverIndex] = useState<number | null>(null);

  // Load All Orders and Expenses on mount
  const loadData = async () => {
    try {
      setIsLoading(true);
      const [ordersData, appsData, incomingRes, packagingRes] = await Promise.all([
        fetchOrdersAll('ALL'),
        fetchDeliveryApps().catch(() => []),
        fetchAllIncomingInventory().catch(() => []),
        fetchAllPackagingPurchases().catch(() => [])
      ]);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      if (Array.isArray(appsData)) {
        setDeliveryAppNames(appsData.map((a: any) => a.name));
      }

      const expenseList: ReportingExpenseItem[] = [];

      (Array.isArray(incomingRes) ? incomingRes : []).forEach((item: any) => {
        const rawDate = item.timestamp || item.createdAt || '';
        const d = rawDate ? new Date(rawDate) : new Date();
        const dateStr = !isNaN(d.getTime())
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : (rawDate ? String(rawDate).split('T')[0] : '');

        const y = !isNaN(d.getTime()) ? d.getFullYear() : parseInt(dateStr.split('-')[0]) || new Date().getFullYear();
        const m = !isNaN(d.getTime()) ? d.getMonth() : (parseInt(dateStr.split('-')[1]) || 1) - 1;
        const price = typeof item.amount === 'number' ? item.amount : parseFloat(item.amount) || 0;

        expenseList.push({
          id: `inv_${item.id}`,
          sourceType: 'inventory',
          name: item.itemName || 'Inventory Item',
          amount: Math.round(price * 100) / 100,
          timestamp: rawDate,
          dateStr,
          year: y,
          month: m,
          category: item.categoryName || 'Raw Material'
        });
      });

      (Array.isArray(packagingRes) ? packagingRes : []).forEach((pkg: any) => {
        const rawDate = pkg.timestamp || pkg.createdAt || '';
        const d = rawDate ? new Date(rawDate) : new Date();
        const dateStr = !isNaN(d.getTime())
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : (rawDate ? String(rawDate).split('T')[0] : '');

        const y = !isNaN(d.getTime()) ? d.getFullYear() : parseInt(dateStr.split('-')[0]) || new Date().getFullYear();
        const m = !isNaN(d.getTime()) ? d.getMonth() : (parseInt(dateStr.split('-')[1]) || 1) - 1;
        const price = typeof pkg.totalPrice === 'number' ? pkg.totalPrice : parseFloat(pkg.totalPrice) || 0;

        expenseList.push({
          id: `pkg_${pkg.id}`,
          sourceType: 'packaging',
          name: pkg.packagingItemName || 'Packaging Item',
          amount: Math.round(price * 100) / 100,
          timestamp: rawDate,
          dateStr,
          year: y,
          month: m,
          category: 'Packaging'
        });
      });

      setExpenses(expenseList);
    } catch (err: any) {
      console.error('Failed to load reporting data:', err);
      if (triggerToast) {
        triggerToast('Failed to load reporting data');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Extract platforms present in DB orders (Shared across sections)
  const availablePlatforms = useMemo(() => {
    const pSet = new Set<string>();
    orders.forEach((o) => {
      if (o.orderMode && o.orderMode.trim()) {
        pSet.add(o.orderMode.trim());
      }
    });
    deliveryAppNames.forEach((name) => {
      if (name && name.trim()) pSet.add(name.trim());
    });
    return Array.from(pSet).sort();
  }, [orders, deliveryAppNames]);

  // =========================================================================
  // SECTION 1: FILTERING & TIME SLOT AGGREGATION
  // =========================================================================

  const s1FilteredOrders = useMemo(() => {
    if (!orders.length) return [];

    const now = new Date();
    return orders.filter((o) => {
      if (!o.createdAt) return false;
      const orderDate = new Date(o.createdAt);
      if (isNaN(orderDate.getTime())) return false;

      // 1. Filter Platform for Section 1
      if (s1SelectedPlatform !== 'ALL') {
        if (!o.orderMode || o.orderMode.trim().toLowerCase() !== s1SelectedPlatform.trim().toLowerCase()) {
          return false;
        }
      }

      // 2. Filter Date for Section 1
      const orderDateStr = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}-${String(orderDate.getDate()).padStart(2, '0')}`;

      if (s1DateFilter === 'today') {
        return orderDateStr === todayStr;
      }
      if (s1DateFilter === 'yesterday') {
        return orderDateStr === yesterdayStr;
      }
      if (s1DateFilter === '7days') {
        const diffMs = now.getTime() - orderDate.getTime();
        return diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
      }
      if (s1DateFilter === 'month') {
        return (
          orderDate.getFullYear() === now.getFullYear() &&
          orderDate.getMonth() === now.getMonth()
        );
      }
      if (s1DateFilter === 'custom') {
        const from = s1FromDate ? s1FromDate : '1970-01-01';
        const to = s1ToDate ? s1ToDate : '2099-12-31';
        return orderDateStr >= from && orderDateStr <= to;
      }

      return true;
    });
  }, [orders, s1DateFilter, s1FromDate, s1ToDate, s1SelectedPlatform, todayStr, yesterdayStr]);

  // Aggregate into the 5 primary time slots + 1 late-night slot
  const s1SlotData = useMemo(() => {
    const map: Record<TimeSlotKey, { count: number; sales: number; profit: number }> = {
      earlyMorning: { count: 0, sales: 0, profit: 0 },
      morning: { count: 0, sales: 0, profit: 0 },
      afternoon: { count: 0, sales: 0, profit: 0 },
      evening: { count: 0, sales: 0, profit: 0 },
      night: { count: 0, sales: 0, profit: 0 },
      lateNight: { count: 0, sales: 0, profit: 0 }
    };

    s1FilteredOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const hour = d.getHours();
      const sales = Number(o.totalAmount) || 0;
      const profit = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(sales * 0.35);

      if (hour >= 5 && hour < 7) {
        map.earlyMorning.count += 1;
        map.earlyMorning.sales += sales;
        map.earlyMorning.profit += profit;
      } else if (hour >= 7 && hour < 12) {
        map.morning.count += 1;
        map.morning.sales += sales;
        map.morning.profit += profit;
      } else if (hour >= 12 && hour < 16) {
        map.afternoon.count += 1;
        map.afternoon.sales += sales;
        map.afternoon.profit += profit;
      } else if (hour >= 16 && hour < 19) {
        map.evening.count += 1;
        map.evening.sales += sales;
        map.evening.profit += profit;
      } else if (hour >= 19 && hour < 23) {
        map.night.count += 1;
        map.night.sales += sales;
        map.night.profit += profit;
      } else {
        map.lateNight.count += 1;
        map.lateNight.sales += sales;
        map.lateNight.profit += profit;
      }
    });

    return map;
  }, [s1FilteredOrders]);

  // Totals for Section 1
  const s1Totals = useMemo(() => {
    let count = 0;
    let sales = 0;
    let profit = 0;
    Object.values(s1SlotData).forEach((v) => {
      count += v.count;
      sales += v.sales;
      profit += v.profit;
    });
    return {
      count,
      sales: Math.round(sales * 100) / 100,
      profit: Math.round(profit * 100) / 100
    };
  }, [s1SlotData]);

  // Find Peak Slot for current metric
  const s1PeakSlot = useMemo(() => {
    let maxVal = -1;
    let peakKey: TimeSlotKey = 'morning';
    TIME_SLOTS.forEach((slot) => {
      const val = s1SlotData[slot.key][s1Metric];
      if (val > maxVal) {
        maxVal = val;
        peakKey = slot.key;
      }
    });
    return maxVal > 0 ? peakKey : null;
  }, [s1SlotData, s1Metric]);

  // =========================================================================
  // SECTION 2: DYNAMIC DB FILTERS & TREND AGGREGATION
  // =========================================================================

  // Extract ONLY years present in the DB orders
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

  // Extract ONLY months present in the DB for the selected year (or all available months)
  const availableMonths = useMemo(() => {
    const monthSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (s2SelectedYear === 'ALL' || d.getFullYear() === Number(s2SelectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(monthSet).sort((a, b) => a - b);
  }, [orders, s2SelectedYear]);

  // Auto-select latest year on initial data load
  useEffect(() => {
    if (availableYears.length > 0 && s2SelectedYear === 'ALL') {
      setS2SelectedYear(String(availableYears[0]));
    }
  }, [availableYears]);

  // Line Graph Data Points Construction
  const s2LineChartData = useMemo(() => {
    const matching = orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;

      // Filter Platform
      if (s2SelectedPlatform !== 'ALL') {
        if (!o.orderMode || o.orderMode.trim().toLowerCase() !== s2SelectedPlatform.trim().toLowerCase()) {
          return false;
        }
      }

      // Filter Year
      if (s2SelectedYear !== 'ALL') {
        if (d.getFullYear() !== Number(s2SelectedYear)) return false;
      }

      // Filter Month
      if (s2SelectedMonth !== 'ALL') {
        if (d.getMonth() !== Number(s2SelectedMonth)) return false;
      }

      return true;
    });

    // Specific Year & Month -> Day-by-Day (1..daysInMonth)
    if (s2SelectedYear !== 'ALL' && s2SelectedMonth !== 'ALL') {
      const y = Number(s2SelectedYear);
      const m = Number(s2SelectedMonth);
      const daysInMonth = new Date(y, m + 1, 0).getDate();

      const dayMap: { label: string; dateStr: string; sales: number; profit: number; count: number }[] = [];
      for (let day = 1; day <= daysInMonth; day++) {
        dayMap.push({
          label: `${day} ${MONTH_SHORT[m]}`,
          dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          sales: 0,
          profit: 0,
          count: 0
        });
      }

      matching.forEach((o) => {
        const d = new Date(o.createdAt);
        const dayIdx = d.getDate() - 1;
        if (dayIdx >= 0 && dayIdx < daysInMonth) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          dayMap[dayIdx].sales += s;
          dayMap[dayIdx].profit += p;
          dayMap[dayIdx].count += 1;
        }
      });

      return {
        mode: 'daily' as const,
        title: `${MONTH_NAMES[m]} ${y}`,
        points: dayMap
      };
    }

    // Specific Year & All Months -> Month-by-Month (Jan..Dec)
    if (s2SelectedYear !== 'ALL' && s2SelectedMonth === 'ALL') {
      const y = Number(s2SelectedYear);
      const monthMap = MONTH_SHORT.map((mName) => ({
        label: mName,
        dateStr: `${mName} ${y}`,
        sales: 0,
        profit: 0,
        count: 0
      }));

      matching.forEach((o) => {
        const d = new Date(o.createdAt);
        const mIdx = d.getMonth();
        if (mIdx >= 0 && mIdx < 12) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          monthMap[mIdx].sales += s;
          monthMap[mIdx].profit += p;
          monthMap[mIdx].count += 1;
        }
      });

      return {
        mode: 'monthly' as const,
        title: `Year ${y} Monthly Breakdown`,
        points: monthMap
      };
    }

    // ALL Years selected
    const sortedYears = [...availableYears].sort((a, b) => a - b);
    const yearMap = sortedYears.map((yr) => ({
      label: String(yr),
      dateStr: `Year ${yr}`,
      sales: 0,
      profit: 0,
      count: 0
    }));

    matching.forEach((o) => {
      const d = new Date(o.createdAt);
      const yr = d.getFullYear();
      const idx = sortedYears.indexOf(yr);
      if (idx !== -1) {
        const s = Number(o.totalAmount) || 0;
        const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
        yearMap[idx].sales += s;
        yearMap[idx].profit += p;
        yearMap[idx].count += 1;
      }
    });

    return {
      mode: 'yearly' as const,
      title: 'Historical Multi-Year Overview',
      points: yearMap
    };
  }, [orders, s2SelectedYear, s2SelectedMonth, s2SelectedPlatform, availableYears]);

  // Summary KPIs for Section 2
  const s2Totals = useMemo(() => {
    let sales = 0;
    let profit = 0;
    let count = 0;
    s2LineChartData.points.forEach((p) => {
      sales += p.sales;
      profit += p.profit;
      count += p.count;
    });
    const margin = sales > 0 ? (profit / sales) * 100 : 0;
    const aov = count > 0 ? sales / count : 0;
    return {
      sales: Math.round(sales * 100) / 100,
      profit: Math.round(profit * 100) / 100,
      count,
      margin: Math.round(margin * 10) / 10,
      aov: Math.round(aov)
    };
  }, [s2LineChartData]);

  // S1: Strict 2-color tones for Pie / Donut
  const pieColors = [
    '#facc15', // Yellow-400
    '#ffffff', // Pure White
    '#ca8a04', // Deep Yellow
    '#e4e4e7', // Light Silver/Zinc
    '#fde047', // Bright Yellow-300
    '#71717a'  // Subtle Zinc
  ];

  const pieSlices = useMemo(() => {
    const totalVal = s1Totals[s1Metric];
    if (totalVal <= 0) return [];

    let currentAngle = -90;
    const R = 110;
    const r = 68;
    const cx = 150;
    const cy = 150;

    return TIME_SLOTS.map((slot, index) => {
      const val = s1SlotData[slot.key][s1Metric];
      const sliceAngle = (val / totalVal) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sliceAngle;
      currentAngle = endAngle;

      if (sliceAngle <= 0.01) return null;

      const isFull = sliceAngle >= 359.9;
      const actualEnd = isFull ? startAngle + 359.99 : endAngle;

      const startRad = (startAngle * Math.PI) / 180;
      const endRad = (actualEnd * Math.PI) / 180;

      const x1 = cx + R * Math.cos(startRad);
      const y1 = cy + R * Math.sin(startRad);
      const x2 = cx + R * Math.cos(endRad);
      const y2 = cy + R * Math.sin(endRad);

      const x3 = cx + r * Math.cos(endRad);
      const y3 = cy + r * Math.sin(endRad);
      const x4 = cx + r * Math.cos(startRad);
      const y4 = cy + r * Math.sin(startRad);

      const largeArc = sliceAngle > 180 ? 1 : 0;
      const pathData = `M ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${r} ${r} 0 ${largeArc} 0 ${x4} ${y4} Z`;

      const color = pieColors[index % pieColors.length];
      const percent = Math.round((val / totalVal) * 1000) / 10;

      return {
        slot,
        val,
        percent,
        pathData,
        color
      };
    }).filter(Boolean);
  }, [s1SlotData, s1Totals, s1Metric]);

  // S1: Bar scaling
  const s1MaxBarValue = useMemo(() => {
    let max = 0;
    TIME_SLOTS.forEach((slot) => {
      const val = s1SlotData[slot.key][s1Metric];
      if (val > max) max = val;
    });
    return max > 0 ? max : 10;
  }, [s1SlotData, s1Metric]);

  // S2: Line graph coordinate generation
  const s2Points = s2LineChartData.points;
  const s2MaxVal = useMemo(() => {
    let max = 0;
    s2Points.forEach((p) => {
      if (p.sales > max) max = p.sales;
      if (p.profit > max) max = p.profit;
    });
    return max > 0 ? max * 1.15 : 1000;
  }, [s2Points]);

  const svgW = 820;
  const svgH = 300;
  const padLeft = 70;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 45;
  const chartW = svgW - padLeft - padRight;
  const chartH = svgH - padTop - padBottom;

  const getCoordinates = (index: number, val: number) => {
    const totalCount = Math.max(s2Points.length - 1, 1);
    const x = padLeft + (index / totalCount) * chartW;
    const y = padTop + chartH - (val / s2MaxVal) * chartH;
    return { x, y };
  };

  const buildSmoothPath = (values: number[]) => {
    if (!values.length) return '';
    const pts = values.map((v, i) => getCoordinates(i, v));
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cp1x = p0.x + (p1.x - p0.x) / 2;
      const cp1y = p0.y;
      const cp2x = p0.x + (p1.x - p0.x) / 2;
      const cp2y = p1.y;
      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
    }
    return path;
  };

  const salesLinePath = useMemo(() => {
    return buildSmoothPath(s2Points.map((p) => p.sales));
  }, [s2Points, s2MaxVal]);

  const profitLinePath = useMemo(() => {
    return buildSmoothPath(s2Points.map((p) => p.profit));
  }, [s2Points, s2MaxVal]);

  const salesAreaPath = useMemo(() => {
    if (!salesLinePath || !s2Points.length) return '';
    const first = getCoordinates(0, s2Points[0].sales);
    const last = getCoordinates(s2Points.length - 1, s2Points[s2Points.length - 1].sales);
    const bottomY = padTop + chartH;
    return `${salesLinePath} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
  }, [salesLinePath, s2Points]);

  const profitAreaPath = useMemo(() => {
    if (!profitLinePath || !s2Points.length) return '';
    const first = getCoordinates(0, s2Points[0].profit);
    const last = getCoordinates(s2Points.length - 1, s2Points[s2Points.length - 1].profit);
    const bottomY = padTop + chartH;
    return `${profitLinePath} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
  }, [profitLinePath, s2Points]);

  const formatINR = (amount: number) => {
    return '₹' + amount.toLocaleString('en-IN');
  };

  const formatShortINR = (amount: number) => {
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}k`;
    return `₹${Math.round(amount)}`;
  };

  // Dynamic animation keys to re-trigger smooth chart transitions when filters update
  const s1AnimationKey = `${s1DateFilter}-${s1FromDate}-${s1ToDate}-${s1SelectedPlatform}-${s1Metric}-${s1ChartType}`;
  const s2AnimationKey = `${s2SelectedYear}-${s2SelectedMonth}-${s2SelectedPlatform}-${s2LineMetricView}`;

  // =========================================================================
  // SECTION 3: PROFIT & EXPENSES TRAJECTORY AGGREGATION & PATHING
  // =========================================================================

  interface S3ChartPoint {
    label: string;
    dateStr: string;
    profit: number;
    expenses: number;
    orderCount: number;
    expenseCount: number;
  }

  // Extract ONLY years present across DB orders and expenses
  const s3AvailableYears = useMemo(() => {
    const ySet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) ySet.add(d.getFullYear());
      }
    });
    expenses.forEach((e) => {
      if (e.year && !isNaN(e.year)) ySet.add(e.year);
    });
    const arr = Array.from(ySet).sort((a, b) => b - a);
    return arr.length > 0 ? arr : [new Date().getFullYear()];
  }, [orders, expenses]);

  // Extract ONLY months present across DB orders and expenses for the selected year
  const s3AvailableMonths = useMemo(() => {
    const mSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (s3SelectedYear === 'ALL' || d.getFullYear() === Number(s3SelectedYear)) {
            mSet.add(d.getMonth());
          }
        }
      }
    });
    expenses.forEach((e) => {
      if (s3SelectedYear === 'ALL' || String(e.year) === s3SelectedYear) {
        if (e.month !== undefined && !isNaN(e.month) && e.month >= 0 && e.month <= 11) {
          mSet.add(e.month);
        }
      }
    });
    return Array.from(mSet).sort((a, b) => a - b);
  }, [orders, expenses, s3SelectedYear]);

  // Auto-select latest year on initial data load
  useEffect(() => {
    if (s3AvailableYears.length > 0 && s3SelectedYear === 'ALL') {
      setS3SelectedYear(String(s3AvailableYears[0]));
    }
  }, [s3AvailableYears]);

  // Reset s3SelectedMonth if it doesn't exist in s3AvailableMonths
  useEffect(() => {
    if (s3SelectedMonth !== 'ALL') {
      const mNum = parseInt(s3SelectedMonth);
      if (!s3AvailableMonths.includes(mNum)) {
        setS3SelectedMonth('ALL');
      }
    }
  }, [s3SelectedYear, s3AvailableMonths, s3SelectedMonth]);

  // Chart points data for Section 3
  const s3LineChartData = useMemo(() => {
    const matchingOrders = orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;
      if (s3SelectedYear !== 'ALL' && d.getFullYear() !== Number(s3SelectedYear)) return false;
      if (s3SelectedMonth !== 'ALL' && d.getMonth() !== Number(s3SelectedMonth)) return false;
      return true;
    });

    const matchingExpenses = expenses.filter((e) => {
      if (s3SelectedYear !== 'ALL' && String(e.year) !== s3SelectedYear) return false;
      if (s3SelectedMonth !== 'ALL' && String(e.month) !== s3SelectedMonth) return false;
      if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
      return true;
    });

    // 1. Specific Year & Specific Month -> Day-by-Day (1..daysInMonth)
    if (s3SelectedYear !== 'ALL' && s3SelectedMonth !== 'ALL') {
      const y = Number(s3SelectedYear);
      const m = Number(s3SelectedMonth);
      const daysInMonth = new Date(y, m + 1, 0).getDate();

      const dayMap: S3ChartPoint[] = [];
      for (let day = 1; day <= daysInMonth; day++) {
        dayMap.push({
          label: `${day} ${MONTH_SHORT[m]}`,
          dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          profit: 0,
          expenses: 0,
          orderCount: 0,
          expenseCount: 0
        });
      }

      matchingOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const dayIdx = d.getDate() - 1;
        if (dayIdx >= 0 && dayIdx < daysInMonth) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          dayMap[dayIdx].profit += p;
          dayMap[dayIdx].orderCount += 1;
        }
      });

      matchingExpenses.forEach((e) => {
        let dayIdx = -1;
        if (e.dateStr) {
          const parts = e.dateStr.split('-');
          if (parts.length >= 3) {
            dayIdx = parseInt(parts[2], 10) - 1;
          }
        }
        if (dayIdx >= 0 && dayIdx < daysInMonth) {
          dayMap[dayIdx].expenses += e.amount;
          dayMap[dayIdx].expenseCount += 1;
        }
      });

      dayMap.forEach((pt) => {
        pt.profit = Math.round(pt.profit * 100) / 100;
        pt.expenses = Math.round(pt.expenses * 100) / 100;
      });

      return {
        mode: 'daily' as const,
        title: `${MONTH_NAMES[m]} ${y}`,
        points: dayMap
      };
    }

    // 2. Specific Year & ALL Months -> Month-by-Month (Jan..Dec)
    if (s3SelectedYear !== 'ALL' && s3SelectedMonth === 'ALL') {
      const y = Number(s3SelectedYear);
      const monthMap: S3ChartPoint[] = MONTH_SHORT.map((mName) => ({
        label: mName,
        dateStr: `${mName} ${y}`,
        profit: 0,
        expenses: 0,
        orderCount: 0,
        expenseCount: 0
      }));

      matchingOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const mIdx = d.getMonth();
        if (mIdx >= 0 && mIdx < 12) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          monthMap[mIdx].profit += p;
          monthMap[mIdx].orderCount += 1;
        }
      });

      matchingExpenses.forEach((e) => {
        const mIdx = e.month;
        if (mIdx >= 0 && mIdx < 12) {
          monthMap[mIdx].expenses += e.amount;
          monthMap[mIdx].expenseCount += 1;
        }
      });

      monthMap.forEach((pt) => {
        pt.profit = Math.round(pt.profit * 100) / 100;
        pt.expenses = Math.round(pt.expenses * 100) / 100;
      });

      return {
        mode: 'monthly' as const,
        title: `Year ${y} Monthly Comparison`,
        points: monthMap
      };
    }

    // 3. ALL Years selected -> Year-by-Year
    const sortedYears = [...s3AvailableYears].sort((a, b) => a - b);
    const yearMap: S3ChartPoint[] = sortedYears.map((yr) => ({
      label: String(yr),
      dateStr: `Year ${yr}`,
      profit: 0,
      expenses: 0,
      orderCount: 0,
      expenseCount: 0
    }));

    matchingOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const yr = d.getFullYear();
      const idx = sortedYears.indexOf(yr);
      if (idx !== -1) {
        const s = Number(o.totalAmount) || 0;
        const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
        yearMap[idx].profit += p;
        yearMap[idx].orderCount += 1;
      }
    });

    matchingExpenses.forEach((e) => {
      const idx = sortedYears.indexOf(e.year);
      if (idx !== -1) {
        yearMap[idx].expenses += e.amount;
        yearMap[idx].expenseCount += 1;
      }
    });

    yearMap.forEach((pt) => {
      pt.profit = Math.round(pt.profit * 100) / 100;
      pt.expenses = Math.round(pt.expenses * 100) / 100;
    });

    return {
      mode: 'yearly' as const,
      title: 'Historical Multi-Year Profit vs. Expenses',
      points: yearMap
    };
  }, [orders, expenses, s3SelectedYear, s3SelectedMonth, s3ExpenseType, s3AvailableYears]);

  // Section 3 Totals & KPIs
  const s3Totals = useMemo(() => {
    let profit = 0;
    let expensesTotal = 0;
    let orderCount = 0;
    let expenseCount = 0;

    s3LineChartData.points.forEach((p) => {
      profit += p.profit;
      expensesTotal += p.expenses;
      orderCount += p.orderCount;
      expenseCount += p.expenseCount;
    });

    const netBalance = Math.round((profit - expensesTotal) * 100) / 100;
    const coverageRatio = expensesTotal > 0 ? Math.round((profit / expensesTotal) * 100) : (profit > 0 ? 100 : 0);

    return {
      profit: Math.round(profit * 100) / 100,
      expenses: Math.round(expensesTotal * 100) / 100,
      netBalance,
      coverageRatio,
      orderCount,
      expenseCount,
      isSurplus: netBalance >= 0
    };
  }, [s3LineChartData]);

  // Section 3 Chart Geometry & SVG Paths
  const s3Points = s3LineChartData.points;
  const s3MaxVal = useMemo(() => {
    let max = 0;
    s3Points.forEach((p) => {
      if (p.profit > max) max = p.profit;
      if (p.expenses > max) max = p.expenses;
    });
    return max > 0 ? max * 1.15 : 1000;
  }, [s3Points]);

  const getS3Coordinates = (index: number, val: number) => {
    const totalCount = Math.max(s3Points.length - 1, 1);
    const x = padLeft + (index / totalCount) * chartW;
    const y = padTop + chartH - (val / s3MaxVal) * chartH;
    return { x, y };
  };

  const buildS3SmoothPath = (values: number[]) => {
    if (!values.length) return '';
    const pts = values.map((v, i) => getS3Coordinates(i, v));
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cp1x = p0.x + (p1.x - p0.x) / 2;
      const cp1y = p0.y;
      const cp2x = p0.x + (p1.x - p0.x) / 2;
      const cp2y = p1.y;
      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
    }
    return path;
  };

  const s3ProfitLinePath = useMemo(() => {
    return buildS3SmoothPath(s3Points.map((p) => p.profit));
  }, [s3Points, s3MaxVal]);

  const s3ExpensesLinePath = useMemo(() => {
    return buildS3SmoothPath(s3Points.map((p) => p.expenses));
  }, [s3Points, s3MaxVal]);

  const s3ProfitAreaPath = useMemo(() => {
    if (!s3ProfitLinePath || !s3Points.length) return '';
    const first = getS3Coordinates(0, s3Points[0].profit);
    const last = getS3Coordinates(s3Points.length - 1, s3Points[s3Points.length - 1].profit);
    const bottomY = padTop + chartH;
    return `${s3ProfitLinePath} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
  }, [s3ProfitLinePath, s3Points]);

  const s3ExpensesAreaPath = useMemo(() => {
    if (!s3ExpensesLinePath || !s3Points.length) return '';
    const first = getS3Coordinates(0, s3Points[0].expenses);
    const last = getS3Coordinates(s3Points.length - 1, s3Points[s3Points.length - 1].expenses);
    const bottomY = padTop + chartH;
    return `${s3ExpensesLinePath} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
  }, [s3ExpensesLinePath, s3Points]);

  const s3AnimationKey = `${s3SelectedYear}-${s3SelectedMonth}-${s3ExpenseType}-${s3LineMetricView}`;

  return (
    <div className="space-y-7 pb-12 animate-fade-in select-none font-['Poppins',sans-serif]">
      
      {/* Scoped CSS animations for buttery-smooth chart transitions */}
      <style>{`
        @keyframes donutSpinScale {
          0% {
            opacity: 0;
            transform: scale(0.85) rotate(-20deg);
          }
          100% {
            opacity: 1;
            transform: scale(1) rotate(0deg);
          }
        }
        .animate-donut-smooth {
          animation: donutSpinScale 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          transform-origin: 150px 150px;
        }

        @keyframes barGrowUp {
          0% {
            transform: scaleY(0);
            opacity: 0.2;
          }
          100% {
            transform: scaleY(1);
            opacity: 1;
          }
        }
        .animate-bar-smooth {
          animation: barGrowUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          transform-box: fill-box;
          transform-origin: bottom;
        }

        @keyframes drawLineSvg {
          0% {
            stroke-dashoffset: 2400;
          }
          100% {
            stroke-dashoffset: 0;
          }
        }
        .animate-line-sales {
          stroke-dasharray: 2400;
          animation: drawLineSvg 1.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-line-profit {
          stroke-dasharray: 2400;
          animation: drawLineSvg 1.4s cubic-bezier(0.16, 1, 0.3, 1) 0.1s forwards;
        }

        @keyframes areaFadeSmooth {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }
        .animate-area-smooth {
          animation: areaFadeSmooth 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.25s both;
        }

        @keyframes markerPopIn {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          70% {
            transform: scale(1.25);
            opacity: 0.9;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
        .animate-marker-smooth {
          animation: markerPopIn 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
          transform-box: fill-box;
          transform-origin: center;
        }
      `}</style>

      {/* =========================================================================
          TOP NAVIGATION TABS (3 TABS)
          1. Time slot - section 1
          2. Sales and Profit - section 2
          3. Profit and expenses - new section 3
          ========================================================================= */}
      <div className="flex flex-wrap items-center gap-2 bg-zinc-950 p-1.5 rounded-2xl border border-zinc-900 shadow-2xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('timeslot')}
          className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer ${
            activeTab === 'timeslot'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Time slot</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sales_profit')}
          className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer ${
            activeTab === 'sales_profit'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Sales and Profit</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profit_expenses')}
          className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer ${
            activeTab === 'profit_expenses'
              ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>Profit and expenses</span>
        </button>
      </div>

      {/* =========================================================================
          TIME SLOT DISTRIBUTION & METRICS BREAKDOWN
          ========================================================================= */}
      {activeTab === 'timeslot' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
        
        {/* Section 1 Controls Bar */}
        <div className="flex flex-wrap items-center gap-2 pb-5 border-b border-zinc-900">
            
            {/* Isolated Date Filter Dropdown */}
            <div className="relative flex items-center">
              <span className="text-xs font-semibold text-zinc-400 uppercase mr-1.5 tracking-wide">Date:</span>
              <select
                value={s1DateFilter}
                onChange={(e) => setS1DateFilter(e.target.value)}
                className="bg-zinc-900 hover:bg-zinc-800/80 text-zinc-200 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition shadow-sm"
              >
                <option value="today">Today (Default)</option>
                <option value="yesterday">Yesterday</option>
                <option value="7days">Last 7 Days</option>
                <option value="month">This Month</option>
                <option value="all">All Time</option>
                <option value="custom">Custom Date Range (From - To)...</option>
              </select>
            </div>

            {/* From and To Date Pickers for Custom Range */}
            {s1DateFilter === 'custom' && (
              <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-zinc-400 uppercase">From:</span>
                  <input
                    type="date"
                    value={s1FromDate}
                    onChange={(e) => setS1FromDate(e.target.value)}
                    className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                  />
                </div>
                <span className="text-zinc-600 font-bold">•</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-zinc-400 uppercase">To:</span>
                  <input
                    type="date"
                    value={s1ToDate}
                    onChange={(e) => setS1ToDate(e.target.value)}
                    className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Isolated Platform Filter Dropdown */}
            <div className="relative flex items-center">
              <span className="text-xs font-semibold text-zinc-400 uppercase mr-1.5 tracking-wide">Platform:</span>
              <select
                value={s1SelectedPlatform}
                onChange={(e) => setS1SelectedPlatform(e.target.value)}
                className="bg-zinc-900 hover:bg-zinc-800/80 text-zinc-200 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition shadow-sm"
              >
                <option value="ALL">All Platforms</option>
                {availablePlatforms.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Metric Selector Dropdown / Pills */}
            <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setS1Metric('count')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  s1Metric === 'count'
                    ? 'bg-yellow-400 text-black shadow-md font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Orders</span>
              </button>

              <button
                type="button"
                onClick={() => setS1Metric('sales')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  s1Metric === 'sales'
                    ? 'bg-yellow-400 text-black shadow-md font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Sales (₹)</span>
              </button>

              <button
                type="button"
                onClick={() => setS1Metric('profit')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  s1Metric === 'profit'
                    ? 'bg-white text-black shadow-md font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Profit (₹)</span>
              </button>
            </div>

            {/* Chart Type Selector Dropdown / Toggle */}
            <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setS1ChartType('pie')}
                title="View as Pie Chart"
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  s1ChartType === 'pie'
                    ? 'bg-yellow-400 text-black shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <PieChart className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setS1ChartType('bar')}
                title="View as Bar Graph"
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  s1ChartType === 'bar'
                    ? 'bg-yellow-400 text-black shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Sync / Refresh Button */}
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              title="Refresh Data Records"
              className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-yellow-400 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

          </div>

        {/* Chart & Overview Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          
          {/* Chart Display Area (Left 7 Cols) */}
          <div className="lg:col-span-7 bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 flex flex-col items-center justify-center min-h-[340px]">
            {s1Totals[s1Metric] === 0 ? (
              <div className="text-center py-12 space-y-2">
                <Clock className="w-10 h-10 text-zinc-600 mx-auto" />
                <p className="text-sm font-bold text-zinc-400">No order records found for this period</p>
                <p className="text-xs text-zinc-600">Try changing the date filter above</p>
              </div>
            ) : s1ChartType === 'pie' ? (
              /* ============= CUSTOM PURE REACT SVG PIE / DONUT CHART WITH SMOOTH ANIMATION ============= */
              <div key={s1AnimationKey} className="flex flex-col sm:flex-row items-center justify-center gap-6 w-full">
                
                {/* Donut SVG */}
                <div className="relative w-[240px] h-[240px] shrink-0">
                  <svg viewBox="0 0 300 300" className="w-full h-full drop-shadow-md animate-donut-smooth">
                    <g>
                      {pieSlices.map((slice: any) => {
                        const isHovered = s1HoveredSlot === slice.slot.key;
                        return (
                          <path
                            key={slice.slot.key}
                            d={slice.pathData}
                            fill={slice.color}
                            stroke="#09090b"
                            strokeWidth={isHovered ? "4" : "2"}
                            className="transition-all duration-300 cursor-pointer ease-out"
                            style={{
                              transform: isHovered ? 'scale(1.05)' : 'scale(1)',
                              transformOrigin: '150px 150px',
                              filter: isHovered ? 'brightness(1.2)' : 'none'
                            }}
                            onMouseEnter={() => setS1HoveredSlot(slice.slot.key)}
                            onMouseLeave={() => setS1HoveredSlot(null)}
                          />
                        );
                      })}
                    </g>
                  </svg>

                  {/* Donut Center Label */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-medium">
                      {s1Metric === 'count' ? 'Total Orders' : s1Metric === 'sales' ? 'Total Sales' : 'Total Profit'}
                    </span>
                    <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight transition-all duration-300">
                      {s1Metric === 'count' ? s1Totals.count : formatINR(s1Totals[s1Metric])}
                    </span>
                  </div>
                </div>

                {/* Slices Breakdown Legend */}
                <div className="space-y-1.5 flex-1 w-full max-w-xs">
                  {pieSlices.map((slice: any) => {
                    const isHovered = s1HoveredSlot === slice.slot.key;
                    return (
                      <div
                        key={slice.slot.key}
                        onMouseEnter={() => setS1HoveredSlot(slice.slot.key)}
                        onMouseLeave={() => setS1HoveredSlot(null)}
                        className={`p-2 rounded-xl transition duration-200 cursor-pointer flex items-center justify-between border ${
                          isHovered
                            ? 'bg-zinc-800 border-yellow-400/40 shadow-sm scale-102'
                            : 'bg-zinc-900/60 border-zinc-800/60 hover:bg-zinc-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="text-xs font-medium text-zinc-200 truncate">
                            {slice.slot.emoji} {slice.slot.label}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2 shrink-0">
                          <span className="text-xs font-bold text-white">
                            {s1Metric === 'count' ? `${slice.val} orders` : formatINR(slice.val)}
                          </span>
                          <span className="text-[11px] text-zinc-400 font-medium">
                            {slice.percent}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

              </div>
            ) : (
              /* ============= CUSTOM PURE REACT SVG BAR GRAPH WITH SMOOTH RISE ANIMATION ============= */
              <div key={s1AnimationKey} className="w-full space-y-3">
                <svg viewBox="0 0 680 230" className="w-full h-56 overflow-visible">
                  <defs>
                    <linearGradient id="barYellowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#facc15" />
                      <stop offset="100%" stopColor="#ca8a04" />
                    </linearGradient>
                    <linearGradient id="barWhiteGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#a1a1aa" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                    const y = 170 - pct * 150;
                    return (
                      <g key={idx}>
                        <line
                          x1="30"
                          y1={y}
                          x2="660"
                          y2={y}
                          stroke="#27272a"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                        <text
                          x="25"
                          y={y + 4}
                          textAnchor="end"
                          fill="#71717a"
                          fontSize="9.5"
                          fontFamily="'Poppins', sans-serif"
                          fontWeight="500"
                        >
                          {s1Metric === 'count'
                            ? Math.round(pct * s1MaxBarValue)
                            : formatShortINR(pct * s1MaxBarValue)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars with smooth staggered entrance animation */}
                  {TIME_SLOTS.map((slot, i) => {
                    const val = s1SlotData[slot.key][s1Metric];
                    const barH = s1MaxBarValue > 0 ? (val / s1MaxBarValue) * 150 : 0;
                    const barW = 54;
                    const x = 75 + i * 98;
                    const y = 170 - barH;
                    const isHovered = s1HoveredSlot === slot.key;
                    const isPeak = s1PeakSlot === slot.key;

                    return (
                      <g
                        key={slot.key}
                        className="cursor-pointer"
                        onMouseEnter={() => setS1HoveredSlot(slot.key)}
                        onMouseLeave={() => setS1HoveredSlot(null)}
                      >
                        {/* Animated Bar */}
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={Math.max(barH, 3)}
                          rx="8"
                          ry="8"
                          fill={s1Metric === 'profit' ? 'url(#barWhiteGrad)' : 'url(#barYellowGrad)'}
                          stroke={isHovered ? '#ffffff' : isPeak ? '#facc15' : 'none'}
                          strokeWidth={isHovered ? '2' : isPeak ? '1.5' : '0'}
                          className="animate-bar-smooth transition-all duration-300"
                          style={{
                            animationDelay: `${i * 60}ms`,
                            filter: isHovered ? 'drop-shadow(0 0 10px rgba(250,204,21,0.7))' : 'none'
                          }}
                        />

                        {/* Top Value Label */}
                        <text
                          x={x + barW / 2}
                          y={Math.max(y - 8, 15)}
                          textAnchor="middle"
                          fill={isPeak ? '#facc15' : '#ffffff'}
                          fontSize="11"
                          fontWeight="600"
                          fontFamily="'Poppins', sans-serif"
                          className="transition-colors duration-200"
                        >
                          {s1Metric === 'count' ? val : formatShortINR(val)}
                        </text>

                        {/* Bottom X-Axis Label */}
                        <text
                          x={x + barW / 2}
                          y="192"
                          textAnchor="middle"
                          fill="#e4e4e7"
                          fontSize="11"
                          fontWeight="600"
                          fontFamily="'Poppins', sans-serif"
                        >
                          {slot.emoji} {slot.label.split(' ')[0]}
                        </text>

                        {/* Bottom Sub-label (Hours) */}
                        <text
                          x={x + barW / 2}
                          y="206"
                          textAnchor="middle"
                          fill="#71717a"
                          fontSize="9"
                          fontFamily="'Poppins', sans-serif"
                        >
                          {slot.startHour}:00 - {slot.endHour}:00
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="text-xs text-zinc-400 text-center">
                  Showing <span className="text-yellow-400 font-semibold">{s1Metric.toUpperCase()}</span> distribution across operating segments
                </div>
              </div>
            )}
          </div>

          {/* Right Summary Info (Right 5 Cols) */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Peak Window Spotlight Card */}
            <div className="p-4 bg-zinc-900/90 rounded-2xl border border-zinc-800 space-y-2.5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-yellow-400/10 rounded-full blur-2xl pointer-events-none" />
              
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-yellow-400 flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  Peak Performance Slot
                </span>
                <span className="text-[11px] text-zinc-400 bg-zinc-950 px-2 py-0.5 rounded-md border border-zinc-800 font-medium">
                  Highest {s1Metric}
                </span>
              </div>

              {s1PeakSlot ? (() => {
                const peakDef = TIME_SLOTS.find((s) => s.key === s1PeakSlot)!;
                const data = s1SlotData[s1PeakSlot];
                return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl">{peakDef.emoji}</span>
                      <div>
                        <div className="text-base font-bold text-white">{peakDef.label}</div>
                        <div className="text-xs text-yellow-400 font-medium">{peakDef.hoursLabel}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800">
                      <div>
                        <span className="text-[10px] text-zinc-400 block uppercase font-semibold">Orders</span>
                        <span className="text-sm font-bold text-white">{data.count}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block uppercase font-semibold">Sales</span>
                        <span className="text-sm font-bold text-yellow-400">{formatShortINR(data.sales)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block uppercase font-semibold">Profit</span>
                        <span className="text-sm font-bold text-white">{formatShortINR(data.profit)}</span>
                      </div>
                    </div>
                  </div>
                );
              })() : (
                <p className="text-xs text-zinc-500 py-1">No peak period identified yet</p>
              )}
            </div>

            {/* Total Filtered Metrics Pill List */}
            <div className="p-4 bg-zinc-900/60 rounded-2xl border border-zinc-900 space-y-2.5">
              <span className="text-xs font-semibold text-zinc-300 block tracking-wide">
                Period Totals ({s1DateFilter.toUpperCase()}{s1SelectedPlatform !== 'ALL' ? ` • ${s1SelectedPlatform}` : ''})
              </span>
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-800/80">
                <span className="text-xs text-zinc-400">Total Volume:</span>
                <span className="text-sm font-bold text-white">{s1Totals.count} Orders</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-800/80">
                <span className="text-xs text-zinc-400">Gross Sales:</span>
                <span className="text-sm font-bold text-yellow-400">{formatINR(s1Totals.sales)}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-xs text-zinc-400">Net Estimated Profit:</span>
                <span className="text-sm font-bold text-white">{formatINR(s1Totals.profit)}</span>
              </div>
            </div>

          </div>

        </div>

        {/* 5 Operating Slots Summary Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
          {TIME_SLOTS.slice(0, 5).map((slot) => {
            const data = s1SlotData[slot.key];
            const isPeak = s1PeakSlot === slot.key;

            return (
              <div
                key={slot.key}
                className={`p-3.5 rounded-2xl border transition-all duration-300 flex flex-col justify-between space-y-2.5 ${
                  isPeak
                    ? 'bg-zinc-900/90 border-yellow-400/60 shadow-lg shadow-yellow-400/10 scale-102'
                    : 'bg-zinc-900/40 border-zinc-900 hover:border-zinc-800 hover:bg-zinc-900/70'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-0.5">
                    <span className="text-lg block">{slot.emoji}</span>
                    <span className="text-xs font-bold text-white block leading-tight">{slot.label}</span>
                    <span className="text-[10px] text-zinc-400 block">{slot.hoursLabel}</span>
                  </div>
                  {isPeak && (
                    <span className="px-2 py-0.5 rounded-full bg-yellow-400 text-black text-[10px] font-bold tracking-wider uppercase shadow">
                      Peak
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-zinc-800/60 text-xs">
                  <div className="flex justify-between items-center text-zinc-400">
                    <span>Orders:</span>
                    <span className="font-bold text-white">{data.count}</span>
                  </div>
                  <div className="flex justify-between items-center text-zinc-400">
                    <span>Sales:</span>
                    <span className="font-bold text-yellow-400">{formatShortINR(data.sales)}</span>
                  </div>
                  <div className="flex justify-between items-center text-zinc-400">
                    <span>Profit:</span>
                    <span className="font-bold text-white">{formatShortINR(data.profit)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </div>
      )}

      {/* =========================================================================
          MULTI-YEAR & MONTHLY TREND ANALYSIS (LINE GRAPH)
          ========================================================================= */}
      {activeTab === 'sales_profit' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
        
        {/* Filters & View Controls */}
        <div className="flex flex-wrap items-center gap-2.5 pb-5 border-b border-zinc-900">
            
            {/* 1. Year Dropdown (Derived strictly from DB orders) */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
              <select
                value={s2SelectedYear}
                onChange={(e) => setS2SelectedYear(e.target.value)}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
              >
                <option value="ALL">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Month Dropdown (Derived strictly from DB orders) */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
              <select
                value={s2SelectedMonth}
                onChange={(e) => setS2SelectedMonth(e.target.value)}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
              >
                <option value="ALL">All Months</option>
                {availableMonths.map((mIdx) => (
                  <option key={mIdx} value={mIdx}>
                    {MONTH_NAMES[mIdx]}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Platform Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Platform:</span>
              <select
                value={s2SelectedPlatform}
                onChange={(e) => setS2SelectedPlatform(e.target.value)}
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

            {/* 4. Line Toggle (Both / Sales / Profit) */}
            <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setS2LineMetricView('both')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  s2LineMetricView === 'both'
                    ? 'bg-zinc-800 text-white font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Both
              </button>
              <button
                type="button"
                onClick={() => setS2LineMetricView('sales')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  s2LineMetricView === 'sales'
                    ? 'bg-yellow-400 text-black font-bold'
                    : 'text-yellow-400/80 hover:text-yellow-400'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />
                <span>Sales</span>
              </button>
              <button
                type="button"
                onClick={() => setS2LineMetricView('profit')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  s2LineMetricView === 'profit'
                    ? 'bg-white text-black font-bold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-white inline-block" />
                <span>Profit</span>
              </button>
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              title="Refresh Records"
              className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-yellow-400 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

          </div>

        {/* KPI Cards Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-medium">Total Revenue / Sales</span>
            <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight block">
              {formatINR(s2Totals.sales)}
            </span>
            <span className="text-[11px] text-zinc-500 block">From {s2Totals.count} recorded orders</span>
          </div>

          <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-medium">Net Total Profit</span>
            <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
              {formatINR(s2Totals.profit)}
            </span>
            <span className="text-[11px] text-zinc-500 block">After food & packaging costs</span>
          </div>

          <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-medium">Overall Margin</span>
            <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
              {s2Totals.margin}%
            </span>
            <span className="text-[11px] text-zinc-500 block">Profit / Sales ratio</span>
          </div>

          <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-medium">Avg. Order Value (AOV)</span>
            <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight block">
              {formatINR(s2Totals.aov)}
            </span>
            <span className="text-[11px] text-zinc-500 block">Ticket size per transaction</span>
          </div>
        </div>

        {/* Interactive Pure React SVG Line Graph with Animated Line Draw */}
        <div className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-4">
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-yellow-400" />
              <span className="text-sm md:text-base font-bold text-white">
                {s2LineChartData.title}
              </span>
              <span className="text-xs text-zinc-400">
                ({s2SelectedPlatform === 'ALL' ? 'All Platforms' : s2SelectedPlatform})
              </span>
            </div>

            {/* Graph Legend */}
            <div className="flex items-center gap-4 text-xs font-semibold">
              {(s2LineMetricView === 'both' || s2LineMetricView === 'sales') && (
                <div className="flex items-center gap-1.5 text-yellow-400">
                  <span className="w-3 h-1 rounded-full bg-yellow-400" />
                  <span>Total Sales</span>
                </div>
              )}
              {(s2LineMetricView === 'both' || s2LineMetricView === 'profit') && (
                <div className="flex items-center gap-1.5 text-white">
                  <span className="w-3 h-1 rounded-full bg-white" />
                  <span>Total Profit</span>
                </div>
              )}
            </div>
          </div>

          {/* SVG Line Graph Viewport with Smooth Animation */}
          <div className="relative w-full overflow-x-auto">
            <svg
              key={s2AnimationKey}
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-72 overflow-visible select-none"
              onMouseLeave={() => setS2HoverIndex(null)}
            >
              <defs>
                {/* Gradient for Sales Line */}
                <linearGradient id="salesLineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#facc15" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#facc15" stopOpacity="0.0" />
                </linearGradient>

                {/* Gradient for Profit Line */}
                <linearGradient id="profitLineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Y-Axis Horizontal Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                const y = padTop + chartH - pct * chartH;
                const val = pct * s2MaxVal;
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
                      fontFamily="'Poppins', sans-serif"
                      fontWeight="600"
                    >
                      {formatShortINR(val)}
                    </text>
                  </g>
                );
              })}

              {/* Area Fills under Lines with Smooth Fade In */}
              {(s2LineMetricView === 'both' || s2LineMetricView === 'sales') && (
                <path d={salesAreaPath} fill="url(#salesLineGrad)" className="animate-area-smooth" />
              )}
              {(s2LineMetricView === 'both' || s2LineMetricView === 'profit') && (
                <path d={profitAreaPath} fill="url(#profitLineGrad)" className="animate-area-smooth" />
              )}

              {/* Stroke Lines with Smooth Drawing Animations */}
              {(s2LineMetricView === 'both' || s2LineMetricView === 'sales') && (
                <path
                  d={salesLinePath}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-line-sales"
                  style={{ filter: 'drop-shadow(0 2px 8px rgba(250,204,21,0.4))' }}
                />
              )}

              {(s2LineMetricView === 'both' || s2LineMetricView === 'profit') && (
                <path
                  d={profitLinePath}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-line-profit"
                  style={{ filter: 'drop-shadow(0 2px 6px rgba(255,255,255,0.35))' }}
                />
              )}

              {/* Data Points / Interaction Nodes */}
              {s2Points.map((pt, i) => {
                const sCoord = getCoordinates(i, pt.sales);
                const pCoord = getCoordinates(i, pt.profit);
                const isHovered = s2HoverIndex === i;

                const showXLabel =
                  s2Points.length <= 15 ||
                  i === 0 ||
                  i === s2Points.length - 1 ||
                  i % Math.ceil(s2Points.length / 10) === 0;

                return (
                  <g key={i}>
                    {/* Hover vertical guideline line */}
                    {isHovered && (
                      <line
                        x1={sCoord.x}
                        y1={padTop}
                        x2={sCoord.x}
                        y2={padTop + chartH}
                        stroke="#71717a"
                        strokeDasharray="2 2"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Sales Marker Dot with Pop-in animation */}
                    {(s2LineMetricView === 'both' || s2LineMetricView === 'sales') && (
                      <circle
                        cx={sCoord.x}
                        cy={sCoord.y}
                        r={isHovered ? '6.5' : '3.5'}
                        fill="#facc15"
                        stroke="#09090b"
                        strokeWidth="2"
                        className="animate-marker-smooth transition-all duration-150"
                        style={{ animationDelay: `${0.3 + (i / s2Points.length) * 0.8}s` }}
                      />
                    )}

                    {/* Profit Marker Dot with Pop-in animation */}
                    {(s2LineMetricView === 'both' || s2LineMetricView === 'profit') && (
                      <circle
                        cx={pCoord.x}
                        cy={pCoord.y}
                        r={isHovered ? '5.5' : '3'}
                        fill="#ffffff"
                        stroke="#09090b"
                        strokeWidth="2"
                        className="animate-marker-smooth transition-all duration-150"
                        style={{ animationDelay: `${0.4 + (i / s2Points.length) * 0.8}s` }}
                      />
                    )}

                    {/* X-Axis Date Label */}
                    {showXLabel && (
                      <text
                        x={sCoord.x}
                        y={padTop + chartH + 20}
                        textAnchor="middle"
                        fill={isHovered ? '#facc15' : '#a1a1aa'}
                        fontSize="9.5"
                        fontFamily="'Poppins', sans-serif"
                        fontWeight={isHovered ? '600' : '400'}
                      >
                        {pt.label}
                      </text>
                    )}

                    {/* Transparent Hover Hit Area Column */}
                    <rect
                      x={sCoord.x - chartW / (s2Points.length * 2)}
                      y={padTop}
                      width={Math.max(chartW / s2Points.length, 12)}
                      height={chartH + 30}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setS2HoverIndex(i)}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Interactive Floating Hover Tooltip Card */}
            {s2HoverIndex !== null && s2Points[s2HoverIndex] && (() => {
              const pt = s2Points[s2HoverIndex];
              const sCoord = getCoordinates(s2HoverIndex, pt.sales);
              const margin = pt.sales > 0 ? Math.round((pt.profit / pt.sales) * 100) : 0;

              return (
                <div
                  style={{
                    position: 'absolute',
                    left: `${Math.min(Math.max(sCoord.x, 90), svgW - 140)}px`,
                    top: '12px',
                    transform: 'translateX(-50%)'
                  }}
                  className="bg-zinc-950/95 border border-zinc-700 rounded-xl p-3 shadow-2xl space-y-1.5 min-w-[170px] pointer-events-none z-30 text-xs backdrop-blur-md"
                >
                  <div className="font-bold text-white border-b border-zinc-800 pb-1 flex justify-between">
                    <span>{pt.label}</span>
                    <span className="text-zinc-400 text-[11px]">{pt.count} orders</span>
                  </div>
                  <div className="flex justify-between items-center text-yellow-400">
                    <span>Sales:</span>
                    <span className="font-semibold">{formatINR(pt.sales)}</span>
                  </div>
                  <div className="flex justify-between items-center text-white">
                    <span>Profit:</span>
                    <span className="font-semibold">{formatINR(pt.profit)}</span>
                  </div>
                  <div className="flex justify-between items-center text-zinc-400 text-[11px] pt-1 border-t border-zinc-800">
                    <span>Margin:</span>
                    <span className="text-yellow-400 font-bold">{margin}%</span>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="text-xs text-zinc-500 text-center pt-2 border-t border-zinc-900">
            Tip: Hover over any coordinate along the timeline to inspect sales, profit, and margin breakdown.
          </div>
        </div>

      </div>
      )}

      {/* =========================================================================
          SECTION 3: PROFIT & EXPENSES TRAJECTORY (LINE GRAPH)
          Same design & structure as Sales & Profit, comparing Net Profit vs.
          Incoming Inventory & Packaging Procurement Expenses
          ========================================================================= */}
      {activeTab === 'profit_expenses' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
          
          {/* Filters & View Controls */}
          <div className="flex flex-wrap items-center gap-2.5 pb-5 border-b border-zinc-900">
              
              {/* 1. Year Dropdown (Derived from DB orders + expenses) */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
                <select
                  value={s3SelectedYear}
                  onChange={(e) => setS3SelectedYear(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Years</option>
                  {s3AvailableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Month Dropdown (Derived from DB orders + expenses) */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
                <select
                  value={s3SelectedMonth}
                  onChange={(e) => setS3SelectedMonth(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Months</option>
                  {s3AvailableMonths.map((mIdx) => (
                    <option key={mIdx} value={mIdx}>
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Expense Material Type Filter (All / Inventory / Packaging) */}
              <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setS3ExpenseType('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s3ExpenseType === 'ALL'
                      ? 'bg-zinc-800 text-white font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  All Expenses
                </button>
                <button
                  type="button"
                  onClick={() => setS3ExpenseType('inventory')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    s3ExpenseType === 'inventory'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-yellow-400'
                  }`}
                >
                  <Package className="w-3 h-3" />
                  <span>Inventory</span>
                </button>
                <button
                  type="button"
                  onClick={() => setS3ExpenseType('packaging')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    s3ExpenseType === 'packaging'
                      ? 'bg-white text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Boxes className="w-3 h-3" />
                  <span>Packaging</span>
                </button>
              </div>

              {/* 4. Line Toggle (Both / Profit / Expenses) */}
              <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setS3LineMetricView('both')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s3LineMetricView === 'both'
                      ? 'bg-zinc-800 text-white font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Both
                </button>
                <button
                  type="button"
                  onClick={() => setS3LineMetricView('profit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    s3LineMetricView === 'profit'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-yellow-400/80 hover:text-yellow-400'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />
                  <span>Profit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setS3LineMetricView('expenses')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    s3LineMetricView === 'expenses'
                      ? 'bg-white text-black font-bold'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-white inline-block" />
                  <span>Expenses</span>
                </button>
              </div>

              {/* Refresh Button */}
              <button
                type="button"
                onClick={loadData}
                disabled={isLoading}
                title="Refresh Records"
                className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-yellow-400 ${isLoading ? 'animate-spin' : ''}`} />
              </button>

            </div>

          {/* 4 KPI Cards Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* Card 1: Total Net Profit */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <span className="text-xs text-zinc-400 uppercase font-medium">Total Net Profit</span>
              <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight block">
                {formatINR(s3Totals.profit)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                From {s3Totals.orderCount} recorded orders
              </span>
            </div>

            {/* Card 2: Total Procurement Expenses */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <span className="text-xs text-zinc-400 uppercase font-medium">Total Expenses</span>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
                {formatINR(s3Totals.expenses)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                {s3Totals.expenseCount} purchases ({s3ExpenseType === 'ALL' ? 'Inv & Pkg' : s3ExpenseType})
              </span>
            </div>

            {/* Card 3: Net Operating Balance */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Net Operating Balance</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                  s3Totals.isSurplus ? 'bg-yellow-400/20 text-yellow-400' : 'bg-rose-500/20 text-rose-400'
                }`}>
                  {s3Totals.isSurplus ? 'Surplus' : 'Deficit'}
                </span>
              </div>
              <span className={`text-xl md:text-2xl font-bold tracking-tight block ${
                s3Totals.isSurplus ? 'text-yellow-400' : 'text-rose-400'
              }`}>
                {s3Totals.isSurplus ? '+' : ''}{formatINR(s3Totals.netBalance)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                {s3Totals.isSurplus ? 'Profit exceeds procurement costs' : 'Procurement costs exceed profit'}
              </span>
            </div>

            {/* Card 4: Expense Coverage Ratio */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <span className="text-xs text-zinc-400 uppercase font-medium">Profit / Expense Ratio</span>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
                {s3Totals.coverageRatio}%
              </span>
              <span className="text-[11px] text-zinc-500 block">
                {s3Totals.coverageRatio >= 100 ? 'Expenses fully covered by profit' : 'Operating at a temporary deficit'}
              </span>
            </div>

          </div>

          {/* Interactive SVG Line Graph for Profit vs Expenses */}
          <div className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-4">
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-yellow-400" />
                <span className="text-sm md:text-base font-bold text-white">
                  {s3LineChartData.title}
                </span>
                <span className="text-xs text-zinc-400">
                  ({s3ExpenseType === 'ALL' ? 'All Expenses' : s3ExpenseType === 'inventory' ? 'Inventory Only' : 'Packaging Only'})
                </span>
              </div>

              {/* Graph Legend */}
              <div className="flex items-center gap-4 text-xs font-semibold">
                {(s3LineMetricView === 'both' || s3LineMetricView === 'profit') && (
                  <div className="flex items-center gap-1.5 text-yellow-400">
                    <span className="w-3 h-1 rounded-full bg-yellow-400" />
                    <span>Net Profit</span>
                  </div>
                )}
                {(s3LineMetricView === 'both' || s3LineMetricView === 'expenses') && (
                  <div className="flex items-center gap-1.5 text-white">
                    <span className="w-3 h-1 rounded-full bg-white" />
                    <span>Expenses</span>
                  </div>
                )}
              </div>
            </div>

            {/* SVG Line Graph Viewport */}
            <div className="relative w-full overflow-x-auto">
              <svg
                key={s3AnimationKey}
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-72 overflow-visible select-none"
                onMouseLeave={() => setS3HoverIndex(null)}
              >
                <defs>
                  {/* Gradient for Profit Line */}
                  <linearGradient id="s3ProfitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#facc15" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#facc15" stopOpacity="0.0" />
                  </linearGradient>

                  {/* Gradient for Expenses Line */}
                  <linearGradient id="s3ExpensesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Y-Axis Horizontal Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                  const y = padTop + chartH - pct * chartH;
                  const val = pct * s3MaxVal;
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
                        fontFamily="'Poppins', sans-serif"
                        fontWeight="600"
                      >
                        {formatShortINR(val)}
                      </text>
                    </g>
                  );
                })}

                {/* Area Fills under Lines */}
                {(s3LineMetricView === 'both' || s3LineMetricView === 'profit') && (
                  <path d={s3ProfitAreaPath} fill="url(#s3ProfitGrad)" className="animate-area-smooth" />
                )}
                {(s3LineMetricView === 'both' || s3LineMetricView === 'expenses') && (
                  <path d={s3ExpensesAreaPath} fill="url(#s3ExpensesGrad)" className="animate-area-smooth" />
                )}

                {/* Stroke Lines */}
                {(s3LineMetricView === 'both' || s3LineMetricView === 'profit') && (
                  <path
                    d={s3ProfitLinePath}
                    fill="none"
                    stroke="#facc15"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-line-sales"
                    style={{ filter: 'drop-shadow(0 2px 8px rgba(250,204,21,0.4))' }}
                  />
                )}

                {(s3LineMetricView === 'both' || s3LineMetricView === 'expenses') && (
                  <path
                    d={s3ExpensesLinePath}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-line-profit"
                    style={{ filter: 'drop-shadow(0 2px 6px rgba(255,255,255,0.35))' }}
                  />
                )}

                {/* Data Points / Interaction Nodes */}
                {s3Points.map((pt, i) => {
                  const pCoord = getS3Coordinates(i, pt.profit);
                  const eCoord = getS3Coordinates(i, pt.expenses);
                  const isHovered = s3HoverIndex === i;

                  const showXLabel =
                    s3Points.length <= 15 ||
                    i === 0 ||
                    i === s3Points.length - 1 ||
                    i % Math.ceil(s3Points.length / 10) === 0;

                  return (
                    <g key={i}>
                      {/* Hover vertical guideline line */}
                      {isHovered && (
                        <line
                          x1={pCoord.x}
                          y1={padTop}
                          x2={pCoord.x}
                          y2={padTop + chartH}
                          stroke="#71717a"
                          strokeDasharray="2 2"
                          strokeWidth="1.5"
                        />
                      )}

                      {/* Profit Marker Dot */}
                      {(s3LineMetricView === 'both' || s3LineMetricView === 'profit') && (
                        <circle
                          cx={pCoord.x}
                          cy={pCoord.y}
                          r={isHovered ? '6.5' : '3.5'}
                          fill="#facc15"
                          stroke="#09090b"
                          strokeWidth="2"
                          className="animate-marker-smooth transition-all duration-150"
                          style={{ animationDelay: `${0.3 + (i / s3Points.length) * 0.8}s` }}
                        />
                      )}

                      {/* Expenses Marker Dot */}
                      {(s3LineMetricView === 'both' || s3LineMetricView === 'expenses') && (
                        <circle
                          cx={eCoord.x}
                          cy={eCoord.y}
                          r={isHovered ? '5.5' : '3'}
                          fill="#ffffff"
                          stroke="#09090b"
                          strokeWidth="2"
                          className="animate-marker-smooth transition-all duration-150"
                          style={{ animationDelay: `${0.4 + (i / s3Points.length) * 0.8}s` }}
                        />
                      )}

                      {/* X-Axis Date Label */}
                      {showXLabel && (
                        <text
                          x={pCoord.x}
                          y={padTop + chartH + 20}
                          textAnchor="middle"
                          fill={isHovered ? '#facc15' : '#a1a1aa'}
                          fontSize="9.5"
                          fontFamily="'Poppins', sans-serif"
                          fontWeight={isHovered ? '600' : '400'}
                        >
                          {pt.label}
                        </text>
                      )}

                      {/* Transparent Hover Hit Area Column */}
                      <rect
                        x={pCoord.x - chartW / (s3Points.length * 2)}
                        y={padTop}
                        width={Math.max(chartW / s3Points.length, 12)}
                        height={chartH + 30}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setS3HoverIndex(i)}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Interactive Floating Hover Tooltip Card */}
              {s3HoverIndex !== null && s3Points[s3HoverIndex] && (() => {
                const pt = s3Points[s3HoverIndex];
                const pCoord = getS3Coordinates(s3HoverIndex, pt.profit);
                const diff = pt.profit - pt.expenses;
                const isSurplus = diff >= 0;

                return (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${Math.min(Math.max(pCoord.x, 90), svgW - 140)}px`,
                      top: '12px',
                      transform: 'translateX(-50%)'
                    }}
                    className="bg-zinc-950/95 border border-zinc-700 rounded-xl p-3 shadow-2xl space-y-1.5 min-w-[185px] pointer-events-none z-30 text-xs backdrop-blur-md"
                  >
                    <div className="font-bold text-white border-b border-zinc-800 pb-1 flex justify-between">
                      <span>{pt.label}</span>
                      <span className="text-zinc-400 text-[11px]">{pt.orderCount} orders • {pt.expenseCount} purchases</span>
                    </div>
                    <div className="flex justify-between items-center text-yellow-400">
                      <span>Net Profit:</span>
                      <span className="font-semibold">{formatINR(pt.profit)}</span>
                    </div>
                    <div className="flex justify-between items-center text-white">
                      <span>Expenses:</span>
                      <span className="font-semibold">{formatINR(pt.expenses)}</span>
                    </div>
                    <div className="flex justify-between items-center text-zinc-400 text-[11px] pt-1 border-t border-zinc-800">
                      <span>Net Balance:</span>
                      <span className={`font-bold ${isSurplus ? 'text-yellow-400' : 'text-rose-400'}`}>
                        {isSurplus ? '+' : ''}{formatINR(diff)}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="text-xs text-zinc-500 text-center pt-2 border-t border-zinc-900">
              Tip: Hover over any coordinate along the timeline to inspect net profit vs. incoming inventory and packaging expenses.
            </div>
          </div>

        </div>
      )}

    </div>
  );
};
export default Reporting;
