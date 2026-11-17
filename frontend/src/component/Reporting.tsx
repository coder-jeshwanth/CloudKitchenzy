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
  Boxes,
  Calendar,
  Layers,
  Flame,
  Coffee,
  Trophy,
  IndianRupee,
  Activity,
  CreditCard,
  Receipt,
  Eye,
  EyeOff,
  Timer,
  CheckSquare,
  Square,
  Search,
  ChevronDown,
  Check,
  X,
  AlertTriangle,
  AlertCircle,
  Tag,
  Utensils,
  Users
} from 'lucide-react';
import {
  fetchOrdersAll,
  fetchDeliveryApps,
  fetchAllIncomingInventory,
  fetchAllPackagingPurchases,
  fetchPayoutsAll,
  fetchAllFoodItems,
  fetchAllOutgoingInventory,
  fetchCategoriesAndItems,
  fetchStaffSalaryPaymentsAll
} from '../apiConfig';
import PriceHistoryTab from './PriceHistoryTab';
import FoodPerformanceTab from './FoodPerformanceTab';
import BestCombosTab from './BestCombosTab';
import ForecastProjectionsTab from './ForecastProjectionsTab';

export interface PayoutRecord {
  id: number;
  platform: string;
  amount: number;
  payoutDate: string;
  periodFrom?: string;
  periodTo?: string;
  notes?: string;
  createdAt?: string;
}

export interface FoodItem {
  id: number;
  name: string;
  foodType?: 'veg' | 'non-veg' | 'egg';
  price?: number | string;
  linkedIngredients?: any[];
  linkedPackagings?: any[];
  variants?: any[];
  conditions?: { name: string; percentage: number }[];
}

export interface ReportingExpenseItem {
  id: string;
  sourceType: 'inventory' | 'packaging' | 'salary';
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

export const matchesDayOfWeek = (d: Date, selectedDay: string): boolean => {
  if (!selectedDay || selectedDay === 'ALL') return true;
  const day = d.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  if (selectedDay === 'weekdays') return day >= 1 && day <= 5;
  if (selectedDay === 'weekends') return day === 0 || day === 6;
  if (selectedDay === 'monday') return day === 1;
  if (selectedDay === 'tuesday') return day === 2;
  if (selectedDay === 'wednesday') return day === 3;
  if (selectedDay === 'thursday') return day === 4;
  if (selectedDay === 'friday') return day === 5;
  if (selectedDay === 'saturday') return day === 6;
  if (selectedDay === 'sunday') return day === 0;
  return true;
};

export const DAY_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Days' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekends', label: 'Weekends' },
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
  { value: 'sunday', label: 'Sunday' }
];

type ReportingTab = 'timeslot' | 'sales_profit' | 'profit_expenses' | 'platform_wise' | 'minute_based' | 'hour_based' | 'week_based' | 'forecast' | 'payout' | 'inventory' | 'price_history' | 'food_performance' | 'best_combos';

export const Reporting: React.FC<ReportingProps> = ({ triggerToast }) => {
  const [activeTab, setActiveTab] = useState<ReportingTab>('timeslot');
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<ReportingExpenseItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [deliveryAppNames, setDeliveryAppNames] = useState<string[]>([]);
  const [deliveryAppsList, setDeliveryAppsList] = useState<Array<{ id: number; name: string; commission: number }>>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);

  // ================= SECTION 1 STATES =================
  const [s1ChartType, setS1ChartType] = useState<'bar' | 'pie'>('pie');
  const [s1Metric, setS1Metric] = useState<'count' | 'sales' | 'payout' | 'profit'>('count');
  // Section 1 isolated date filter: 'today' | 'yesterday' | '7days' | 'month' | 'all' | 'custom'
  const [s1DateFilter, setS1DateFilter] = useState<string>('all');
  const [s1SelectedYear, setS1SelectedYear] = useState<string>('ALL');
  const [s1SelectedMonth, setS1SelectedMonth] = useState<string>('ALL');
  const [s1SelectedDay, setS1SelectedDay] = useState<string>('ALL');
  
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
  const [s2SelectedDay, setS2SelectedDay] = useState<string>('ALL');
  const [s2SelectedPlatform, setS2SelectedPlatform] = useState<string>('ALL');
  const [s2LineMetricView, setS2LineMetricView] = useState<'both' | 'sales' | 'profit'>('both');
  const [s2HoverIndex, setS2HoverIndex] = useState<number | null>(null);

  // ================= SECTION 3 STATES (PROFIT & EXPENSES) =================
  const [s3SelectedYear, setS3SelectedYear] = useState<string>('ALL');
  const [s3SelectedMonth, setS3SelectedMonth] = useState<string>('ALL');
  const [s3SelectedDay, setS3SelectedDay] = useState<string>('ALL');
  const [s3DateFilter, setS3DateFilter] = useState<string>('all');
  const [s3FromDate, setS3FromDate] = useState<string>(todayStr);
  const [s3ToDate, setS3ToDate] = useState<string>(todayStr);
  const [s3ExpenseType, setS3ExpenseType] = useState<'ALL' | 'inventory' | 'packaging' | 'salary'>('ALL');
  const [s3LineMetricView, setS3LineMetricView] = useState<'both' | 'profit' | 'expenses'>('both');
  const [s3HoverIndex, setS3HoverIndex] = useState<number | null>(null);

  // ================= SECTION 4 STATES (PLATFORM WISE) =================
  const [s4SelectedYear, setS4SelectedYear] = useState<string>('ALL');
  const [s4SelectedMonth, setS4SelectedMonth] = useState<string>('ALL');
  const [s4SelectedDay, setS4SelectedDay] = useState<string>('ALL');
  const [s4DateFilter, setS4DateFilter] = useState<string>('all');
  const [s4FromDate, setS4FromDate] = useState<string>(todayStr);
  const [s4ToDate, setS4ToDate] = useState<string>(todayStr);
  const [s4Metric, setS4Metric] = useState<'orders' | 'sales' | 'profit'>('orders');
  const [s4ActivePlatforms, setS4ActivePlatforms] = useState<Set<string>>(new Set());
  const [s4HoverIndex, setS4HoverIndex] = useState<number | null>(null);

  // ================= MINUTE REPORT STATES (CLOCK VISUALIZATION) =================
  const [minSelectedYear, setMinSelectedYear] = useState<string>('ALL');
  const [minSelectedMonth, setMinSelectedMonth] = useState<string>('ALL');
  const [minSelectedDay, setMinSelectedDay] = useState<string>('ALL');
  const [minDateFilter, setMinDateFilter] = useState<string>('all');
  const [minFromDate, setMinFromDate] = useState<string>(todayStr);
  const [minToDate, setMinToDate] = useState<string>(todayStr);
  const [minSelectedPlatform, setMinSelectedPlatform] = useState<string>('ALL');
  const [minMetric, setMinMetric] = useState<'orders' | 'sales' | 'profit'>('orders');
  const [minActiveMinute, setMinActiveMinute] = useState<number | null>(null);
  const [minHoverMinute, setMinHoverMinute] = useState<number | null>(null);

  // ================= SECTION 5 STATES (HOUR BASED) =================
  const [s5SelectedYear, setS5SelectedYear] = useState<string>('ALL');
  const [s5SelectedMonth, setS5SelectedMonth] = useState<string>('ALL');
  const [s5SelectedDay, setS5SelectedDay] = useState<string>('ALL');
  const [s5DateFilter, setS5DateFilter] = useState<string>('all');
  const [s5FromDate, setS5FromDate] = useState<string>(todayStr);
  const [s5ToDate, setS5ToDate] = useState<string>(todayStr);
  const [s5SelectedPlatform, setS5SelectedPlatform] = useState<string>('ALL');
  const [s5Metric, setS5Metric] = useState<'orders' | 'sales' | 'profit'>('orders');
  const [s5ViewMode, setS5ViewMode] = useState<'all_24' | 'peak_hours' | 'free_hours'>('all_24');
  const [s5HoverHour, setS5HoverHour] = useState<number | null>(null);

  // ================= SECTION 6 STATES (WEEK BASED) =================
  const [s6SelectedYear, setS6SelectedYear] = useState<string>('ALL');
  const [s6SelectedMonth, setS6SelectedMonth] = useState<string>('ALL');
  const [s6DateFilter, setS6DateFilter] = useState<string>('all');
  const [s6FromDate, setS6FromDate] = useState<string>(todayStr);
  const [s6ToDate, setS6ToDate] = useState<string>(todayStr);
  const [s6SelectedPlatform, setS6SelectedPlatform] = useState<string>('ALL');
  const [s6Metric, setS6Metric] = useState<'orders' | 'sales' | 'profit'>('orders');
  const [s6HoverDay, setS6HoverDay] = useState<number | null>(null);

  // ================= SECTION 7 STATES (PAYOUT 5-LINE ANALYSIS) =================
  const [payoutPlatform, setPayoutPlatform] = useState<string>('ALL');
  const [payoutTimeframe, setPayoutTimeframe] = useState<'today' | 'yesterday' | '7days' | 'month_year' | 'custom' | 'all'>('month_year');
  const [payoutSelectedYear, setPayoutSelectedYear] = useState<string>(String(new Date().getFullYear()));
  const [payoutSelectedMonth, setPayoutSelectedMonth] = useState<string>(String(new Date().getMonth()));
  const [payoutFromDate, setPayoutFromDate] = useState<string>(todayStr);
  const [payoutToDate, setPayoutToDate] = useState<string>(todayStr);

  const [payoutShowTotalPayout, setPayoutShowTotalPayout] = useState<boolean>(true);
  const [payoutShowActualPayout, setPayoutShowActualPayout] = useState<boolean>(true);
  const [payoutShowTotalProfit, setPayoutShowTotalProfit] = useState<boolean>(true);
  const [payoutShowActualProfit, setPayoutShowActualProfit] = useState<boolean>(true);
  const [payoutShowInvested, setPayoutShowInvested] = useState<boolean>(true);

  const [payoutHoverIndex, setPayoutHoverIndex] = useState<number | null>(null);

  // ================= SECTION 8 STATES (INVENTORY REPORTING) =================
  const [rawIncomingInventory, setRawIncomingInventory] = useState<any[]>([]);
  const [rawOutgoingInventory, setRawOutgoingInventory] = useState<any[]>([]);
  const [inventoryCategoriesList, setInventoryCategoriesList] = useState<any[]>([]);

  // Filters for Section 8 (Inventory Tab)
  const [invSelectedYear, setInvSelectedYear] = useState<string>('ALL');
  const [invSelectedMonth, setInvSelectedMonth] = useState<string>('ALL');
  const [invSelectedDay, setInvSelectedDay] = useState<string>('ALL');
  const [invDateFilter, setInvDateFilter] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('all');
  const [invCustomFromDate, setInvCustomFromDate] = useState<string>(todayStr);
  const [invCustomToDate, setInvCustomToDate] = useState<string>(todayStr);
  const [invPlatformFilter, setInvPlatformFilter] = useState<string>('ALL');
  const [selectedInventoryItemIds, setSelectedInventoryItemIds] = useState<number[]>([]);
  const [invSearchQuery, setInvSearchQuery] = useState<string>('');
  const [isInvDropdownOpen, setIsInvDropdownOpen] = useState<boolean>(false);
  const [invViewMode, setInvViewMode] = useState<'volume' | 'financial'>('volume');
  const [invTimelineHoverIdx, setInvTimelineHoverIdx] = useState<number | null>(null);
  const [invDonutHoverIdx, setInvDonutHoverIdx] = useState<number | null>(null);
  const [invTableSearch, setInvTableSearch] = useState<string>('');

  // Load All Orders and Expenses on mount
  const loadData = async () => {
    try {
      setIsLoading(true);
      const [
        ordersData,
        appsData,
        incomingRes,
        packagingRes,
        payoutsData,
        foodItemsData,
        outgoingRes,
        categoriesRes,
        salaryRes
      ] = await Promise.all([
        fetchOrdersAll('ALL'),
        fetchDeliveryApps().catch(() => []),
        fetchAllIncomingInventory().catch(() => []),
        fetchAllPackagingPurchases().catch(() => []),
        fetchPayoutsAll('ALL').catch(() => []),
        fetchAllFoodItems().catch(() => []),
        fetchAllOutgoingInventory().catch(() => []),
        fetchCategoriesAndItems().catch(() => []),
        fetchStaffSalaryPaymentsAll().catch(() => [])
      ]);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      if (Array.isArray(appsData)) {
        setDeliveryAppsList(appsData);
        setDeliveryAppNames(appsData.map((a: any) => a.name));
      }
      setPayouts(Array.isArray(payoutsData) ? payoutsData : []);
      setFoodItems(Array.isArray(foodItemsData) ? foodItemsData : []);
      setRawIncomingInventory(Array.isArray(incomingRes) ? incomingRes : []);
      setRawOutgoingInventory(Array.isArray(outgoingRes) ? outgoingRes : []);
      setInventoryCategoriesList(Array.isArray(categoriesRes) ? categoriesRes : []);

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

      (Array.isArray(salaryRes) ? salaryRes : []).forEach((sal: any) => {
        const rawDate = sal.paymentDate || sal.createdAt || '';
        const d = rawDate ? new Date(rawDate) : new Date();
        const dateStr = !isNaN(d.getTime())
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : (rawDate ? String(rawDate).split('T')[0] : '');

        const y = !isNaN(d.getTime()) ? d.getFullYear() : parseInt(dateStr.split('-')[0]) || new Date().getFullYear();
        const m = !isNaN(d.getTime()) ? d.getMonth() : (parseInt(dateStr.split('-')[1]) || 1) - 1;
        const price = typeof sal.amount === 'number' ? sal.amount : parseFloat(sal.amount) || 0;

        expenseList.push({
          id: `sal_${sal.id}`,
          sourceType: 'salary',
          name: `Salary: ${sal.staffName || 'Staff'}`,
          amount: Math.round(price * 100) / 100,
          timestamp: rawDate,
          dateStr,
          year: y,
          month: m,
          category: 'Staff Salary'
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

  // Helper for safe lowercasing and Recipe BOM cost evaluation (Shared across all sections)
  const safeLower = (val: any): string => {
    if (typeof val === 'string') return val.trim().toLowerCase();
    if (val !== null && val !== undefined) return String(val).trim().toLowerCase();
    return '';
  };

  const evalOrderCosts = (o: Order) => {
    const orderMode = safeLower(o?.orderMode);
    const app = deliveryAppsList.find(a => safeLower(a?.name) === orderMode);
    const commPct = app ? Number(app.commission) || 0 : 0;
    const totalAmt = typeof o?.totalAmount === 'number' ? o.totalAmount : (parseFloat(o?.totalAmount as any) || 0);
    const commAmt = Math.round(totalAmt * (commPct / 100) * 100) / 100;
    const netPayout = Math.round((totalAmt - commAmt) * 100) / 100;

    let ingCost = 0;
    let pkgCost = 0;
    let condCost = 0;

    (o?.items || []).forEach(it => {
      const itFoodName = safeLower(it?.foodItemName);
      const food = foodItems.find(f => (it?.foodItemId && f?.id === it.foodItemId) || (itFoodName && safeLower(f?.name) === itFoodName));
      const isVar = Boolean((it as any)?.variantId || (it as any)?.variantName);
      const itVarName = safeLower((it as any)?.variantName);

      const variant = isVar && food?.variants
        ? food.variants.find(v => {
            if ((it as any)?.variantId && v?.id && v.id === (it as any).variantId) return true;
            const vName = safeLower(v?.name || (v as any)?.variantName);
            return Boolean(itVarName && vName && vName === itVarName);
          })
        : null;

      const qty = typeof it?.quantity === 'number' && it.quantity > 0 ? it.quantity : 1;
      const rawIngs = variant?.ingredients || food?.linkedIngredients || [];
      const rawPkgs = (variant as any)?.packagings || food?.linkedPackagings || [];

      rawIngs.forEach((ing: any) => {
        const c = (typeof ing?.amount === 'number' ? ing.amount : (parseFloat(ing?.amount || ing?.cost) || 0)) * qty;
        ingCost += c;
      });

      rawPkgs.forEach((pkg: any) => {
        const c = (typeof pkg?.cost === 'number' ? pkg.cost : (parseFloat(pkg?.cost) || 0)) * qty;
        pkgCost += c;
      });

      const condPercent = (food?.conditions || []).reduce((sum: number, c: any) => sum + (Number(c?.percentage) || 0), 0);
      condCost += (ingCost + pkgCost) * (condPercent / 100);
    });

    let baseCost = Math.round((ingCost + pkgCost + condCost) * 100) / 100;
    let netProfit = typeof o?.totalProfit === 'number' ? o.totalProfit : 0;
    if (baseCost === 0) {
      if (typeof o?.totalProfit === 'number') {
        baseCost = Math.max(0, Math.round((netPayout - o.totalProfit) * 100) / 100);
        netProfit = o.totalProfit;
      } else {
        baseCost = Math.round(netPayout * 0.65 * 100) / 100;
        netProfit = Math.round(netPayout * 0.35 * 100) / 100;
      }
    } else {
      netProfit = Math.round((netPayout - baseCost) * 100) / 100;
    }

    return {
      totalAmt,
      commAmt,
      netPayout,
      baseCost,
      netProfit
    };
  };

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

  // Sync active platforms for Section 4
  useEffect(() => {
    if (availablePlatforms.length > 0 && s4ActivePlatforms.size === 0) {
      setS4ActivePlatforms(new Set(availablePlatforms));
    }
  }, [availablePlatforms]);

  // Extract ONLY years present in the DB orders (Shared across sections)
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

  // =========================================================================
  // SECTION 1: FILTERING & TIME SLOT AGGREGATION
  // =========================================================================

  const s1AvailableYears = availableYears;
  const s1AvailableMonths = useMemo(() => {
    const monthSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (s1SelectedYear === 'ALL' || d.getFullYear() === Number(s1SelectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(monthSet).sort((a, b) => a - b);
  }, [orders, s1SelectedYear]);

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

      // 2. Filter Day of Week (All Days, Weekdays, Weekends, Monday..Sunday)
      if (!matchesDayOfWeek(orderDate, s1SelectedDay)) {
        return false;
      }

      // 3. Filter Date for Section 1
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

      // 'all' filter with Year and Month dropdowns
      if (s1SelectedYear !== 'ALL' && orderDate.getFullYear() !== Number(s1SelectedYear)) {
        return false;
      }
      if (s1SelectedMonth !== 'ALL' && orderDate.getMonth() !== Number(s1SelectedMonth)) {
        return false;
      }

      return true;
    });
  }, [orders, s1DateFilter, s1FromDate, s1ToDate, s1SelectedYear, s1SelectedMonth, s1SelectedDay, s1SelectedPlatform, todayStr, yesterdayStr]);

  // Aggregate into the 5 primary time slots + 1 late-night slot
  const s1SlotData = useMemo(() => {
    const map: Record<TimeSlotKey, { count: number; sales: number; payout: number; profit: number }> = {
      earlyMorning: { count: 0, sales: 0, payout: 0, profit: 0 },
      morning: { count: 0, sales: 0, payout: 0, profit: 0 },
      afternoon: { count: 0, sales: 0, payout: 0, profit: 0 },
      evening: { count: 0, sales: 0, payout: 0, profit: 0 },
      night: { count: 0, sales: 0, payout: 0, profit: 0 },
      lateNight: { count: 0, sales: 0, payout: 0, profit: 0 }
    };

    s1FilteredOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const hour = d.getHours();
      const sales = Number(o.totalAmount) || 0;
      const costs = evalOrderCosts(o);
      const payout = costs.netPayout;
      const profit = typeof o.totalProfit === 'number' ? o.totalProfit : costs.netProfit;

      let slotKey: TimeSlotKey = 'lateNight';
      if (hour >= 5 && hour < 7) {
        slotKey = 'earlyMorning';
      } else if (hour >= 7 && hour < 12) {
        slotKey = 'morning';
      } else if (hour >= 12 && hour < 16) {
        slotKey = 'afternoon';
      } else if (hour >= 16 && hour < 19) {
        slotKey = 'evening';
      } else if (hour >= 19 && hour < 23) {
        slotKey = 'night';
      } else {
        slotKey = 'lateNight';
      }

      map[slotKey].count += 1;
      map[slotKey].sales += sales;
      map[slotKey].payout += payout;
      map[slotKey].profit += profit;
    });

    (Object.keys(map) as TimeSlotKey[]).forEach((key) => {
      map[key].sales = Math.round(map[key].sales * 100) / 100;
      map[key].payout = Math.round(map[key].payout * 100) / 100;
      map[key].profit = Math.round(map[key].profit * 100) / 100;
    });

    return map;
  }, [s1FilteredOrders, deliveryAppsList, foodItems]);

  // Totals for Section 1
  const s1Totals = useMemo(() => {
    let count = 0;
    let sales = 0;
    let payout = 0;
    let profit = 0;
    Object.values(s1SlotData).forEach((v) => {
      count += v.count;
      sales += v.sales;
      payout += v.payout;
      profit += v.profit;
    });
    return {
      count,
      sales: Math.round(sales * 100) / 100,
      payout: Math.round(payout * 100) / 100,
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

      // Filter Day of Week
      if (!matchesDayOfWeek(d, s2SelectedDay)) {
        return false;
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
  }, [orders, s2SelectedYear, s2SelectedMonth, s2SelectedDay, s2SelectedPlatform, availableYears]);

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
    const getDateStr = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const formatShortDate = (dStr: string) => {
      if (!dStr) return '';
      const parts = dStr.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        return `${d} ${MONTH_SHORT[m]} ${y}`;
      }
      return dStr;
    };

    const hoursLabels = [
      '12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM',
      '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM',
      '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM',
      '6 PM', '7 PM', '8 PM', '9 PM', '10 PM', '11 PM'
    ];

    // 1. TODAY FILTER (Hourly breakdown 12 AM - 11 PM)
    if (s3DateFilter === 'today') {
      const hourlyPoints: S3ChartPoint[] = hoursLabels.map((lbl) => ({
        label: lbl,
        dateStr: `Today, ${lbl}`,
        profit: 0,
        expenses: 0,
        orderCount: 0,
        expenseCount: 0
      }));

      const matchingOrders = orders.filter((o) => {
        if (!o.createdAt) return false;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return false;
        return getDateStr(d) === todayStr;
      });

      const matchingExpenses = expenses.filter((e) => {
        if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
        return e.dateStr === todayStr;
      });

      matchingOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const h = d.getHours();
        if (h >= 0 && h < 24) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          hourlyPoints[h].profit += p;
          hourlyPoints[h].orderCount += 1;
        }
      });

      matchingExpenses.forEach((e) => {
        let h = 12;
        if (e.timestamp) {
          const ed = new Date(e.timestamp);
          if (!isNaN(ed.getTime()) && (String(e.timestamp).includes('T') || String(e.timestamp).includes(':'))) {
            h = ed.getHours();
          }
        }
        if (h >= 0 && h < 24) {
          hourlyPoints[h].expenses += e.amount;
          hourlyPoints[h].expenseCount += 1;
        }
      });

      hourlyPoints.forEach((pt) => {
        pt.profit = Math.round(pt.profit * 100) / 100;
        pt.expenses = Math.round(pt.expenses * 100) / 100;
      });

      return {
        mode: 'hourly' as const,
        title: `Today (${formatShortDate(todayStr)})`,
        points: hourlyPoints
      };
    }

    // 2. YESTERDAY FILTER (Hourly breakdown 12 AM - 11 PM)
    if (s3DateFilter === 'yesterday') {
      const hourlyPoints: S3ChartPoint[] = hoursLabels.map((lbl) => ({
        label: lbl,
        dateStr: `Yesterday, ${lbl}`,
        profit: 0,
        expenses: 0,
        orderCount: 0,
        expenseCount: 0
      }));

      const matchingOrders = orders.filter((o) => {
        if (!o.createdAt) return false;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return false;
        return getDateStr(d) === yesterdayStr;
      });

      const matchingExpenses = expenses.filter((e) => {
        if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
        return e.dateStr === yesterdayStr;
      });

      matchingOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const h = d.getHours();
        if (h >= 0 && h < 24) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          hourlyPoints[h].profit += p;
          hourlyPoints[h].orderCount += 1;
        }
      });

      matchingExpenses.forEach((e) => {
        let h = 12;
        if (e.timestamp) {
          const ed = new Date(e.timestamp);
          if (!isNaN(ed.getTime()) && (String(e.timestamp).includes('T') || String(e.timestamp).includes(':'))) {
            h = ed.getHours();
          }
        }
        if (h >= 0 && h < 24) {
          hourlyPoints[h].expenses += e.amount;
          hourlyPoints[h].expenseCount += 1;
        }
      });

      hourlyPoints.forEach((pt) => {
        pt.profit = Math.round(pt.profit * 100) / 100;
        pt.expenses = Math.round(pt.expenses * 100) / 100;
      });

      return {
        mode: 'hourly' as const,
        title: `Yesterday (${formatShortDate(yesterdayStr)})`,
        points: hourlyPoints
      };
    }

    // 3. THIS WEEK FILTER (Monday to Sunday)
    if (s3DateFilter === 'this_week') {
      const now = new Date();
      const day = now.getDay();
      const diffToMon = (day + 6) % 7;
      const monday = new Date(now);
      monday.setDate(now.getDate() - diffToMon);
      monday.setHours(0, 0, 0, 0);

      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const weekPoints: S3ChartPoint[] = [];
      const weekDates: string[] = [];

      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dayNum = String(d.getDate()).padStart(2, '0');
        const dateStr = `${y}-${m}-${dayNum}`;
        weekDates.push(dateStr);
        weekPoints.push({
          label: `${dayNames[i]} (${dayNum} ${MONTH_SHORT[d.getMonth()]})`,
          dateStr,
          profit: 0,
          expenses: 0,
          orderCount: 0,
          expenseCount: 0
        });
      }

      const startStr = weekDates[0];
      const endStr = weekDates[6];

      const matchingOrders = orders.filter((o) => {
        if (!o.createdAt) return false;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return false;
        const oDateStr = getDateStr(d);
        return oDateStr >= startStr && oDateStr <= endStr;
      });

      const matchingExpenses = expenses.filter((e) => {
        if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
        return e.dateStr >= startStr && e.dateStr <= endStr;
      });

      matchingOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const oDateStr = getDateStr(d);
        const idx = weekDates.indexOf(oDateStr);
        if (idx !== -1) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          weekPoints[idx].profit += p;
          weekPoints[idx].orderCount += 1;
        }
      });

      matchingExpenses.forEach((e) => {
        const idx = weekDates.indexOf(e.dateStr);
        if (idx !== -1) {
          weekPoints[idx].expenses += e.amount;
          weekPoints[idx].expenseCount += 1;
        }
      });

      weekPoints.forEach((pt) => {
        pt.profit = Math.round(pt.profit * 100) / 100;
        pt.expenses = Math.round(pt.expenses * 100) / 100;
      });

      return {
        mode: 'daily' as const,
        title: `This Week (${formatShortDate(startStr)} – ${formatShortDate(endStr)})`,
        points: weekPoints
      };
    }

    // 4. THIS MONTH FILTER (Current Month 1..daysInMonth)
    if (s3DateFilter === 'this_month') {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();

      const monthPoints: S3ChartPoint[] = [];
      for (let day = 1; day <= daysInMonth; day++) {
        monthPoints.push({
          label: `${day} ${MONTH_SHORT[m]}`,
          dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          profit: 0,
          expenses: 0,
          orderCount: 0,
          expenseCount: 0
        });
      }

      const matchingOrders = orders.filter((o) => {
        if (!o.createdAt) return false;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return false;
        return d.getFullYear() === y && d.getMonth() === m;
      });

      const matchingExpenses = expenses.filter((e) => {
        if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
        return e.year === y && e.month === m;
      });

      matchingOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const dayIdx = d.getDate() - 1;
        if (dayIdx >= 0 && dayIdx < daysInMonth) {
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          monthPoints[dayIdx].profit += p;
          monthPoints[dayIdx].orderCount += 1;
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
          monthPoints[dayIdx].expenses += e.amount;
          monthPoints[dayIdx].expenseCount += 1;
        }
      });

      monthPoints.forEach((pt) => {
        pt.profit = Math.round(pt.profit * 100) / 100;
        pt.expenses = Math.round(pt.expenses * 100) / 100;
      });

      return {
        mode: 'daily' as const,
        title: `This Month (${MONTH_NAMES[m]} ${y})`,
        points: monthPoints
      };
    }

    // 5. CUSTOM DATE RANGE (From - To)
    if (s3DateFilter === 'custom') {
      const f = s3FromDate || todayStr;
      const t = s3ToDate || todayStr;
      const startStr = f <= t ? f : t;
      const endStr = f <= t ? t : f;

      if (startStr === endStr) {
        // Single Day Selected -> Hourly breakdown
        const hourlyPoints: S3ChartPoint[] = hoursLabels.map((lbl) => ({
          label: lbl,
          dateStr: `${formatShortDate(startStr)}, ${lbl}`,
          profit: 0,
          expenses: 0,
          orderCount: 0,
          expenseCount: 0
        }));

        const matchingOrders = orders.filter((o) => {
          if (!o.createdAt) return false;
          const d = new Date(o.createdAt);
          if (isNaN(d.getTime())) return false;
          return getDateStr(d) === startStr;
        });

        const matchingExpenses = expenses.filter((e) => {
          if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
          return e.dateStr === startStr;
        });

        matchingOrders.forEach((o) => {
          const d = new Date(o.createdAt);
          const h = d.getHours();
          if (h >= 0 && h < 24) {
            const s = Number(o.totalAmount) || 0;
            const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
            hourlyPoints[h].profit += p;
            hourlyPoints[h].orderCount += 1;
          }
        });

        matchingExpenses.forEach((e) => {
          let h = 12;
          if (e.timestamp) {
            const ed = new Date(e.timestamp);
            if (!isNaN(ed.getTime()) && (String(e.timestamp).includes('T') || String(e.timestamp).includes(':'))) {
              h = ed.getHours();
            }
          }
          if (h >= 0 && h < 24) {
            hourlyPoints[h].expenses += e.amount;
            hourlyPoints[h].expenseCount += 1;
          }
        });

        hourlyPoints.forEach((pt) => {
          pt.profit = Math.round(pt.profit * 100) / 100;
          pt.expenses = Math.round(pt.expenses * 100) / 100;
        });

        return {
          mode: 'hourly' as const,
          title: `${formatShortDate(startStr)} (Hourly)`,
          points: hourlyPoints
        };
      } else {
        // Multi-day custom range
        const customPoints: S3ChartPoint[] = [];
        const customDateMap = new Map<string, number>();

        const startParts = startStr.split('-').map(Number);
        const endParts = endStr.split('-').map(Number);
        const startD = new Date(startParts[0], startParts[1] - 1, startParts[2]);
        const endD = new Date(endParts[0], endParts[1] - 1, endParts[2]);
        const cur = new Date(startD);
        let index = 0;

        while (cur <= endD && index < 366) {
          const y = cur.getFullYear();
          const m = cur.getMonth();
          const dayNum = String(cur.getDate()).padStart(2, '0');
          const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${dayNum}`;

          customDateMap.set(dateStr, index);
          customPoints.push({
            label: `${cur.getDate()} ${MONTH_SHORT[m]}`,
            dateStr,
            profit: 0,
            expenses: 0,
            orderCount: 0,
            expenseCount: 0
          });
          cur.setDate(cur.getDate() + 1);
          index++;
        }

        const matchingOrders = orders.filter((o) => {
          if (!o.createdAt) return false;
          const d = new Date(o.createdAt);
          if (isNaN(d.getTime())) return false;
          const oDateStr = getDateStr(d);
          return oDateStr >= startStr && oDateStr <= endStr;
        });

        const matchingExpenses = expenses.filter((e) => {
          if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
          return e.dateStr >= startStr && e.dateStr <= endStr;
        });

        matchingOrders.forEach((o) => {
          const d = new Date(o.createdAt);
          const oDateStr = getDateStr(d);
          const idx = customDateMap.get(oDateStr);
          if (idx !== undefined) {
            const s = Number(o.totalAmount) || 0;
            const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
            customPoints[idx].profit += p;
            customPoints[idx].orderCount += 1;
          }
        });

        matchingExpenses.forEach((e) => {
          const idx = customDateMap.get(e.dateStr);
          if (idx !== undefined) {
            customPoints[idx].expenses += e.amount;
            customPoints[idx].expenseCount += 1;
          }
        });

        customPoints.forEach((pt) => {
          pt.profit = Math.round(pt.profit * 100) / 100;
          pt.expenses = Math.round(pt.expenses * 100) / 100;
        });

        return {
          mode: 'daily' as const,
          title: `Custom Range (${formatShortDate(startStr)} – ${formatShortDate(endStr)})`,
          points: customPoints
        };
      }
    }

    // 6. ALL / YEAR & MONTH FILTER (Default behavior)
    const matchingOrders = orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;
      if (!matchesDayOfWeek(d, s3SelectedDay)) return false;
      if (s3SelectedYear !== 'ALL' && d.getFullYear() !== Number(s3SelectedYear)) return false;
      if (s3SelectedMonth !== 'ALL' && d.getMonth() !== Number(s3SelectedMonth)) return false;
      return true;
    });

    const matchingExpenses = expenses.filter((e) => {
      if (s3SelectedYear !== 'ALL' && String(e.year) !== s3SelectedYear) return false;
      if (s3SelectedMonth !== 'ALL' && String(e.month) !== s3SelectedMonth) return false;
      if (s3ExpenseType !== 'ALL' && e.sourceType !== s3ExpenseType) return false;
      if (e.dateStr) {
        const ed = new Date(e.dateStr.includes('T') ? e.dateStr : e.dateStr + 'T12:00:00');
        if (!isNaN(ed.getTime()) && !matchesDayOfWeek(ed, s3SelectedDay)) return false;
      }
      return true;
    });

    // 6a. Specific Year & Specific Month -> Day-by-Day (1..daysInMonth)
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

    // 6b. Specific Year & ALL Months -> Month-by-Month (Jan..Dec)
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

    // 6c. ALL Years selected -> Year-by-Year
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
  }, [
    orders,
    expenses,
    s3DateFilter,
    s3FromDate,
    s3ToDate,
    s3SelectedYear,
    s3SelectedMonth,
    s3SelectedDay,
    s3ExpenseType,
    s3AvailableYears,
    todayStr,
    yesterdayStr
  ]);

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

  const s3AnimationKey = `${s3DateFilter}-${s3FromDate}-${s3ToDate}-${s3SelectedYear}-${s3SelectedMonth}-${s3ExpenseType}-${s3LineMetricView}`;

  // =========================================================================
  // SECTION 4: PLATFORM WISE MULTI-CHANNEL AGGREGATION & TRAJECTORY PATHS
  // =========================================================================

  const PLATFORM_THEMES: Record<string, { stroke: string; gradStart: string; gradEnd: string; text: string; bg: string; border: string }> = {
    zomato: { stroke: '#ef4444', gradStart: '#ef444455', gradEnd: '#ef444400', text: 'text-red-400', bg: 'bg-red-500/15', border: 'border-red-500/30' },
    swiggy: { stroke: '#f97316', gradStart: '#f9731655', gradEnd: '#f9731600', text: 'text-orange-400', bg: 'bg-orange-500/15', border: 'border-orange-500/30' },
    ownly: { stroke: '#ec4899', gradStart: '#ec489955', gradEnd: '#ec489900', text: 'text-pink-400', bg: 'bg-pink-500/15', border: 'border-pink-500/30' },
    offline: { stroke: '#facc15', gradStart: '#facc1555', gradEnd: '#facc1500', text: 'text-yellow-400', bg: 'bg-yellow-500/15', border: 'border-yellow-500/30' },
    direct: { stroke: '#facc15', gradStart: '#facc1555', gradEnd: '#facc1500', text: 'text-yellow-400', bg: 'bg-yellow-500/15', border: 'border-yellow-500/30' },
    walkin: { stroke: '#facc15', gradStart: '#facc1555', gradEnd: '#facc1500', text: 'text-yellow-400', bg: 'bg-yellow-500/15', border: 'border-yellow-500/30' }
  };

  const FALLBACK_PLATFORM_THEMES = [
    { stroke: '#06b6d4', gradStart: '#06b6d455', gradEnd: '#06b6d400', text: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/30' },
    { stroke: '#a855f7', gradStart: '#a855f755', gradEnd: '#a855f700', text: 'text-purple-400', bg: 'bg-purple-500/15', border: 'border-purple-500/30' },
    { stroke: '#84cc16', gradStart: '#84cc1655', gradEnd: '#84cc1600', text: 'text-lime-400', bg: 'bg-lime-500/15', border: 'border-lime-500/30' },
    { stroke: '#14b8a6', gradStart: '#14b8a655', gradEnd: '#14b8a600', text: 'text-teal-400', bg: 'bg-teal-500/15', border: 'border-teal-500/30' },
    { stroke: '#3b82f6', gradStart: '#3b82f655', gradEnd: '#3b82f600', text: 'text-blue-400', bg: 'bg-blue-500/15', border: 'border-blue-500/30' }
  ];

  const PLATFORM_ORDER_PRIORITY: Record<string, number> = {
    offline: 1,
    direct: 1,
    walkin: 1,
    ownly: 2,
    swiggy: 3,
    zomato: 4
  };

  const getPlatformPriority = (name: string): number => {
    const key = (name || '').toLowerCase().replace(/[^a-z]/g, '');
    return PLATFORM_ORDER_PRIORITY[key] ?? 10;
  };

  const getPlatformTheme = (name: string, index: number) => {
    const key = (name || '').toLowerCase().replace(/[^a-z]/g, '');
    if (PLATFORM_THEMES[key]) return PLATFORM_THEMES[key];
    return FALLBACK_PLATFORM_THEMES[index % FALLBACK_PLATFORM_THEMES.length];
  };

  const s4AvailableYears = availableYears;
  const s4AvailableMonths = useMemo(() => {
    const mSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (s4SelectedYear === 'ALL' || d.getFullYear() === Number(s4SelectedYear)) {
            mSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(mSet).sort((a, b) => a - b);
  }, [orders, s4SelectedYear]);

  useEffect(() => {
    if (s4AvailableYears.length > 0 && s4SelectedYear === 'ALL') {
      setS4SelectedYear(String(s4AvailableYears[0]));
    }
  }, [s4AvailableYears]);

  const toggleS4Platform = (plat: string) => {
    setS4ActivePlatforms((prev) => {
      // If all channels are currently active, clicking one isolates it (selects only this one)
      if (prev.size === availablePlatforms.length) {
        return new Set([plat]);
      }
      const next = new Set(prev);
      if (next.has(plat)) {
        // If it's the only one active, clicking it again resets to all
        if (next.size === 1) {
          return new Set(availablePlatforms);
        }
        next.delete(plat);
      } else {
        next.add(plat);
      }
      return next;
    });
  };

  const selectAllS4Platforms = () => {
    setS4ActivePlatforms(new Set(availablePlatforms));
  };

  interface S4ChartPoint {
    label: string;
    dateStr: string;
    platformValues: Record<string, { orders: number; sales: number; profit: number }>;
    totalOrders: number;
    totalSales: number;
    totalProfit: number;
  }

  // Section 4 multi-platform line graph data aggregation
  const s4LineChartData = useMemo(() => {
    const getDateStr = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const formatShortDate = (dStr: string) => {
      if (!dStr) return '';
      const parts = dStr.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        return `${d} ${MONTH_SHORT[m]} ${y}`;
      }
      return dStr;
    };

    const initPlatValues = () => {
      const map: Record<string, { orders: number; sales: number; profit: number }> = {};
      availablePlatforms.forEach((p) => {
        map[p] = { orders: 0, sales: 0, profit: 0 };
      });
      return map;
    };

    const hoursLabels = [
      '12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM',
      '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM',
      '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM',
      '6 PM', '7 PM', '8 PM', '9 PM', '10 PM', '11 PM'
    ];

    // 1. TODAY FILTER (Hourly breakdown 12 AM - 11 PM)
    if (s4DateFilter === 'today') {
      const points: S4ChartPoint[] = hoursLabels.map((lbl) => ({
        label: lbl,
        dateStr: `Today, ${lbl}`,
        platformValues: initPlatValues(),
        totalOrders: 0,
        totalSales: 0,
        totalProfit: 0
      }));

      orders.forEach((o) => {
        if (!o.createdAt) return;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return;
        if (getDateStr(d) !== todayStr) return;

        const h = d.getHours();
        if (h >= 0 && h < 24) {
          const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
          if (!points[h].platformValues[plat]) {
            points[h].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
          }
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          points[h].platformValues[plat].orders += 1;
          points[h].platformValues[plat].sales += s;
          points[h].platformValues[plat].profit += p;
          points[h].totalOrders += 1;
          points[h].totalSales += s;
          points[h].totalProfit += p;
        }
      });

      return {
        title: `Platform Trajectory • Today (${formatShortDate(todayStr)})`,
        points
      };
    }

    // 2. YESTERDAY FILTER
    if (s4DateFilter === 'yesterday') {
      const points: S4ChartPoint[] = hoursLabels.map((lbl) => ({
        label: lbl,
        dateStr: `Yesterday, ${lbl}`,
        platformValues: initPlatValues(),
        totalOrders: 0,
        totalSales: 0,
        totalProfit: 0
      }));

      orders.forEach((o) => {
        if (!o.createdAt) return;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return;
        if (getDateStr(d) !== yesterdayStr) return;

        const h = d.getHours();
        if (h >= 0 && h < 24) {
          const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
          if (!points[h].platformValues[plat]) {
            points[h].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
          }
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          points[h].platformValues[plat].orders += 1;
          points[h].platformValues[plat].sales += s;
          points[h].platformValues[plat].profit += p;
          points[h].totalOrders += 1;
          points[h].totalSales += s;
          points[h].totalProfit += p;
        }
      });

      return {
        title: `Platform Trajectory • Yesterday (${formatShortDate(yesterdayStr)})`,
        points
      };
    }

    // 3. THIS WEEK FILTER (Monday to Sunday)
    if (s4DateFilter === 'this_week') {
      const now = new Date();
      const day = now.getDay();
      const diffToMon = (day + 6) % 7;
      const monday = new Date(now);
      monday.setDate(now.getDate() - diffToMon);
      monday.setHours(0, 0, 0, 0);

      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const points: S4ChartPoint[] = [];
      const weekDates: string[] = [];

      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dayNum = String(d.getDate()).padStart(2, '0');
        const dateStr = `${y}-${m}-${dayNum}`;
        weekDates.push(dateStr);
        points.push({
          label: `${dayNames[i]} (${dayNum} ${MONTH_SHORT[d.getMonth()]})`,
          dateStr,
          platformValues: initPlatValues(),
          totalOrders: 0,
          totalSales: 0,
          totalProfit: 0
        });
      }

      const startStr = weekDates[0];
      const endStr = weekDates[6];

      orders.forEach((o) => {
        if (!o.createdAt) return;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return;
        const oDateStr = getDateStr(d);
        if (oDateStr < startStr || oDateStr > endStr) return;

        const idx = weekDates.indexOf(oDateStr);
        if (idx !== -1) {
          const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
          if (!points[idx].platformValues[plat]) {
            points[idx].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
          }
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          points[idx].platformValues[plat].orders += 1;
          points[idx].platformValues[plat].sales += s;
          points[idx].platformValues[plat].profit += p;
          points[idx].totalOrders += 1;
          points[idx].totalSales += s;
          points[idx].totalProfit += p;
        }
      });

      return {
        title: `Platform Trajectory • This Week (${formatShortDate(startStr)} – ${formatShortDate(endStr)})`,
        points
      };
    }

    // 4. THIS MONTH FILTER (1..daysInMonth)
    if (s4DateFilter === 'this_month') {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();

      const points: S4ChartPoint[] = [];
      for (let day = 1; day <= daysInMonth; day++) {
        points.push({
          label: `${day} ${MONTH_SHORT[m]}`,
          dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          platformValues: initPlatValues(),
          totalOrders: 0,
          totalSales: 0,
          totalProfit: 0
        });
      }

      orders.forEach((o) => {
        if (!o.createdAt) return;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return;
        if (d.getFullYear() !== y || d.getMonth() !== m) return;
        if (!matchesDayOfWeek(d, s4SelectedDay)) return;

        const dayIdx = d.getDate() - 1;
        if (dayIdx >= 0 && dayIdx < daysInMonth) {
          const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
          if (!points[dayIdx].platformValues[plat]) {
            points[dayIdx].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
          }
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          points[dayIdx].platformValues[plat].orders += 1;
          points[dayIdx].platformValues[plat].sales += s;
          points[dayIdx].platformValues[plat].profit += p;
          points[dayIdx].totalOrders += 1;
          points[dayIdx].totalSales += s;
          points[dayIdx].totalProfit += p;
        }
      });

      return {
        title: `Platform Trajectory • This Month (${MONTH_NAMES[m]} ${y})`,
        points
      };
    }

    // 5. CUSTOM DATE RANGE
    if (s4DateFilter === 'custom') {
      const f = s4FromDate || todayStr;
      const t = s4ToDate || todayStr;
      const startStr = f <= t ? f : t;
      const endStr = f <= t ? t : f;

      if (startStr === endStr) {
        // Single Day Selected -> Hourly breakdown
        const points: S4ChartPoint[] = hoursLabels.map((lbl) => ({
          label: lbl,
          dateStr: `${formatShortDate(startStr)}, ${lbl}`,
          platformValues: initPlatValues(),
          totalOrders: 0,
          totalSales: 0,
          totalProfit: 0
        }));

        orders.forEach((o) => {
          if (!o.createdAt) return;
          const d = new Date(o.createdAt);
          if (isNaN(d.getTime())) return;
          if (getDateStr(d) !== startStr) return;

          const h = d.getHours();
          if (h >= 0 && h < 24) {
            const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
            if (!points[h].platformValues[plat]) {
              points[h].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
            }
            const s = Number(o.totalAmount) || 0;
            const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
            points[h].platformValues[plat].orders += 1;
            points[h].platformValues[plat].sales += s;
            points[h].platformValues[plat].profit += p;
            points[h].totalOrders += 1;
            points[h].totalSales += s;
            points[h].totalProfit += p;
          }
        });

        return {
          title: `Platform Trajectory • ${formatShortDate(startStr)} (Hourly)`,
          points
        };
      } else {
        const points: S4ChartPoint[] = [];
        const dateMap = new Map<string, number>();

        const startParts = startStr.split('-').map(Number);
        const endParts = endStr.split('-').map(Number);
        const startD = new Date(startParts[0], startParts[1] - 1, startParts[2]);
        const endD = new Date(endParts[0], endParts[1] - 1, endParts[2]);
        const cur = new Date(startD);
        let index = 0;

        while (cur <= endD && index < 366) {
          const y = cur.getFullYear();
          const m = cur.getMonth();
          const dayNum = String(cur.getDate()).padStart(2, '0');
          const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${dayNum}`;

          dateMap.set(dateStr, index);
          points.push({
            label: `${cur.getDate()} ${MONTH_SHORT[m]}`,
            dateStr,
            platformValues: initPlatValues(),
            totalOrders: 0,
            totalSales: 0,
            totalProfit: 0
          });
          cur.setDate(cur.getDate() + 1);
          index++;
        }

        orders.forEach((o) => {
          if (!o.createdAt) return;
          const d = new Date(o.createdAt);
          if (isNaN(d.getTime())) return;
          const oDateStr = getDateStr(d);
          if (oDateStr < startStr || oDateStr > endStr) return;

          const idx = dateMap.get(oDateStr);
          if (idx !== undefined) {
            const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
            if (!points[idx].platformValues[plat]) {
              points[idx].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
            }
            const s = Number(o.totalAmount) || 0;
            const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
            points[idx].platformValues[plat].orders += 1;
            points[idx].platformValues[plat].sales += s;
            points[idx].platformValues[plat].profit += p;
            points[idx].totalOrders += 1;
            points[idx].totalSales += s;
            points[idx].totalProfit += p;
          }
        });

        return {
          title: `Platform Trajectory • ${formatShortDate(startStr)} – ${formatShortDate(endStr)}`,
          points
        };
      }
    }

    // 6. ALL / YEAR & MONTH FILTER (Default)
    if (s4SelectedYear !== 'ALL' && s4SelectedMonth !== 'ALL') {
      const y = Number(s4SelectedYear);
      const m = Number(s4SelectedMonth);
      const daysInMonth = new Date(y, m + 1, 0).getDate();

      const points: S4ChartPoint[] = [];
      for (let day = 1; day <= daysInMonth; day++) {
        points.push({
          label: `${day} ${MONTH_SHORT[m]}`,
          dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          platformValues: initPlatValues(),
          totalOrders: 0,
          totalSales: 0,
          totalProfit: 0
        });
      }

      orders.forEach((o) => {
        if (!o.createdAt) return;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return;
        if (d.getFullYear() !== y || d.getMonth() !== m) return;
        if (!matchesDayOfWeek(d, s4SelectedDay)) return;

        const dayIdx = d.getDate() - 1;
        if (dayIdx >= 0 && dayIdx < daysInMonth) {
          const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
          if (!points[dayIdx].platformValues[plat]) {
            points[dayIdx].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
          }
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          points[dayIdx].platformValues[plat].orders += 1;
          points[dayIdx].platformValues[plat].sales += s;
          points[dayIdx].platformValues[plat].profit += p;
          points[dayIdx].totalOrders += 1;
          points[dayIdx].totalSales += s;
          points[dayIdx].totalProfit += p;
        }
      });

      return {
        title: `Platform Trajectory • ${MONTH_NAMES[m]} ${y}`,
        points
      };
    }

    if (s4SelectedYear !== 'ALL' && s4SelectedMonth === 'ALL') {
      const y = Number(s4SelectedYear);
      const points: S4ChartPoint[] = MONTH_SHORT.map((mName) => ({
        label: mName,
        dateStr: `${mName} ${y}`,
        platformValues: initPlatValues(),
        totalOrders: 0,
        totalSales: 0,
        totalProfit: 0
      }));

      orders.forEach((o) => {
        if (!o.createdAt) return;
        const d = new Date(o.createdAt);
        if (isNaN(d.getTime())) return;
        if (d.getFullYear() !== y) return;
        if (!matchesDayOfWeek(d, s4SelectedDay)) return;

        const mIdx = d.getMonth();
        if (mIdx >= 0 && mIdx < 12) {
          const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
          if (!points[mIdx].platformValues[plat]) {
            points[mIdx].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
          }
          const s = Number(o.totalAmount) || 0;
          const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
          points[mIdx].platformValues[plat].orders += 1;
          points[mIdx].platformValues[plat].sales += s;
          points[mIdx].platformValues[plat].profit += p;
          points[mIdx].totalOrders += 1;
          points[mIdx].totalSales += s;
          points[mIdx].totalProfit += p;
        }
      });

      return {
        title: `Platform Trajectory • Year ${y}`,
        points
      };
    }

    // ALL Years
    const sortedYears = [...s4AvailableYears].sort((a, b) => a - b);
    const points: S4ChartPoint[] = sortedYears.map((yr) => ({
      label: String(yr),
      dateStr: `Year ${yr}`,
      platformValues: initPlatValues(),
      totalOrders: 0,
      totalSales: 0,
      totalProfit: 0
    }));

    orders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return;
      if (!matchesDayOfWeek(d, s4SelectedDay)) return;
      const yr = d.getFullYear();
      const idx = sortedYears.indexOf(yr);
      if (idx !== -1) {
        const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
        if (!points[idx].platformValues[plat]) {
          points[idx].platformValues[plat] = { orders: 0, sales: 0, profit: 0 };
        }
        const s = Number(o.totalAmount) || 0;
        const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
        points[idx].platformValues[plat].orders += 1;
        points[idx].platformValues[plat].sales += s;
        points[idx].platformValues[plat].profit += p;
        points[idx].totalOrders += 1;
        points[idx].totalSales += s;
        points[idx].totalProfit += p;
      }
    });

    return {
      title: 'Historical Multi-Year Platform Trajectory',
      points
    };
  }, [
    orders,
    availablePlatforms,
    s4DateFilter,
    s4FromDate,
    s4ToDate,
    s4SelectedYear,
    s4SelectedMonth,
    s4SelectedDay,
    s4AvailableYears,
    todayStr,
    yesterdayStr
  ]);

  // Section 4 KPI Totals & Platform Share breakdown
  // Section 4 KPI Totals & Platform Share breakdown (dynamically filters with active platforms)
  const s4Totals = useMemo(() => {
    let totalOrders = 0;
    let totalSales = 0;
    let totalProfit = 0;
    const platformStats: Record<string, { orders: number; sales: number; profit: number }> = {};

    availablePlatforms.forEach((p) => {
      platformStats[p] = { orders: 0, sales: 0, profit: 0 };
    });

    s4LineChartData.points.forEach((pt) => {
      Object.entries(pt.platformValues).forEach(([plat, val]) => {
        if (!platformStats[plat]) platformStats[plat] = { orders: 0, sales: 0, profit: 0 };
        platformStats[plat].orders += val.orders;
        platformStats[plat].sales += val.sales;
        platformStats[plat].profit += val.profit;

        if (s4ActivePlatforms.has(plat)) {
          totalOrders += val.orders;
          totalSales += val.sales;
          totalProfit += val.profit;
        }
      });
    });

    let topPlat = '';
    let topOrders = -1;
    Object.entries(platformStats).forEach(([plat, val]) => {
      if (s4ActivePlatforms.has(plat) && val.orders > topOrders) {
        topOrders = val.orders;
        topPlat = plat;
      }
    });

    const topSharePct = totalOrders > 0 ? Math.round((topOrders / totalOrders) * 100) : 0;

    return {
      totalOrders,
      totalSales: Math.round(totalSales * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      topPlatform: topPlat || 'None',
      topPlatformOrders: topOrders > 0 ? topOrders : 0,
      topPlatformShare: topSharePct,
      platformStats
    };
  }, [s4LineChartData, availablePlatforms, s4ActivePlatforms]);

  // Section 4 Platform Ordering (Offline -> Ownly -> Swiggy -> Zomato)
  const orderedPlatforms = useMemo(() => {
    return [...availablePlatforms].sort((a, b) => {
      const pa = getPlatformPriority(a);
      const pb = getPlatformPriority(b);
      if (pa !== pb) return pa - pb;
      return a.localeCompare(b);
    });
  }, [availablePlatforms]);

  // Section 4 Stacked Column Chart Points
  const s4Points = s4LineChartData.points;

  // Dynamic Trajectory Chart Title
  const s4ChartDisplayTitle = useMemo(() => {
    const raw = s4LineChartData.title || '';
    return raw.replace(/•/g, '·').replace(/Platform Trajectory\s*·\s*/, 'Platform Trajectory · ');
  }, [s4LineChartData.title]);

  // Max value for Stacked Column Y-axis depending on active metric (orders, sales, profit) & active platforms
  const s4MaxVal = useMemo(() => {
    let max = 0;
    s4Points.forEach((pt) => {
      let dayTotal = 0;
      orderedPlatforms.forEach((plat) => {
        if (s4ActivePlatforms.has(plat)) {
          const val = pt.platformValues[plat];
          dayTotal +=
            s4Metric === 'orders'
              ? val?.orders || 0
              : s4Metric === 'sales'
              ? val?.sales || 0
              : val?.profit || 0;
        }
      });
      if (dayTotal > max) max = dayTotal;
    });

    if (s4Metric === 'orders') {
      if (max === 0) return 5;
      const raw = max * 1.15;
      if (raw <= 5) return 5;
      if (raw <= 10) return 10;
      if (raw <= 20) return 20;
      if (raw <= 50) return Math.ceil(raw / 10) * 10;
      if (raw <= 100) return Math.ceil(raw / 20) * 20;
      return Math.ceil(raw / 50) * 50;
    }

    if (max === 0) return s4Metric === 'sales' ? 1000 : 500;
    const raw = max * 1.15;
    const magnitude = Math.pow(10, Math.max(Math.floor(Math.log10(raw)), 1));
    return Math.ceil(raw / (magnitude / 2)) * (magnitude / 2);
  }, [s4Points, orderedPlatforms, s4ActivePlatforms, s4Metric]);

  // Section 4 "Platform Performance" Horizontal Bar Breakdown
  const sortedPlatforms = useMemo(() => {
    return availablePlatforms
      .filter((plat) => s4ActivePlatforms.has(plat))
      .map((plat) => {
        const stat = s4Totals.platformStats[plat] || { orders: 0, sales: 0, profit: 0 };
        const val =
          s4Metric === 'orders'
            ? stat.orders
            : s4Metric === 'sales'
            ? stat.sales
            : stat.profit;
        return {
          plat,
          stat,
          val,
          theme: getPlatformTheme(plat, 0)
        };
      })
      .sort((a, b) => b.val - a.val);
  }, [availablePlatforms, s4ActivePlatforms, s4Totals.platformStats, s4Metric]);

  const maxPerfVal = useMemo(() => {
    let max = 0;
    sortedPlatforms.forEach((p) => {
      if (p.val > max) max = p.val;
    });
    return max > 0 ? max : 1;
  }, [sortedPlatforms]);

  const s4AnimationKey = `${s4DateFilter}-${s4FromDate}-${s4ToDate}-${s4SelectedYear}-${s4SelectedMonth}-${s4Metric}-${Array.from(s4ActivePlatforms).sort().join(',')}`;

  // =========================================================================
  // MINUTE REPORT: 60-MINUTE INFLUX & ANALOG CLOCK VISUALIZATION
  // =========================================================================

  const minAvailableYears = availableYears;
  const minAvailableMonths = useMemo(() => {
    const monthSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (minSelectedYear === 'ALL' || d.getFullYear() === Number(minSelectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(monthSet).sort((a, b) => a - b);
  }, [orders, minSelectedYear]);

  const minMatchingOrders = useMemo(() => {
    const getDateStr = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const now = new Date();
    return orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;

      // Filter Platform if selected
      if (minSelectedPlatform !== 'ALL') {
        const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
        if (plat.toLowerCase() !== minSelectedPlatform.toLowerCase()) return false;
      }

      // Filter Day of Week if selected (All Days, Weekdays, Weekends, Monday..Sunday)
      if (minSelectedDay !== 'ALL') {
        const dayOfWeek = d.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
        if (minSelectedDay === 'weekdays') {
          if (dayOfWeek < 1 || dayOfWeek > 5) return false;
        } else if (minSelectedDay === 'weekends') {
          if (dayOfWeek !== 0 && dayOfWeek !== 6) return false;
        } else if (minSelectedDay === 'monday') {
          if (dayOfWeek !== 1) return false;
        } else if (minSelectedDay === 'tuesday') {
          if (dayOfWeek !== 2) return false;
        } else if (minSelectedDay === 'wednesday') {
          if (dayOfWeek !== 3) return false;
        } else if (minSelectedDay === 'thursday') {
          if (dayOfWeek !== 4) return false;
        } else if (minSelectedDay === 'friday') {
          if (dayOfWeek !== 5) return false;
        } else if (minSelectedDay === 'saturday') {
          if (dayOfWeek !== 6) return false;
        } else if (minSelectedDay === 'sunday') {
          if (dayOfWeek !== 0) return false;
        }
      }

      const oDateStr = getDateStr(d);

      if (minDateFilter === 'today') {
        return oDateStr === todayStr;
      }
      if (minDateFilter === 'yesterday') {
        return oDateStr === yesterdayStr;
      }
      if (minDateFilter === 'this_week') {
        const day = now.getDay();
        const diffToMon = (day + 6) % 7;
        const monday = new Date(now);
        monday.setDate(now.getDate() - diffToMon);
        const monStr = getDateStr(monday);
        const sunDate = new Date(monday);
        sunDate.setDate(monday.getDate() + 6);
        const sunStr = getDateStr(sunDate);
        return oDateStr >= monStr && oDateStr <= sunStr;
      }
      if (minDateFilter === 'this_month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (minDateFilter === 'custom') {
        const f = minFromDate || todayStr;
        const t = minToDate || todayStr;
        const start = f <= t ? f : t;
        const end = f <= t ? t : f;
        return oDateStr >= start && oDateStr <= end;
      }

      // 'all' filter with Year and Month dropdowns
      if (minSelectedYear !== 'ALL' && d.getFullYear() !== Number(minSelectedYear)) {
        return false;
      }
      if (minSelectedMonth !== 'ALL' && d.getMonth() !== Number(minSelectedMonth)) {
        return false;
      }

      return true;
    });
  }, [orders, minDateFilter, minFromDate, minToDate, minSelectedYear, minSelectedMonth, minSelectedDay, minSelectedPlatform, todayStr, yesterdayStr]);

  interface MinuteStat {
    minute: number; // 0 to 59
    minuteLabel: string; // ':00' to ':59'
    orderCount: number;
    sales: number;
    profit: number;
    val: number;
    pctOfTotal: number;
  }

  const minuteReportData = useMemo(() => {
    const minutes: MinuteStat[] = Array.from({ length: 60 }, (_, i) => ({
      minute: i,
      minuteLabel: `:${String(i).padStart(2, '0')}`,
      orderCount: 0,
      sales: 0,
      profit: 0,
      val: 0,
      pctOfTotal: 0
    }));

    const hourCounts: number[] = Array.from({ length: 24 }, () => 0);

    let totalOrders = 0;
    let totalSales = 0;
    let totalProfit = 0;

    minMatchingOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const m = d.getMinutes();
      const h = d.getHours();
      if (m >= 0 && m < 60) {
        minutes[m].orderCount += 1;
        const s = typeof o.totalAmount === 'number' ? o.totalAmount : parseFloat(o.totalAmount) || 0;
        const p = evalOrderCosts(o).netProfit;
        minutes[m].sales += s;
        minutes[m].profit += p;
        totalOrders += 1;
        totalSales += s;
        totalProfit += p;
      }
      if (h >= 0 && h < 24) {
        hourCounts[h] += 1;
      }
    });

    let maxVal = 0;
    minutes.forEach((item) => {
      item.sales = Math.round(item.sales * 100) / 100;
      item.profit = Math.round(item.profit * 100) / 100;
      const metricVal = minMetric === 'orders' ? item.orderCount : minMetric === 'sales' ? item.sales : item.profit;
      item.val = metricVal;
      if (metricVal > maxVal) {
        maxVal = metricVal;
      }
      const denom = minMetric === 'orders' ? totalOrders : minMetric === 'sales' ? totalSales : totalProfit;
      item.pctOfTotal = denom > 0 ? Math.round((metricVal / denom) * 1000) / 10 : 0;
    });

    let peakMin = minutes[0];
    minutes.forEach((m) => {
      if (m.val > peakMin.val) {
        peakMin = m;
      }
    });

    let peakHour = 12;
    let maxHourCount = -1;
    hourCounts.forEach((cnt, hr) => {
      if (cnt > maxHourCount) {
        maxHourCount = cnt;
        peakHour = hr;
      }
    });

    const topMinutes = [...minutes]
      .filter((m) => m.val > 0)
      .sort((a, b) => b.val - a.val)
      .slice(0, 5);

    const calcQuarter = (label: string, timeRange: string, items: MinuteStat[]) => {
      const oCount = items.reduce((sum, item) => sum + item.orderCount, 0);
      const sSum = Math.round(items.reduce((sum, item) => sum + item.sales, 0) * 100) / 100;
      const pSum = Math.round(items.reduce((sum, item) => sum + item.profit, 0) * 100) / 100;
      const metricSum = minMetric === 'orders' ? oCount : minMetric === 'sales' ? sSum : pSum;
      const denom = minMetric === 'orders' ? totalOrders : minMetric === 'sales' ? totalSales : totalProfit;
      const pct = denom > 0 ? Math.round((metricSum / denom) * 1000) / 10 : 0;
      return { label, timeRange, orderCount: oCount, sales: sSum, profit: pSum, metricSum, pct };
    };

    const quarters = [
      calcQuarter('Q1', ':00 – :14', minutes.slice(0, 15)),
      calcQuarter('Q2', ':15 – :29', minutes.slice(15, 30)),
      calcQuarter('Q3', ':30 – :44', minutes.slice(30, 45)),
      calcQuarter('Q4', ':45 – :59', minutes.slice(45, 60))
    ];

    let peakQuarter = quarters[0];
    quarters.forEach((q) => {
      if (q.metricSum > peakQuarter.metricSum) {
        peakQuarter = q;
      }
    });

    const activeMinutesCount = minutes.filter((m) => m.orderCount > 0).length;
    const avgOrdersActiveMinute = activeMinutesCount > 0 ? Math.round((totalOrders / activeMinutesCount) * 10) / 10 : 0;

    return {
      minutes,
      totalOrders,
      totalSales: Math.round(totalSales * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      maxVal: maxVal > 0 ? maxVal : 1,
      peakMinute: peakMin,
      peakHour,
      topMinutes,
      quarters,
      peakQuarter,
      activeMinutesCount,
      avgOrdersActiveMinute
    };
  }, [minMatchingOrders, minMetric]);

  const minActiveMinuteData = useMemo(() => {
    const targetMin = minHoverMinute !== null 
      ? minHoverMinute 
      : minActiveMinute !== null 
      ? minActiveMinute 
      : minuteReportData.peakMinute.minute;
    return minuteReportData.minutes[targetMin] || minuteReportData.minutes[0];
  }, [minHoverMinute, minActiveMinute, minuteReportData]);

  // =========================================================================
  // SECTION 5: 24-HOUR HOURLY ORDER INTELLIGENCE & FREE HOUR DETECTION
  // =========================================================================

  const s5AvailableYears = availableYears;
  const s5AvailableMonths = useMemo(() => {
    const monthSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (s5SelectedYear === 'ALL' || d.getFullYear() === Number(s5SelectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(monthSet).sort((a, b) => a - b);
  }, [orders, s5SelectedYear]);

  const s5MatchingOrders = useMemo(() => {
    const getDateStr = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const now = new Date();
    return orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;

      // Filter Platform if selected
      if (s5SelectedPlatform !== 'ALL') {
        const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
        if (plat.toLowerCase() !== s5SelectedPlatform.toLowerCase()) return false;
      }

      // Filter Day of Week
      if (!matchesDayOfWeek(d, s5SelectedDay)) {
        return false;
      }

      const oDateStr = getDateStr(d);

      if (s5DateFilter === 'today') {
        return oDateStr === todayStr;
      }
      if (s5DateFilter === 'yesterday') {
        return oDateStr === yesterdayStr;
      }
      if (s5DateFilter === 'this_week') {
        const day = now.getDay();
        const diffToMon = (day + 6) % 7;
        const monday = new Date(now);
        monday.setDate(now.getDate() - diffToMon);
        const monStr = getDateStr(monday);
        const sunDate = new Date(monday);
        sunDate.setDate(monday.getDate() + 6);
        const sunStr = getDateStr(sunDate);
        return oDateStr >= monStr && oDateStr <= sunStr;
      }
      if (s5DateFilter === 'this_month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (s5DateFilter === 'custom') {
        const f = s5FromDate || todayStr;
        const t = s5ToDate || todayStr;
        const start = f <= t ? f : t;
        const end = f <= t ? t : f;
        return oDateStr >= start && oDateStr <= end;
      }
      // 'all' filter with Year and Month dropdowns
      if (s5SelectedYear !== 'ALL' && d.getFullYear() !== Number(s5SelectedYear)) {
        return false;
      }
      if (s5SelectedMonth !== 'ALL' && d.getMonth() !== Number(s5SelectedMonth)) {
        return false;
      }
      return true;
    });
  }, [orders, s5DateFilter, s5FromDate, s5ToDate, s5SelectedPlatform, s5SelectedYear, s5SelectedMonth, s5SelectedDay, todayStr, yesterdayStr]);

  const s5HourLabels = [
    '12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM',
    '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM',
    '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM',
    '6 PM', '7 PM', '8 PM', '9 PM', '10 PM', '11 PM'
  ];

  interface S5HourStat {
    hour: number;
    label: string;
    rangeLabel: string;
    orderCount: number;
    sales: number;
    profit: number;
    isPeak: boolean;
    isFree: boolean;
    platformBreakdown: Record<string, { count: number; sales: number; profit: number }>;
  }

  const s5HourlyData = useMemo(() => {
    const hours: S5HourStat[] = [];
    for (let h = 0; h < 24; h++) {
      const nextH = (h + 1) % 24;
      hours.push({
        hour: h,
        label: s5HourLabels[h],
        rangeLabel: `${s5HourLabels[h]} – ${s5HourLabels[nextH]}`,
        orderCount: 0,
        sales: 0,
        profit: 0,
        isPeak: false,
        isFree: false,
        platformBreakdown: {}
      });
    }

    let totalOrders = 0;
    let totalSales = 0;
    let totalProfit = 0;

    s5MatchingOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const h = d.getHours();
      if (h >= 0 && h < 24) {
        hours[h].orderCount += 1;
        const s = Number(o.totalAmount) || 0;
        const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);
        hours[h].sales += s;
        hours[h].profit += p;
        totalOrders += 1;
        totalSales += s;
        totalProfit += p;

        const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
        if (!hours[h].platformBreakdown[plat]) {
          hours[h].platformBreakdown[plat] = { count: 0, sales: 0, profit: 0 };
        }
        hours[h].platformBreakdown[plat].count += 1;
        hours[h].platformBreakdown[plat].sales += s;
        hours[h].platformBreakdown[plat].profit += p;
      }
    });

    const getMetricVal = (h: { orderCount: number; sales: number; profit: number }) => {
      return s5Metric === 'orders' ? h.orderCount : s5Metric === 'sales' ? h.sales : h.profit;
    };

    let peakMetricMax = -1;
    let peakHourIndex = -1;

    hours.forEach((h, idx) => {
      const val = getMetricVal(h);
      if (val > peakMetricMax) {
        peakMetricMax = val;
        peakHourIndex = idx;
      }
    });

    const peakThreshold = peakMetricMax > 1 ? Math.max(Math.round(peakMetricMax * 0.7), 1) : 1;

    const freeHourIndices: number[] = [];
    const peakHourIndices: number[] = [];
    const activeHourIndices: number[] = [];

    hours.forEach((h, idx) => {
      const val = getMetricVal(h);
      if (val === 0 || h.orderCount === 0) {
        h.isFree = true;
        freeHourIndices.push(idx);
      } else {
        h.isFree = false;
        activeHourIndices.push(idx);
        if (peakMetricMax > 0 && val >= peakThreshold) {
          h.isPeak = true;
          peakHourIndices.push(idx);
        }
      }
    });

    const formatRangeList = (indices: number[]) => {
      if (!indices.length) return 'None';
      const ranges: string[] = [];
      let start = indices[0];
      let prev = indices[0];

      for (let i = 1; i < indices.length; i++) {
        if (indices[i] === prev + 1) {
          prev = indices[i];
        } else {
          ranges.push(`${s5HourLabels[start]} – ${s5HourLabels[(prev + 1) % 24]}`);
          start = indices[i];
          prev = indices[i];
        }
      }
      ranges.push(`${s5HourLabels[start]} – ${s5HourLabels[(prev + 1) % 24]}`);
      return ranges.join(', ');
    };

    const freeHoursFormatted = formatRangeList(freeHourIndices);
    const activeHoursFormatted = formatRangeList(activeHourIndices);
    const peakHoursFormatted = formatRangeList(peakHourIndices);
    const activeHoursCount = activeHourIndices.length;
    const avgOrdersActiveHour = activeHoursCount > 0 ? (totalOrders / activeHoursCount).toFixed(1) : '0';

    return {
      hours,
      totalOrders,
      totalSales: Math.round(totalSales * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      maxMetricVal: peakMetricMax > 0 ? peakMetricMax : 5,
      maxOrdersInHour: peakMetricMax > 0 ? peakMetricMax : 5,
      peakHour: peakHourIndex !== -1 && peakMetricMax > 0 ? hours[peakHourIndex] : null,
      peakHourIndices,
      peakHoursFormatted,
      freeHourIndices,
      freeHoursFormatted,
      freeHoursCount: freeHourIndices.length,
      activeHourIndices,
      activeHoursFormatted,
      activeHoursCount,
      avgOrdersActiveHour
    };
  }, [s5MatchingOrders, s5HourLabels, s5Metric]);

  const s5AnimationKey = `${s5DateFilter}-${s5FromDate}-${s5ToDate}-${s5SelectedPlatform}-${s5ViewMode}-${s5Metric}`;

  // =========================================================================
  // SECTION 6: WEEK-BASED REPORTING (MONDAY TO SUNDAY ANALYSIS)
  // =========================================================================

  const s6AvailableYears = availableYears;
  const s6AvailableMonths = useMemo(() => {
    const monthSet = new Set<number>();
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (s6SelectedYear === 'ALL' || d.getFullYear() === Number(s6SelectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(monthSet).sort((a, b) => a - b);
  }, [orders, s6SelectedYear]);

  const s6MatchingOrders = useMemo(() => {
    const getDateStr = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const now = new Date();
    return orders.filter((o) => {
      if (!o.createdAt) return false;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return false;

      // Filter Platform if selected
      if (s6SelectedPlatform !== 'ALL') {
        const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
        if (plat.toLowerCase() !== s6SelectedPlatform.toLowerCase()) return false;
      }

      const oDateStr = getDateStr(d);

      if (s6DateFilter === 'today') {
        return oDateStr === todayStr;
      }
      if (s6DateFilter === 'yesterday') {
        return oDateStr === yesterdayStr;
      }
      if (s6DateFilter === 'this_week') {
        const day = now.getDay();
        const diffToMon = (day + 6) % 7;
        const monday = new Date(now);
        monday.setDate(now.getDate() - diffToMon);
        const monStr = getDateStr(monday);
        const sunDate = new Date(monday);
        sunDate.setDate(monday.getDate() + 6);
        const sunStr = getDateStr(sunDate);
        return oDateStr >= monStr && oDateStr <= sunStr;
      }
      if (s6DateFilter === 'this_month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (s6DateFilter === 'custom') {
        const f = s6FromDate || todayStr;
        const t = s6ToDate || todayStr;
        const start = f <= t ? f : t;
        const end = f <= t ? t : f;
        return oDateStr >= start && oDateStr <= end;
      }

      // 'all' filter with Year and Month dropdowns
      if (s6SelectedYear !== 'ALL' && d.getFullYear() !== Number(s6SelectedYear)) {
        return false;
      }
      if (s6SelectedMonth !== 'ALL' && d.getMonth() !== Number(s6SelectedMonth)) {
        return false;
      }

      return true;
    });
  }, [orders, s6DateFilter, s6FromDate, s6ToDate, s6SelectedYear, s6SelectedMonth, s6SelectedPlatform, todayStr, yesterdayStr]);

  interface S6DayStat {
    index: number;
    dayName: string;
    shortName: string;
    orderCount: number;
    sales: number;
    profit: number;
    aov: number;
    margin: number;
    ordersShare: number;
    salesShare: number;
    profitShare: number;
    isTopSales: boolean;
    isTopProfit: boolean;
    isBusiest: boolean;
    isSlowest: boolean;
    uniqueDatesCount: number;
    avgOrdersPerDay: number;
    avgSalesPerDay: number;
    avgProfitPerDay: number;
    platformBreakdown: Record<string, { count: number; sales: number; profit: number }>;
  }

  const s6WeeklyData = useMemo(() => {
    const dayDefs = [
      { index: 0, dayName: 'Monday', shortName: 'Mon' },
      { index: 1, dayName: 'Tuesday', shortName: 'Tue' },
      { index: 2, dayName: 'Wednesday', shortName: 'Wed' },
      { index: 3, dayName: 'Thursday', shortName: 'Thu' },
      { index: 4, dayName: 'Friday', shortName: 'Fri' },
      { index: 5, dayName: 'Saturday', shortName: 'Sat' },
      { index: 6, dayName: 'Sunday', shortName: 'Sun' }
    ];

    const uniqueDateSets: Set<string>[] = Array.from({ length: 7 }, () => new Set<string>());

    const days: S6DayStat[] = dayDefs.map((def) => ({
      ...def,
      orderCount: 0,
      sales: 0,
      profit: 0,
      aov: 0,
      margin: 0,
      ordersShare: 0,
      salesShare: 0,
      profitShare: 0,
      isTopSales: false,
      isTopProfit: false,
      isBusiest: false,
      isSlowest: false,
      uniqueDatesCount: 0,
      avgOrdersPerDay: 0,
      avgSalesPerDay: 0,
      avgProfitPerDay: 0,
      platformBreakdown: {}
    }));

    let totalOrders = 0;
    let totalSales = 0;
    let totalProfit = 0;

    s6MatchingOrders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return;

      // Monday-first index: 0 = Mon, 1 = Tue, 2 = Wed, 3 = Thu, 4 = Fri, 5 = Sat, 6 = Sun
      const dayIdx = (d.getDay() + 6) % 7;
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      uniqueDateSets[dayIdx].add(dateStr);

      const s = Number(o.totalAmount) || 0;
      const p = typeof o.totalProfit === 'number' ? o.totalProfit : Math.round(s * 0.35);

      days[dayIdx].orderCount += 1;
      days[dayIdx].sales += s;
      days[dayIdx].profit += p;

      totalOrders += 1;
      totalSales += s;
      totalProfit += p;

      const plat = o.orderMode && o.orderMode.trim() ? o.orderMode.trim() : 'Direct';
      if (!days[dayIdx].platformBreakdown[plat]) {
        days[dayIdx].platformBreakdown[plat] = { count: 0, sales: 0, profit: 0 };
      }
      days[dayIdx].platformBreakdown[plat].count += 1;
      days[dayIdx].platformBreakdown[plat].sales += s;
      days[dayIdx].platformBreakdown[plat].profit += p;
    });

    let maxSales = 0;
    let maxSalesIdx = -1;
    let maxProfit = 0;
    let maxProfitIdx = -1;
    let maxOrders = 0;
    let maxOrdersIdx = -1;

    let minOrders = Infinity;
    let minOrdersIdx = -1;

    days.forEach((day, i) => {
      day.sales = Math.round(day.sales * 100) / 100;
      day.profit = Math.round(day.profit * 100) / 100;
      day.aov = day.orderCount > 0 ? Math.round((day.sales / day.orderCount) * 100) / 100 : 0;
      day.margin = day.sales > 0 ? Math.round((day.profit / day.sales) * 100) : 0;
      day.ordersShare = totalOrders > 0 ? Math.round((day.orderCount / totalOrders) * 100) : 0;
      day.salesShare = totalSales > 0 ? Math.round((day.sales / totalSales) * 100) : 0;
      day.profitShare = totalProfit > 0 ? Math.round((day.profit / totalProfit) * 100) : 0;
      day.uniqueDatesCount = uniqueDateSets[i].size;

      const divisor = day.uniqueDatesCount > 0 ? day.uniqueDatesCount : 1;
      day.avgOrdersPerDay = Math.round((day.orderCount / divisor) * 10) / 10;
      day.avgSalesPerDay = Math.round((day.sales / divisor) * 100) / 100;
      day.avgProfitPerDay = Math.round((day.profit / divisor) * 100) / 100;

      if (day.sales > maxSales) {
        maxSales = day.sales;
        maxSalesIdx = i;
      }
      if (day.profit > maxProfit) {
        maxProfit = day.profit;
        maxProfitIdx = i;
      }
      if (day.orderCount > maxOrders) {
        maxOrders = day.orderCount;
        maxOrdersIdx = i;
      }
      if (day.orderCount < minOrders) {
        minOrders = day.orderCount;
        minOrdersIdx = i;
      }
    });

    if (maxSalesIdx !== -1 && maxSales > 0) days[maxSalesIdx].isTopSales = true;
    if (maxProfitIdx !== -1 && maxProfit > 0) days[maxProfitIdx].isTopProfit = true;
    if (maxOrdersIdx !== -1 && maxOrders > 0) days[maxOrdersIdx].isBusiest = true;
    if (minOrdersIdx !== -1 && minOrders < maxOrders && minOrdersIdx !== maxOrdersIdx) {
      days[minOrdersIdx].isSlowest = true;
    }

    const weekdayOrders = days.slice(0, 4).reduce((acc, d) => acc + d.orderCount, 0);
    const weekdaySales = days.slice(0, 4).reduce((acc, d) => acc + d.sales, 0);
    const weekdayProfit = days.slice(0, 4).reduce((acc, d) => acc + d.profit, 0);

    const weekendOrders = days.slice(4, 7).reduce((acc, d) => acc + d.orderCount, 0);
    const weekendSales = days.slice(4, 7).reduce((acc, d) => acc + d.sales, 0);
    const weekendProfit = days.slice(4, 7).reduce((acc, d) => acc + d.profit, 0);

    const weekdaySalesPct = totalSales > 0 ? Math.round((weekdaySales / totalSales) * 100) : 0;
    const weekendSalesPct = totalSales > 0 ? 100 - weekdaySalesPct : 0;
    const overallMargin = totalSales > 0 ? Math.round((totalProfit / totalSales) * 100) : 0;

    const topSalesDay = maxSalesIdx !== -1 ? days[maxSalesIdx] : null;
    const topProfitDay = maxProfitIdx !== -1 ? days[maxProfitIdx] : null;
    const busiestDay = maxOrdersIdx !== -1 ? days[maxOrdersIdx] : null;
    const slowestDay = minOrdersIdx !== -1 ? days[minOrdersIdx] : null;

    return {
      days,
      totalOrders,
      totalSales: Math.round(totalSales * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      overallMargin,
      topSalesDay,
      topProfitDay,
      busiestDay,
      slowestDay,
      weekdayOrders,
      weekdaySales: Math.round(weekdaySales * 100) / 100,
      weekdayProfit: Math.round(weekdayProfit * 100) / 100,
      weekendOrders,
      weekendSales: Math.round(weekendSales * 100) / 100,
      weekendProfit: Math.round(weekendProfit * 100) / 100,
      weekdaySalesPct,
      weekendSalesPct
    };
  }, [s6MatchingOrders]);

  const s6MaxVal = useMemo(() => {
    let max = 0;
    s6WeeklyData.days.forEach((d) => {
      const val = s6Metric === 'orders' ? d.orderCount : s6Metric === 'sales' ? d.sales : d.profit;
      if (val > max) max = val;
    });
    if (max <= 0) return s6Metric === 'orders' ? 10 : 1000;
    return max * 1.18;
  }, [s6WeeklyData.days, s6Metric]);

  const getS6BarCoordinates = (dayIdx: number, val: number) => {
    const colW = chartW / 7;
    const x = padLeft + dayIdx * colW + colW * 0.2;
    const w = colW * 0.6;
    const barH = (val / s6MaxVal) * chartH;
    const y = padTop + chartH - barH;
    return { x, y, w, barH };
  };

  const getS6LineCoordinates = (dayIdx: number, val: number) => {
    const colW = chartW / 7;
    const x = padLeft + dayIdx * colW + colW * 0.5;
    const y = padTop + chartH - (val / s6MaxVal) * chartH;
    return { x, y };
  };

  const s6TrendLinePath = useMemo(() => {
    const pts = s6WeeklyData.days.map((d, i) => {
      const val = s6Metric === 'orders' ? d.orderCount : s6Metric === 'sales' ? d.sales : d.profit;
      return getS6LineCoordinates(i, val);
    });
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
  }, [s6WeeklyData, s6MaxVal, s6Metric]);

  const s6AnimationKey = `${s6DateFilter}-${s6FromDate}-${s6ToDate}-${s6SelectedYear}-${s6SelectedMonth}-${s6SelectedPlatform}-${s6Metric}`;

  // =========================================================================
  // SECTION 7: PAYOUT & RECONCILIATION 5-LINE ANALYSIS CALCULATIONS
  // =========================================================================

  const payoutChartData = useMemo(() => {
    let points: Array<{
      label: string;
      fullDateStr: string;
      orderCount: number;
      totalPayout: number;
      actualPayout: number;
      totalProfit: number;
      actualProfit: number;
      invested: number;
    }> = [];

    const platformFilteredOrders = orders.filter(o => {
      if (payoutPlatform !== 'ALL' && safeLower(o.orderMode) !== safeLower(payoutPlatform)) {
        return false;
      }
      return true;
    });

    const platformFilteredPayouts = payouts.filter(p => {
      if (payoutPlatform !== 'ALL' && safeLower(p.platform) !== safeLower(payoutPlatform)) {
        return false;
      }
      return true;
    });

    let chartTitle = 'Payout & Profit 5-Line Reconciliation';

    if (payoutTimeframe === 'today' || payoutTimeframe === 'yesterday') {
      const targetDate = payoutTimeframe === 'today' ? todayStr : yesterdayStr;
      chartTitle = payoutTimeframe === 'today' ? `Today's Hourly Payout Activity (${targetDate})` : `Yesterday's Hourly Payout Activity (${targetDate})`;

      for (let h = 0; h < 24; h++) {
        const hLabel = h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`;
        const hourOrders = platformFilteredOrders.filter(o => {
          if (!o.createdAt) return false;
          const d = new Date(o.createdAt);
          if (isNaN(d.getTime())) return false;
          const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          return dStr === targetDate && d.getHours() === h;
        });

        let orderCount = hourOrders.length;
        let totalPayout = 0;
        let invested = 0;
        let totalProfit = 0;

        hourOrders.forEach(o => {
          const evalRes = evalOrderCosts(o);
          totalPayout += evalRes.netPayout;
          invested += evalRes.baseCost;
          totalProfit += evalRes.netProfit;
        });

        let actualPayout = 0;
        platformFilteredPayouts.forEach(p => {
          const pDate = p.payoutDate ? p.payoutDate.split('T')[0] : '';
          if (pDate === targetDate) {
            actualPayout += (p.amount / 24);
          }
        });

        totalPayout = Math.round(totalPayout * 100) / 100;
        actualPayout = Math.round(actualPayout * 100) / 100;
        invested = Math.round(invested * 100) / 100;
        totalProfit = Math.round(totalProfit * 100) / 100;
        const actualProfit = actualPayout > 0 ? Math.round((actualPayout - invested) * 100) / 100 : 0;

        points.push({
          label: hLabel,
          fullDateStr: `${targetDate} ${hLabel}`,
          orderCount,
          totalPayout,
          actualPayout,
          totalProfit,
          actualProfit,
          invested
        });
      }

    } else if (payoutTimeframe === '7days') {
      chartTitle = 'Last 7 Days Payout & Profit Trend';
      const now = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const dayLabel = `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;

        const dayOrders = platformFilteredOrders.filter(o => {
          if (!o.createdAt) return false;
          const od = new Date(o.createdAt);
          if (isNaN(od.getTime())) return false;
          const odStr = `${od.getFullYear()}-${String(od.getMonth() + 1).padStart(2, '0')}-${String(od.getDate()).padStart(2, '0')}`;
          return odStr === dStr;
        });

        let orderCount = dayOrders.length;
        let totalPayout = 0;
        let invested = 0;
        let totalProfit = 0;

        dayOrders.forEach(o => {
          const evalRes = evalOrderCosts(o);
          totalPayout += evalRes.netPayout;
          invested += evalRes.baseCost;
          totalProfit += evalRes.netProfit;
        });

        let actualPayout = 0;
        platformFilteredPayouts.forEach(p => {
          const pFrom = p.periodFrom ? p.periodFrom.split('T')[0] : '';
          const pTo = p.periodTo ? p.periodTo.split('T')[0] : '';
          const pDate = p.payoutDate ? p.payoutDate.split('T')[0] : '';

          if (pFrom && pTo) {
            if (dStr >= pFrom && dStr <= pTo) {
              const start = new Date(pFrom);
              const end = new Date(pTo);
              const daysCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
              actualPayout += (p.amount / daysCount);
            }
          } else if (pDate === dStr) {
            actualPayout += p.amount;
          }
        });

        totalPayout = Math.round(totalPayout * 100) / 100;
        actualPayout = Math.round(actualPayout * 100) / 100;
        invested = Math.round(invested * 100) / 100;
        totalProfit = Math.round(totalProfit * 100) / 100;
        const actualProfit = actualPayout > 0 ? Math.round((actualPayout - invested) * 100) / 100 : 0;

        points.push({
          label: dayLabel,
          fullDateStr: dStr,
          orderCount,
          totalPayout,
          actualPayout,
          totalProfit,
          actualProfit,
          invested
        });
      }

    } else if (payoutTimeframe === 'month_year') {
      const y = parseInt(payoutSelectedYear) || new Date().getFullYear();

      if (payoutSelectedMonth !== 'ALL') {
        const m = parseInt(payoutSelectedMonth);
        chartTitle = `${MONTH_NAMES[m]} ${y} Payout & Settlement Trend`;
        const daysInMonth = new Date(y, m + 1, 0).getDate();

        for (let day = 1; day <= daysInMonth; day++) {
          const dStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const dayLabel = `${day} ${MONTH_SHORT[m]}`;

          const dayOrders = platformFilteredOrders.filter(o => {
            if (!o.createdAt) return false;
            const od = new Date(o.createdAt);
            if (isNaN(od.getTime())) return false;
            const odStr = `${od.getFullYear()}-${String(od.getMonth() + 1).padStart(2, '0')}-${String(od.getDate()).padStart(2, '0')}`;
            return odStr === dStr;
          });

          let orderCount = dayOrders.length;
          let totalPayout = 0;
          let invested = 0;
          let totalProfit = 0;

          dayOrders.forEach(o => {
            const evalRes = evalOrderCosts(o);
            totalPayout += evalRes.netPayout;
            invested += evalRes.baseCost;
            totalProfit += evalRes.netProfit;
          });

          let actualPayout = 0;
          platformFilteredPayouts.forEach(p => {
            const pFrom = p.periodFrom ? p.periodFrom.split('T')[0] : '';
            const pTo = p.periodTo ? p.periodTo.split('T')[0] : '';
            const pDate = p.payoutDate ? p.payoutDate.split('T')[0] : '';

            if (pFrom && pTo) {
              if (dStr >= pFrom && dStr <= pTo) {
                const start = new Date(pFrom);
                const end = new Date(pTo);
                const daysCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
                actualPayout += (p.amount / daysCount);
              }
            } else if (pDate === dStr) {
              actualPayout += p.amount;
            }
          });

          totalPayout = Math.round(totalPayout * 100) / 100;
          actualPayout = Math.round(actualPayout * 100) / 100;
          invested = Math.round(invested * 100) / 100;
          totalProfit = Math.round(totalProfit * 100) / 100;
          const actualProfit = actualPayout > 0 ? Math.round((actualPayout - invested) * 100) / 100 : 0;

          points.push({
            label: dayLabel,
            fullDateStr: dStr,
            orderCount,
            totalPayout,
            actualPayout,
            totalProfit,
            actualProfit,
            invested
          });
        }

      } else {
        chartTitle = `Year ${y} Monthly Payout & Settlement Trend`;
        for (let m = 0; m < 12; m++) {
          const mLabel = MONTH_SHORT[m];
          const mOrders = platformFilteredOrders.filter(o => {
            if (!o.createdAt) return false;
            const od = new Date(o.createdAt);
            if (isNaN(od.getTime())) return false;
            return od.getFullYear() === y && od.getMonth() === m;
          });

          let orderCount = mOrders.length;
          let totalPayout = 0;
          let invested = 0;
          let totalProfit = 0;

          mOrders.forEach(o => {
            const evalRes = evalOrderCosts(o);
            totalPayout += evalRes.netPayout;
            invested += evalRes.baseCost;
            totalProfit += evalRes.netProfit;
          });

          let actualPayout = 0;
          platformFilteredPayouts.forEach(p => {
            const pDate = p.payoutDate ? new Date(p.payoutDate) : null;
            if (pDate && !isNaN(pDate.getTime()) && pDate.getFullYear() === y && pDate.getMonth() === m) {
              actualPayout += p.amount;
            }
          });

          totalPayout = Math.round(totalPayout * 100) / 100;
          actualPayout = Math.round(actualPayout * 100) / 100;
          invested = Math.round(invested * 100) / 100;
          totalProfit = Math.round(totalProfit * 100) / 100;
          const actualProfit = actualPayout > 0 ? Math.round((actualPayout - invested) * 100) / 100 : 0;

          points.push({
            label: mLabel,
            fullDateStr: `${MONTH_NAMES[m]} ${y}`,
            orderCount,
            totalPayout,
            actualPayout,
            totalProfit,
            actualProfit,
            invested
          });
        }
      }

    } else if (payoutTimeframe === 'custom') {
      chartTitle = `Custom Range (${payoutFromDate} to ${payoutToDate})`;
      const start = new Date(payoutFromDate);
      const end = new Date(payoutToDate);
      const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

      for (let i = 0; i < diffDays; i++) {
        const curr = new Date(start);
        curr.setDate(start.getDate() + i);
        const dStr = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(curr.getDate()).padStart(2, '0')}`;
        const dayLabel = `${curr.getDate()} ${MONTH_SHORT[curr.getMonth()]}`;

        const dayOrders = platformFilteredOrders.filter(o => {
          if (!o.createdAt) return false;
          const od = new Date(o.createdAt);
          if (isNaN(od.getTime())) return false;
          const odStr = `${od.getFullYear()}-${String(od.getMonth() + 1).padStart(2, '0')}-${String(od.getDate()).padStart(2, '0')}`;
          return odStr === dStr;
        });

        let orderCount = dayOrders.length;
        let totalPayout = 0;
        let invested = 0;
        let totalProfit = 0;

        dayOrders.forEach(o => {
          const evalRes = evalOrderCosts(o);
          totalPayout += evalRes.netPayout;
          invested += evalRes.baseCost;
          totalProfit += evalRes.netProfit;
        });

        let actualPayout = 0;
        platformFilteredPayouts.forEach(p => {
          const pFrom = p.periodFrom ? p.periodFrom.split('T')[0] : '';
          const pTo = p.periodTo ? p.periodTo.split('T')[0] : '';
          const pDate = p.payoutDate ? p.payoutDate.split('T')[0] : '';

          if (pFrom && pTo) {
            if (dStr >= pFrom && dStr <= pTo) {
              const pStart = new Date(pFrom);
              const pEnd = new Date(pTo);
              const daysCount = Math.max(1, Math.round((pEnd.getTime() - pStart.getTime()) / (1000 * 60 * 60 * 24)) + 1);
              actualPayout += (p.amount / daysCount);
            }
          } else if (pDate === dStr) {
            actualPayout += p.amount;
          }
        });

        totalPayout = Math.round(totalPayout * 100) / 100;
        actualPayout = Math.round(actualPayout * 100) / 100;
        invested = Math.round(invested * 100) / 100;
        totalProfit = Math.round(totalProfit * 100) / 100;
        const actualProfit = actualPayout > 0 ? Math.round((actualPayout - invested) * 100) / 100 : 0;

        points.push({
          label: dayLabel,
          fullDateStr: dStr,
          orderCount,
          totalPayout,
          actualPayout,
          totalProfit,
          actualProfit,
          invested
        });
      }

    } else {
      chartTitle = 'All-Time Payout & Profit Overview';
      const yMonthSet = new Set<string>();
      platformFilteredOrders.forEach(o => {
        if (o.createdAt) {
          const d = new Date(o.createdAt);
          if (!isNaN(d.getTime())) {
            yMonthSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
          }
        }
      });
      platformFilteredPayouts.forEach(p => {
        if (p.payoutDate) {
          const d = new Date(p.payoutDate);
          if (!isNaN(d.getTime())) {
            yMonthSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
          }
        }
      });

      const sortedYMonths = Array.from(yMonthSet).sort();
      sortedYMonths.forEach(ym => {
        const [yStr, mStr] = ym.split('-');
        const yNum = parseInt(yStr);
        const mNum = parseInt(mStr) - 1;
        const label = `${MONTH_SHORT[mNum]} '${String(yNum).slice(2)}`;

        const ymOrders = platformFilteredOrders.filter(o => {
          if (!o.createdAt) return false;
          const d = new Date(o.createdAt);
          return d.getFullYear() === yNum && d.getMonth() === mNum;
        });

        let orderCount = ymOrders.length;
        let totalPayout = 0;
        let invested = 0;
        let totalProfit = 0;

        ymOrders.forEach(o => {
          const evalRes = evalOrderCosts(o);
          totalPayout += evalRes.netPayout;
          invested += evalRes.baseCost;
          totalProfit += evalRes.netProfit;
        });

        let actualPayout = 0;
        platformFilteredPayouts.forEach(p => {
          const pDate = p.payoutDate ? new Date(p.payoutDate) : null;
          if (pDate && !isNaN(pDate.getTime()) && pDate.getFullYear() === yNum && pDate.getMonth() === mNum) {
            actualPayout += p.amount;
          }
        });

        totalPayout = Math.round(totalPayout * 100) / 100;
        actualPayout = Math.round(actualPayout * 100) / 100;
        invested = Math.round(invested * 100) / 100;
        totalProfit = Math.round(totalProfit * 100) / 100;
        const actualProfit = actualPayout > 0 ? Math.round((actualPayout - invested) * 100) / 100 : 0;

        points.push({
          label,
          fullDateStr: `${MONTH_NAMES[mNum]} ${yNum}`,
          orderCount,
          totalPayout,
          actualPayout,
          totalProfit,
          actualProfit,
          invested
        });
      });
    }

    let sumTotalPayout = 0;
    let sumActualPayout = 0;
    let sumTotalProfit = 0;
    let sumActualProfit = 0;
    let sumInvested = 0;
    let sumOrders = 0;

    points.forEach(p => {
      sumTotalPayout += p.totalPayout;
      sumActualPayout += p.actualPayout;
      sumTotalProfit += p.totalProfit;
      sumActualProfit += p.actualProfit;
      sumInvested += p.invested;
      sumOrders += p.orderCount;
    });

    const payoutDiff = Math.round((sumActualPayout - sumTotalPayout) * 100) / 100;
    const profitDiff = Math.round((sumActualProfit - sumTotalProfit) * 100) / 100;

    return {
      title: chartTitle,
      points,
      totals: {
        totalPayout: Math.round(sumTotalPayout * 100) / 100,
        actualPayout: Math.round(sumActualPayout * 100) / 100,
        totalProfit: Math.round(sumTotalProfit * 100) / 100,
        actualProfit: Math.round(sumActualProfit * 100) / 100,
        invested: Math.round(sumInvested * 100) / 100,
        orderCount: sumOrders,
        payoutDiff,
        profitDiff
      }
    };
  }, [
    orders,
    payouts,
    deliveryAppsList,
    foodItems,
    payoutPlatform,
    payoutTimeframe,
    payoutSelectedYear,
    payoutSelectedMonth,
    payoutFromDate,
    payoutToDate,
    todayStr,
    yesterdayStr
  ]);

  const pSvgW = 860;
  const pSvgH = 340;
  const pPadLeft = 75;
  const pPadRight = 35;
  const pPadTop = 35;
  const pPadBottom = 50;
  const pChartW = pSvgW - pPadLeft - pPadRight;
  const pChartH = pSvgH - pPadTop - pPadBottom;

  const payoutPoints = payoutChartData.points;

  const { pChartMax, pChartMin, pRange } = useMemo(() => {
    let max = 0;
    let min = 0;

    payoutPoints.forEach(pt => {
      if (payoutShowTotalPayout && pt.totalPayout > max) max = pt.totalPayout;
      if (payoutShowActualPayout && pt.actualPayout > max) max = pt.actualPayout;
      if (payoutShowTotalProfit) {
        if (pt.totalProfit > max) max = pt.totalProfit;
        if (pt.totalProfit < min) min = pt.totalProfit;
      }
      if (payoutShowActualProfit) {
        if (pt.actualProfit > max) max = pt.actualProfit;
        if (pt.actualProfit < min) min = pt.actualProfit;
      }
      if (payoutShowInvested && pt.invested > max) max = pt.invested;
    });

    const cMax = max > 0 ? max * 1.15 : 1000;
    const cMin = min < 0 ? min * 1.15 : 0;
    const rng = cMax - cMin || 1;
    return { pChartMax: cMax, pChartMin: cMin, pRange: rng };
  }, [payoutPoints, payoutShowTotalPayout, payoutShowActualPayout, payoutShowTotalProfit, payoutShowActualProfit, payoutShowInvested]);

  const getPayoutCoord = (index: number, val: number) => {
    const totalCount = Math.max(payoutPoints.length - 1, 1);
    const x = pPadLeft + (index / totalCount) * pChartW;
    const y = pPadTop + pChartH - ((val - pChartMin) / pRange) * pChartH;
    return { x, y };
  };

  const buildPayoutSmoothPath = (values: number[]) => {
    if (!values.length) return '';
    const pts = values.map((v, i) => getPayoutCoord(i, v));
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

  const totalPayoutPath = useMemo(() => {
    return buildPayoutSmoothPath(payoutPoints.map(p => p.totalPayout));
  }, [payoutPoints, pChartMax, pChartMin]);

  const actualPayoutPath = useMemo(() => {
    return buildPayoutSmoothPath(payoutPoints.map(p => p.actualPayout));
  }, [payoutPoints, pChartMax, pChartMin]);

  const totalProfitPath = useMemo(() => {
    return buildPayoutSmoothPath(payoutPoints.map(p => p.totalProfit));
  }, [payoutPoints, pChartMax, pChartMin]);

  const actualProfitPath = useMemo(() => {
    return buildPayoutSmoothPath(payoutPoints.map(p => p.actualProfit));
  }, [payoutPoints, pChartMax, pChartMin]);

  const investedPath = useMemo(() => {
    return buildPayoutSmoothPath(payoutPoints.map(p => p.invested));
  }, [payoutPoints, pChartMax, pChartMin]);

  // ================= SECTION 8 HOOKS (INVENTORY INTELLIGENCE) =================
  const invDropdownRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (invDropdownRef.current && !invDropdownRef.current.contains(event.target as Node)) {
        setIsInvDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const thisWeekRange = useMemo(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
    const today = new Date();
    const todayStrVal = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return { from: mondayStr, to: todayStrVal };
  }, []);

  const thisMonthRange = useMemo(() => {
    const d = new Date();
    const firstDayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    const todayStrVal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { from: firstDayStr, to: todayStrVal };
  }, []);

  // Helper to normalize unit string to canonical category
  const normalizeUnitCategory = (raw?: string): 'kg' | 'gm' | 'litre' | 'ml' | 'piece' | string => {
    if (!raw) return '';
    const u = String(raw).toLowerCase().trim();
    if (u === 'kg' || u === 'kgs' || u === 'kilogram' || u === 'kilograms') return 'kg';
    if (u === 'gm' || u === 'g' || u === 'gram' || u === 'grams') return 'gm';
    if (u === 'litre' || u === 'litres' || u === 'liter' || u === 'liters' || u === 'l') return 'litre';
    if (u === 'ml' || u === 'millilitre' || u === 'milliliter') return 'ml';
    if (u === 'piece' || u === 'pieces' || u === 'peice' || u === 'pc' || u === 'pcs' || u === 'count' || u === 'box' || u === 'packet' || u === 'pkt') return 'piece';
    return u;
  };

  // Helper to convert volume value between unit variants (gm <-> kg, ml <-> litre)
  const convertToItemUnit = (val: number, txUnitType?: string, targetUnit?: string): number => {
    if (!val || isNaN(val)) return 0;
    const fromU = normalizeUnitCategory(txUnitType);
    const toU = normalizeUnitCategory(targetUnit);
    if (!fromU || !toU || fromU === toU) return val;

    // Mass conversion
    if (toU === 'kg' && fromU === 'gm') return val / 1000;
    if (toU === 'gm' && fromU === 'kg') return val * 1000;

    // Volume conversion
    if (toU === 'litre' && fromU === 'ml') return val / 1000;
    if (toU === 'ml' && fromU === 'litre') return val * 1000;

    return val;
  };

  // Dynamically resolve standard display unit for an inventory item based on actual transaction records
  const getItemStandardUnit = (itemId: number, defaultFallback = 'kg'): string => {
    // 1. Check incoming transactions first (most authoritative for purchasing/stocking unit)
    const itemIncomings = rawIncomingInventory.filter((tx: any) => tx.itemId === itemId);
    if (itemIncomings.length > 0) {
      const sorted = [...itemIncomings].sort((a: any, b: any) => (b.id || 0) - (a.id || 0));
      const hasKg = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'kg');
      if (hasKg) return 'kg';

      const hasLitre = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'litre');
      if (hasLitre) return 'litre';

      const hasPiece = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'piece');
      if (hasPiece) return 'piece';

      const hasGm = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'gm');
      if (hasGm) {
        const maxGm = Math.max(...sorted.map((tx: any) => parseFloat(tx.unitSize) || 0));
        return maxGm >= 1000 ? 'kg' : 'gm';
      }

      const hasMl = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'ml');
      if (hasMl) {
        const maxMl = Math.max(...sorted.map((tx: any) => parseFloat(tx.unitSize) || 0));
        return maxMl >= 1000 ? 'litre' : 'ml';
      }

      const latestNorm = normalizeUnitCategory(sorted[0].unitType);
      if (latestNorm) return latestNorm;
    }

    // 2. Check outgoing transactions if no incoming exists
    const itemOutgoings = rawOutgoingInventory.filter((tx: any) => tx.itemId === itemId);
    if (itemOutgoings.length > 0) {
      const sorted = [...itemOutgoings].sort((a: any, b: any) => (b.id || 0) - (a.id || 0));
      const hasKg = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'kg');
      if (hasKg) return 'kg';

      const hasLitre = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'litre');
      if (hasLitre) return 'litre';

      const hasPiece = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'piece');
      if (hasPiece) return 'piece';

      const hasGm = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'gm');
      if (hasGm) {
        const maxGm = Math.max(...sorted.map((tx: any) => parseFloat(tx.unitSize) || 0));
        return maxGm >= 1000 ? 'kg' : 'gm';
      }

      const hasMl = sorted.some((tx: any) => normalizeUnitCategory(tx.unitType) === 'ml');
      if (hasMl) {
        const maxMl = Math.max(...sorted.map((tx: any) => parseFloat(tx.unitSize) || 0));
        return maxMl >= 1000 ? 'litre' : 'ml';
      }

      const latestNorm = normalizeUnitCategory(sorted[0].unitType);
      if (latestNorm) return latestNorm;
    }

    return normalizeUnitCategory(defaultFallback) || 'kg';
  };

  const allInventoryItems = useMemo(() => {
    const map = new Map<number, { id: number; name: string; category: string; defaultUnit: string }>();
    inventoryCategoriesList.forEach((cat: any) => {
      (cat.items || []).forEach((it: any) => {
        const resolvedUnit = getItemStandardUnit(it.id, it.unit || 'kg');
        map.set(it.id, {
          id: it.id,
          name: it.name,
          category: cat.name || 'General',
          defaultUnit: resolvedUnit
        });
      });
    });
    rawIncomingInventory.forEach((tx: any) => {
      if (tx.itemId && !map.has(tx.itemId)) {
        const resolvedUnit = getItemStandardUnit(tx.itemId, tx.unitType || 'kg');
        map.set(tx.itemId, {
          id: tx.itemId,
          name: tx.itemName || `Item #${tx.itemId}`,
          category: tx.categoryName || 'General',
          defaultUnit: resolvedUnit
        });
      }
    });
    rawOutgoingInventory.forEach((tx: any) => {
      if (tx.itemId && !map.has(tx.itemId)) {
        const resolvedUnit = getItemStandardUnit(tx.itemId, tx.unitType || 'kg');
        map.set(tx.itemId, {
          id: tx.itemId,
          name: tx.itemName || `Item #${tx.itemId}`,
          category: tx.categoryName || 'General',
          defaultUnit: resolvedUnit
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [inventoryCategoriesList, rawIncomingInventory, rawOutgoingInventory]);

  const invAvailableYears = availableYears;
  const invAvailableMonths = useMemo(() => {
    const monthSet = new Set<number>();
    rawIncomingInventory.concat(rawOutgoingInventory).forEach((tx: any) => {
      const rawDate = tx.timestamp || tx.createdAt;
      if (rawDate) {
        const d = new Date(rawDate);
        if (!isNaN(d.getTime())) {
          if (invSelectedYear === 'ALL' || d.getFullYear() === Number(invSelectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    orders.forEach((o) => {
      if (o.createdAt) {
        const d = new Date(o.createdAt);
        if (!isNaN(d.getTime())) {
          if (invSelectedYear === 'ALL' || d.getFullYear() === Number(invSelectedYear)) {
            monthSet.add(d.getMonth());
          }
        }
      }
    });
    return Array.from(monthSet).sort((a, b) => a - b);
  }, [rawIncomingInventory, rawOutgoingInventory, orders, invSelectedYear]);

  const matchesInvDate = (dateStr: string) => {
    if (!dateStr) return false;
    const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
    const d = new Date(cleanDate.includes('T') ? cleanDate : cleanDate + 'T12:00:00');
    if (isNaN(d.getTime())) return false;

    // Filter Day of Week
    if (!matchesDayOfWeek(d, invSelectedDay)) return false;

    if (invDateFilter === 'all') {
      if (invSelectedYear !== 'ALL' && d.getFullYear() !== Number(invSelectedYear)) return false;
      if (invSelectedMonth !== 'ALL' && d.getMonth() !== Number(invSelectedMonth)) return false;
      return true;
    }
    if (invDateFilter === 'today') return cleanDate === todayStr;
    if (invDateFilter === 'yesterday') return cleanDate === yesterdayStr;
    if (invDateFilter === 'this_week') return cleanDate >= thisWeekRange.from && cleanDate <= thisWeekRange.to;
    if (invDateFilter === 'this_month') return cleanDate >= thisMonthRange.from && cleanDate <= thisMonthRange.to;
    if (invDateFilter === 'custom') {
      if (invCustomFromDate && cleanDate < invCustomFromDate) return false;
      if (invCustomToDate && cleanDate > invCustomToDate) return false;
      return true;
    }
    return true;
  };

  const matchesInvPlatform = (platformVal?: string, orderIdVal?: number) => {
    if (invPlatformFilter === 'ALL') return true;
    const target = invPlatformFilter.toLowerCase();
    if (platformVal && platformVal.toLowerCase() === target) return true;
    if (orderIdVal) {
      const ord = orders.find(o => o.id === orderIdVal);
      if (ord && ord.orderMode && ord.orderMode.toLowerCase() === target) return true;
    }
    return false;
  };

  const matchesInvItem = (itemId: number) => {
    if (selectedInventoryItemIds.length === 0) return true;
    return selectedInventoryItemIds.includes(itemId);
  };

  // Filtered transactions
  const filteredIncomingInv = useMemo(() => {
    return rawIncomingInventory.filter((tx: any) => {
      const rawDate = tx.timestamp || tx.createdAt || '';
      if (!matchesInvDate(rawDate)) return false;
      if (!matchesInvItem(tx.itemId)) return false;
      return true;
    });
  }, [rawIncomingInventory, invDateFilter, invSelectedYear, invSelectedMonth, invSelectedDay, invCustomFromDate, invCustomToDate, selectedInventoryItemIds, todayStr, yesterdayStr, thisWeekRange, thisMonthRange]);

  const filteredOutgoingInv = useMemo(() => {
    return rawOutgoingInventory.filter((tx: any) => {
      const rawDate = tx.timestamp || tx.createdAt || '';
      if (!matchesInvDate(rawDate)) return false;
      if (!matchesInvItem(tx.itemId)) return false;
      const type = (tx.transactionType || '').toUpperCase().replace(' ', '_');
      if (type === 'SOLD') {
        if (!matchesInvPlatform(tx.platform, tx.orderId)) return false;
      }
      return true;
    });
  }, [rawOutgoingInventory, invDateFilter, invSelectedYear, invSelectedMonth, invSelectedDay, invCustomFromDate, invCustomToDate, invPlatformFilter, selectedInventoryItemIds, orders, todayStr, yesterdayStr, thisWeekRange, thisMonthRange]);

  // Aggregate metrics
  const invSummary = useMemo(() => {
    const itemUnitMap = new Map<number, string>();
    allInventoryItems.forEach(it => itemUnitMap.set(it.id, it.defaultUnit));

    let inVol = 0;
    let inCost = 0;
    let inCount = filteredIncomingInv.length;

    filteredIncomingInv.forEach((tx: any) => {
      const rawV = typeof tx.unitSize === 'number' ? tx.unitSize : parseFloat(tx.unitSize) || 0;
      const c = typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0;
      const targetUnit = itemUnitMap.get(tx.itemId) || 'kg';
      const v = convertToItemUnit(rawV, tx.unitType, targetUnit);
      inVol += v;
      inCost += c;
    });

    let soldVol = 0;
    let soldAmt = 0;
    let soldCount = 0;

    let wasteVol = 0;
    let wasteAmt = 0;
    let wasteCount = 0;

    let expVol = 0;
    let expAmt = 0;
    let expCount = 0;

    let famVol = 0;
    let famAmt = 0;
    let famCount = 0;

    filteredOutgoingInv.forEach((tx: any) => {
      const type = (tx.transactionType || '').toUpperCase().replace(' ', '_');
      const rawV = typeof tx.unitSize === 'number' ? tx.unitSize : parseFloat(tx.unitSize) || 0;
      const a = typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0;
      const targetUnit = itemUnitMap.get(tx.itemId) || 'kg';
      const v = convertToItemUnit(rawV, tx.unitType, targetUnit);

      if (type === 'SOLD') {
        soldVol += v;
        soldAmt += a;
        soldCount++;
      } else if (type === 'WASTAGE') {
        wasteVol += v;
        wasteAmt += a;
        wasteCount++;
      } else if (type === 'EXPIRED') {
        expVol += v;
        expAmt += a;
        expCount++;
      } else if (type === 'FAMILY_EATEN') {
        famVol += v;
        famAmt += a;
        famCount++;
      }
    });

    // Orders sales & profit in this period matching platform
    let totalOrderSales = 0;
    let totalOrderProfit = 0;
    let totalOrdersCount = 0;
    orders.forEach((o: any) => {
      const rawDate = o.createdAt || '';
      if (!matchesInvDate(rawDate)) return;
      if (invPlatformFilter !== 'ALL') {
        if (!o.orderMode || o.orderMode.toLowerCase() !== invPlatformFilter.toLowerCase()) return;
      }
      const evalRes = evalOrderCosts(o);
      totalOrderSales += (typeof o.totalAmount === 'number' ? o.totalAmount : parseFloat(o.totalAmount) || 0);
      totalOrderProfit += (typeof evalRes.netProfit === 'number' ? evalRes.netProfit : 0);
      totalOrdersCount++;
    });

    const totalOutflowVol = soldVol + wasteVol + expVol + famVol;
    const totalOutflowAmt = soldAmt + wasteAmt + expAmt + famAmt;
    const netVolMovement = inVol - totalOutflowVol;
    const wastageRatePct = totalOutflowVol > 0 ? (wasteVol / totalOutflowVol) * 100 : 0;
    const soldEfficiencyPct = totalOutflowVol > 0 ? (soldVol / totalOutflowVol) * 100 : 0;

    return {
      incomingVolume: Math.round(inVol * 100) / 100,
      incomingExpenses: Math.round(inCost * 100) / 100,
      incomingCount: inCount,
      soldVolume: Math.round(soldVol * 100) / 100,
      soldAmount: Math.round(soldAmt * 100) / 100,
      soldCount,
      wastageVolume: Math.round(wasteVol * 100) / 100,
      wastageAmount: Math.round(wasteAmt * 100) / 100,
      wastageCount: wasteCount,
      expiredVolume: Math.round(expVol * 100) / 100,
      expiredAmount: Math.round(expAmt * 100) / 100,
      expiredCount: expCount,
      familyVolume: Math.round(famVol * 100) / 100,
      familyAmount: Math.round(famAmt * 100) / 100,
      familyCount: famCount,
      totalOrderSales: Math.round(totalOrderSales * 100) / 100,
      totalOrderProfit: Math.round(totalOrderProfit * 100) / 100,
      totalOrdersCount,
      totalOutflowVolume: Math.round(totalOutflowVol * 100) / 100,
      totalOutflowAmount: Math.round(totalOutflowAmt * 100) / 100,
      netVolumeMovement: Math.round(netVolMovement * 100) / 100,
      wastageRatePct: Math.round(wastageRatePct * 10) / 10,
      soldEfficiencyPct: Math.round(soldEfficiencyPct * 10) / 10
    };
  }, [filteredIncomingInv, filteredOutgoingInv, orders, invDateFilter, invPlatformFilter, todayStr, yesterdayStr, thisWeekRange, thisMonthRange, allInventoryItems, deliveryAppsList, foodItems]);

  const invTimelineData = useMemo(() => {
    const itemUnitMap = new Map<number, string>();
    allInventoryItems.forEach(it => itemUnitMap.set(it.id, it.defaultUnit));

    const map = new Map<string, {
      date: string;
      label: string;
      inVol: number;
      inCost: number;
      soldVol: number;
      soldCost: number;
      wasteVol: number;
      wasteCost: number;
      expVol: number;
      expCost: number;
      famVol: number;
      famCost: number;
    }>();

    const getEntry = (dateStr: string) => {
      const clean = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
      if (!clean) return null;
      if (!map.has(clean)) {
        const d = new Date(clean + 'T00:00:00');
        const label = !isNaN(d.getTime())
          ? `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
          : clean;
        map.set(clean, {
          date: clean,
          label,
          inVol: 0,
          inCost: 0,
          soldVol: 0,
          soldCost: 0,
          wasteVol: 0,
          wasteCost: 0,
          expVol: 0,
          expCost: 0,
          famVol: 0,
          famCost: 0
        });
      }
      return map.get(clean)!;
    };

    filteredIncomingInv.forEach((tx: any) => {
      const rawDate = tx.timestamp || tx.createdAt || '';
      const entry = getEntry(rawDate);
      if (entry) {
        const rawV = typeof tx.unitSize === 'number' ? tx.unitSize : parseFloat(tx.unitSize) || 0;
        const targetUnit = itemUnitMap.get(tx.itemId) || 'kg';
        const v = convertToItemUnit(rawV, tx.unitType, targetUnit);
        entry.inVol += v;
        entry.inCost += typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0;
      }
    });

    filteredOutgoingInv.forEach((tx: any) => {
      const rawDate = tx.timestamp || tx.createdAt || '';
      const entry = getEntry(rawDate);
      if (entry) {
        const type = (tx.transactionType || '').toUpperCase().replace(' ', '_');
        const rawV = typeof tx.unitSize === 'number' ? tx.unitSize : parseFloat(tx.unitSize) || 0;
        const targetUnit = itemUnitMap.get(tx.itemId) || 'kg';
        const v = convertToItemUnit(rawV, tx.unitType, targetUnit);
        const a = typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0;
        if (type === 'SOLD') {
          entry.soldVol += v;
          entry.soldCost += a;
        } else if (type === 'WASTAGE') {
          entry.wasteVol += v;
          entry.wasteCost += a;
        } else if (type === 'EXPIRED') {
          entry.expVol += v;
          entry.expCost += a;
        } else if (type === 'FAMILY_EATEN') {
          entry.famVol += v;
          entry.famCost += a;
        }
      }
    });

    const sorted = Array.from(map.values()).map(e => ({
      ...e,
      inVol: Math.round(e.inVol * 100) / 100,
      inCost: Math.round(e.inCost * 100) / 100,
      soldVol: Math.round(e.soldVol * 100) / 100,
      soldCost: Math.round(e.soldCost * 100) / 100,
      wasteVol: Math.round(e.wasteVol * 100) / 100,
      wasteCost: Math.round(e.wasteCost * 100) / 100,
      expVol: Math.round(e.expVol * 100) / 100,
      expCost: Math.round(e.expCost * 100) / 100,
      famVol: Math.round(e.famVol * 100) / 100,
      famCost: Math.round(e.famCost * 100) / 100
    })).sort((a, b) => a.date.localeCompare(b.date));
    return sorted;
  }, [filteredIncomingInv, filteredOutgoingInv, allInventoryItems]);

  const invDonutData = useMemo(() => {
    const items = [
      { name: 'Sold', value: invViewMode === 'volume' ? invSummary.soldVolume : invSummary.soldAmount, color: '#38bdf8', bgClass: 'bg-sky-400', vol: invSummary.soldVolume, amt: invSummary.soldAmount, count: invSummary.soldCount },
      { name: 'Wastage', value: invViewMode === 'volume' ? invSummary.wastageVolume : invSummary.wastageAmount, color: '#f59e0b', bgClass: 'bg-amber-400', vol: invSummary.wastageVolume, amt: invSummary.wastageAmount, count: invSummary.wastageCount },
      { name: 'Expired', value: invViewMode === 'volume' ? invSummary.expiredVolume : invSummary.expiredAmount, color: '#f43f5e', bgClass: 'bg-rose-500', vol: invSummary.expiredVolume, amt: invSummary.expiredAmount, count: invSummary.expiredCount },
      { name: 'Family Eaten', value: invViewMode === 'volume' ? invSummary.familyVolume : invSummary.familyAmount, color: '#a855f7', bgClass: 'bg-purple-500', vol: invSummary.familyVolume, amt: invSummary.familyAmount, count: invSummary.familyCount }
    ];
    const total = items.reduce((acc, curr) => acc + curr.value, 0) || 1;
    let accumulatedAngle = 0;
    const segments = items.map((item) => {
      const pct = (item.value / total) * 100;
      const angle = (item.value / total) * 360;
      const startAngle = accumulatedAngle;
      accumulatedAngle += angle;
      return {
        ...item,
        pct: Math.round(pct * 10) / 10,
        startAngle,
        angle
      };
    });
    return { segments, total: items.reduce((acc, curr) => acc + curr.value, 0) };
  }, [invSummary, invViewMode]);

  const invItemBreakdown = useMemo(() => {
    const map = new Map<number, {
      itemId: number;
      name: string;
      category: string;
      unit: string;
      inVol: number;
      inCost: number;
      soldVol: number;
      soldAmt: number;
      wasteVol: number;
      wasteAmt: number;
      expVol: number;
      expAmt: number;
      famVol: number;
      famAmt: number;
    }>();

    const relevantItems = allInventoryItems.filter(it => matchesInvItem(it.id));
    relevantItems.forEach(it => {
      map.set(it.id, {
        itemId: it.id,
        name: it.name,
        category: it.category,
        unit: it.defaultUnit,
        inVol: 0,
        inCost: 0,
        soldVol: 0,
        soldAmt: 0,
        wasteVol: 0,
        wasteAmt: 0,
        expVol: 0,
        expAmt: 0,
        famVol: 0,
        famAmt: 0
      });
    });

    filteredIncomingInv.forEach((tx: any) => {
      if (map.has(tx.itemId)) {
        const it = map.get(tx.itemId)!;
        const rawV = typeof tx.unitSize === 'number' ? tx.unitSize : parseFloat(tx.unitSize) || 0;
        const v = convertToItemUnit(rawV, tx.unitType, it.unit);
        it.inVol += v;
        it.inCost += typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0;
      }
    });

    filteredOutgoingInv.forEach((tx: any) => {
      if (map.has(tx.itemId)) {
        const it = map.get(tx.itemId)!;
        const type = (tx.transactionType || '').toUpperCase().replace(' ', '_');
        const rawV = typeof tx.unitSize === 'number' ? tx.unitSize : parseFloat(tx.unitSize) || 0;
        const v = convertToItemUnit(rawV, tx.unitType, it.unit);
        const a = typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0;
        if (type === 'SOLD') {
          it.soldVol += v;
          it.soldAmt += a;
        } else if (type === 'WASTAGE') {
          it.wasteVol += v;
          it.wasteAmt += a;
        } else if (type === 'EXPIRED') {
          it.expVol += v;
          it.expAmt += a;
        } else if (type === 'FAMILY_EATEN') {
          it.famVol += v;
          it.famAmt += a;
        }
      }
    });

    return Array.from(map.values()).map(it => {
      const net = it.inVol - (it.soldVol + it.wasteVol + it.expVol + it.famVol);
      return {
        ...it,
        inVol: Math.round(it.inVol * 100) / 100,
        inCost: Math.round(it.inCost * 100) / 100,
        soldVol: Math.round(it.soldVol * 100) / 100,
        soldAmt: Math.round(it.soldAmt * 100) / 100,
        wasteVol: Math.round(it.wasteVol * 100) / 100,
        wasteAmt: Math.round(it.wasteAmt * 100) / 100,
        expVol: Math.round(it.expVol * 100) / 100,
        expAmt: Math.round(it.expAmt * 100) / 100,
        famVol: Math.round(it.famVol * 100) / 100,
        famAmt: Math.round(it.famAmt * 100) / 100,
        netVol: Math.round(net * 100) / 100
      };
    }).filter(it => {
      if (!invTableSearch) return true;
      const q = invTableSearch.toLowerCase();
      return it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q);
    }).sort((a, b) => (b.inVol + b.soldVol + b.wasteVol) - (a.inVol + a.soldVol + a.wasteVol));
  }, [allInventoryItems, selectedInventoryItemIds, filteredIncomingInv, filteredOutgoingInv, invTableSearch]);

  const invActiveUnitLabel = selectedInventoryItemIds.length === 1
    ? (allInventoryItems.find(i => i.id === selectedInventoryItemIds[0])?.defaultUnit || 'units')
    : 'units';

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
        /* Sleek horizontal scrollbar for tabs */
        .tabs-scrollbar::-webkit-scrollbar {
          height: 6px;
        }
        .tabs-scrollbar::-webkit-scrollbar-track {
          background: rgba(24, 24, 27, 0.6);
          border-radius: 9999px;
        }
        .tabs-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(82, 82, 91, 0.8);
          border-radius: 9999px;
        }
        .tabs-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #facc15;
        }
      `}</style>

      {/* =========================================================================
          TOP NAVIGATION TABS (HORIZONTAL SCROLLABLE - NEVER WRAPS)
          ========================================================================= */}
      <div className="w-full overflow-x-auto pb-2 scrollbar-thin tabs-scrollbar">
        <div className="flex items-center gap-2 bg-zinc-950 p-1.5 rounded-2xl border border-zinc-900 shadow-2xl w-max flex-nowrap">
          <button
            type="button"
            onClick={() => setActiveTab('timeslot')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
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
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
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
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'profit_expenses'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Scale className="w-4 h-4" />
            <span>Profit and expenses</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('platform_wise')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'platform_wise'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Platform wise</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('minute_based')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'minute_based'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Timer className="w-4 h-4" />
            <span>Minute report</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('hour_based')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'hour_based'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Hour based</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('week_based')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'week_based'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Week based</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('forecast')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'forecast'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Projections & Forecast</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
              activeTab === 'forecast' ? 'bg-black/20 text-black' : 'bg-yellow-400/20 text-yellow-400'
            }`}>
              AI Future
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payout')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'payout'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Payouts & Profit</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
              activeTab === 'payout' ? 'bg-black/20 text-black' : 'bg-yellow-400/20 text-yellow-400'
            }`}>
              5-Line
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'inventory'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>Inventory</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
              activeTab === 'inventory' ? 'bg-black/20 text-black' : 'bg-yellow-400/20 text-yellow-400'
            }`}>
              Live
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('price_history')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'price_history'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>Price History</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
              activeTab === 'price_history' ? 'bg-black/20 text-black' : 'bg-yellow-400/20 text-yellow-400'
            }`}>
              Analytics
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('food_performance')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'food_performance'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Utensils className="w-4 h-4" />
            <span>Food Performance</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
              activeTab === 'food_performance' ? 'bg-black/20 text-black' : 'bg-yellow-400/20 text-yellow-400'
            }`}>
              4-Line
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('best_combos')}
            className={`flex items-center gap-2 px-4 md:px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'best_combos'
                ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/80'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Best Combo Orders</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
              activeTab === 'best_combos' ? 'bg-black/20 text-black' : 'bg-yellow-400/20 text-yellow-400'
            }`}>
              AI Combos
            </span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          TIME SLOT DISTRIBUTION & METRICS BREAKDOWN
          ========================================================================= */}
      {activeTab === 'timeslot' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
        
        {/* Section 1 Controls Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pb-5 border-b border-zinc-900">
            
            {/* Year Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
              <select
                value={s1SelectedYear}
                onChange={(e) => {
                  setS1SelectedYear(e.target.value);
                  setS1DateFilter('all');
                }}
                className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                  s1DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                }`}
              >
                <option value="ALL">All Years</option>
                {s1AvailableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Month Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
              <select
                value={s1SelectedMonth}
                onChange={(e) => {
                  setS1SelectedMonth(e.target.value);
                  setS1DateFilter('all');
                }}
                className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                  s1DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                }`}
              >
                <option value="ALL">All Months</option>
                {s1AvailableMonths.map((mIdx) => (
                  <option key={mIdx} value={mIdx}>
                    {MONTH_NAMES[mIdx]}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Day Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Select Day:</span>
              <select
                value={s1SelectedDay}
                onChange={(e) => setS1SelectedDay(e.target.value)}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
              >
                {DAY_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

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
                onClick={() => setS1Metric('payout')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  s1Metric === 'payout'
                    ? 'bg-sky-400 text-black shadow-md font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Payout (₹)</span>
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
                      {s1Metric === 'count' ? 'Total Orders' : s1Metric === 'sales' ? 'Total Sales' : s1Metric === 'payout' ? 'Total Payout' : 'Total Profit'}
                    </span>
                    <span className={`text-xl md:text-2xl font-bold ${s1Metric === 'payout' ? 'text-sky-400' : 'text-yellow-400'} tracking-tight transition-all duration-300`}>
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
                    <linearGradient id="barSkyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#0284c7" />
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
                          fill={s1Metric === 'profit' ? 'url(#barWhiteGrad)' : s1Metric === 'payout' ? 'url(#barSkyGrad)' : 'url(#barYellowGrad)'}
                          stroke={isHovered ? '#ffffff' : isPeak ? (s1Metric === 'payout' ? '#38bdf8' : '#facc15') : 'none'}
                          strokeWidth={isHovered ? '2' : isPeak ? '1.5' : '0'}
                          className="animate-bar-smooth transition-all duration-300"
                          style={{
                            animationDelay: `${i * 60}ms`,
                            filter: isHovered ? (s1Metric === 'payout' ? 'drop-shadow(0 0 10px rgba(56,189,248,0.7))' : 'drop-shadow(0 0 10px rgba(250,204,21,0.7))') : 'none'
                          }}
                        />

                        {/* Top Value Label */}
                        <text
                          x={x + barW / 2}
                          y={Math.max(y - 8, 15)}
                          textAnchor="middle"
                          fill={isPeak ? (s1Metric === 'payout' ? '#38bdf8' : '#facc15') : '#ffffff'}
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
                  Showing <span className={`${s1Metric === 'payout' ? 'text-sky-400' : 'text-yellow-400'} font-semibold`}>{s1Metric.toUpperCase()}</span> distribution across operating segments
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

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-zinc-800">
                      <div>
                        <span className="text-[10px] text-zinc-400 block uppercase font-semibold">Orders</span>
                        <span className="text-sm font-bold text-white">{data.count}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block uppercase font-semibold">Sales</span>
                        <span className="text-sm font-bold text-yellow-400">{formatShortINR(data.sales)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block uppercase font-semibold">Payout</span>
                        <span className="text-sm font-bold text-sky-400">{formatShortINR(data.payout)}</span>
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
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-800/80">
                <span className="text-xs text-zinc-400">Total Payout:</span>
                <span className="text-sm font-bold text-sky-400">{formatINR(s1Totals.payout)}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-xs text-zinc-400">Net Estimated Profit:</span>
                <span className="text-sm font-bold text-white">{formatINR(s1Totals.profit)}</span>
              </div>
            </div>

          </div>

        </div>

        {/* Operating Slots Summary Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 pt-1">
          {TIME_SLOTS.map((slot) => {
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
                    <span>Payout:</span>
                    <span className="font-bold text-sky-400">{formatShortINR(data.payout)}</span>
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

            {/* Select Day Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Select Day:</span>
              <select
                value={s2SelectedDay}
                onChange={(e) => setS2SelectedDay(e.target.value)}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
              >
                {DAY_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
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
                  onChange={(e) => {
                    setS3SelectedYear(e.target.value);
                    setS3DateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    s3DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                  title={s3DateFilter !== 'all' ? 'Select year (switches period to month view)' : 'Select year'}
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
                  onChange={(e) => {
                    setS3SelectedMonth(e.target.value);
                    setS3DateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    s3DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                  title={s3DateFilter !== 'all' ? 'Select month (switches period to month view)' : 'Select month'}
                >
                  <option value="ALL">All Months</option>
                  {s3AvailableMonths.map((mIdx) => (
                    <option key={mIdx} value={mIdx}>
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Day Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Select Day:</span>
                <select
                  value={s3SelectedDay}
                  onChange={(e) => setS3SelectedDay(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition"
                >
                  {DAY_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Period / Date Filter (Today, Yesterday, This Week, This Month, Custom Date) */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Date:</span>
                <select
                  value={s3DateFilter}
                  onChange={(e) => setS3DateFilter(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="all">All (Month / Year)</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="this_week">This Week</option>
                  <option value="this_month">This Month</option>
                  <option value="custom">Custom Date (From - To)...</option>
                </select>
              </div>

              {/* Custom Date Range Pickers (From & To) */}
              {s3DateFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 animate-fade-in">
                  <Calendar className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">From:</span>
                    <input
                      type="date"
                      value={s3FromDate}
                      onChange={(e) => setS3FromDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                  <span className="text-zinc-600 font-bold">•</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">To:</span>
                    <input
                      type="date"
                      value={s3ToDate}
                      onChange={(e) => setS3ToDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* 3. Expense Material Type Filter (All / Inventory / Packaging / Staff Salary) */}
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
                <button
                  type="button"
                  onClick={() => setS3ExpenseType('salary')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    s3ExpenseType === 'salary'
                      ? 'bg-purple-500 text-white font-bold'
                      : 'text-zinc-400 hover:text-purple-400'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  <span>Staff Salary</span>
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
                {s3Totals.expenseCount} items ({s3ExpenseType === 'ALL' ? 'All Expenses' : s3ExpenseType === 'inventory' ? 'Inventory' : s3ExpenseType === 'packaging' ? 'Packaging' : 'Staff Salary'})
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
                {s3Totals.isSurplus ? 'Profit exceeds procurement & salary costs' : 'Procurement & salary costs exceed profit'}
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
                  ({s3ExpenseType === 'ALL' ? 'All Expenses' : s3ExpenseType === 'inventory' ? 'Inventory Only' : s3ExpenseType === 'packaging' ? 'Packaging Only' : 'Staff Salary Only'})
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

      {/* =========================================================================
          SECTION 4: PLATFORM WISE MULTI-CHANNEL REPORTING
          Multi-line SVG trajectory graph for each delivery platform / channel
          ========================================================================= */}
      {activeTab === 'platform_wise' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
          
          {/* Controls Bar: Year, Month, Date Presets, Metric Toggle, Platform Chips */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-zinc-900">
            <div className="flex flex-wrap items-center gap-2.5">
              
              {/* Year Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
                <select
                  value={s4SelectedYear}
                  onChange={(e) => {
                    setS4SelectedYear(e.target.value);
                    setS4DateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    s4DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                  title={s4DateFilter !== 'all' ? 'Select year (switches period to month view)' : 'Select year'}
                >
                  <option value="ALL">All Years</option>
                  {s4AvailableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Month Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
                <select
                  value={s4SelectedMonth}
                  onChange={(e) => {
                    setS4SelectedMonth(e.target.value);
                    setS4DateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    s4DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                  title={s4DateFilter !== 'all' ? 'Select month (switches period to month view)' : 'Select month'}
                >
                  <option value="ALL">All Months</option>
                  {s4AvailableMonths.map((mIdx) => (
                    <option key={mIdx} value={mIdx}>
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Day Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Select Day:</span>
                <select
                  value={s4SelectedDay}
                  onChange={(e) => setS4SelectedDay(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition"
                >
                  {DAY_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Filter Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Date:</span>
                <select
                  value={s4DateFilter}
                  onChange={(e) => setS4DateFilter(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="all">All (Month / Year)</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="this_week">This Week</option>
                  <option value="this_month">This Month</option>
                  <option value="custom">Custom Date (From - To)...</option>
                </select>
              </div>

              {/* Custom Date Range Pickers */}
              {s4DateFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 animate-fade-in">
                  <Calendar className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">From:</span>
                    <input
                      type="date"
                      value={s4FromDate}
                      onChange={(e) => setS4FromDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                  <span className="text-zinc-600 font-bold">•</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">To:</span>
                    <input
                      type="date"
                      value={s4ToDate}
                      onChange={(e) => setS4ToDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Metric Toggle: Orders vs Sales vs Profit */}
              <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setS4Metric('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s4Metric === 'orders'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Orders (Count)
                </button>
                <button
                  type="button"
                  onClick={() => setS4Metric('sales')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s4Metric === 'sales'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Gross Sales (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setS4Metric('profit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s4Metric === 'profit'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Profit (₹)
                </button>
              </div>

            </div>

            {/* Refresh */}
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

          {/* Platform Toggle Chips Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-1 pb-1">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide mr-1">Channels:</span>
            <button
              type="button"
              onClick={selectAllS4Platforms}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                s4ActivePlatforms.size === availablePlatforms.length
                  ? 'bg-zinc-800 text-white border-zinc-600 shadow-sm'
                  : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              All Channels ({availablePlatforms.length})
            </button>
            {availablePlatforms.map((plat, idx) => {
              const theme = getPlatformTheme(plat, idx);
              const isSelected = s4ActivePlatforms.has(plat);
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => toggleS4Platform(plat)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                    isSelected
                      ? `${theme.bg} ${theme.text} ${theme.border} ring-1 ring-current shadow-md scale-105`
                      : 'bg-zinc-900/40 text-zinc-500 border-zinc-800/80 opacity-40 hover:opacity-80'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: theme.stroke }}
                  />
                  <span>{plat}</span>
                </button>
              );
            })}
          </div>

          {/* 5 Summary KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {/* Card 1: Total Orders */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition ${
              s4Metric === 'orders' ? 'border-yellow-400/40 bg-yellow-400/5' : 'border-zinc-900'
            }`}>
              <span className="text-xs text-zinc-400 uppercase font-medium">Total Orders</span>
              <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight block">
                {s4Totals.totalOrders}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Across {s4ActivePlatforms.size} active platform channels
              </span>
            </div>

            {/* Card 2: Top Platform */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Top Platform</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-yellow-400/20 text-yellow-400">
                  {s4Totals.topPlatformShare}% Share
                </span>
              </div>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block truncate">
                {s4Totals.topPlatform}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                {s4Totals.topPlatformOrders} orders recorded
              </span>
            </div>

            {/* Card 3: Total Platform Sales */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition ${
              s4Metric === 'sales' ? 'border-yellow-400/40 bg-yellow-400/5' : 'border-zinc-900'
            }`}>
              <span className="text-xs text-zinc-400 uppercase font-medium">Platform Revenue</span>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
                {formatINR(s4Totals.totalSales)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Gross billing volume
              </span>
            </div>

            {/* Card 4: Platform Net Profit */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition ${
              s4Metric === 'profit' ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-zinc-900'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Platform Profit</span>
                {s4Totals.totalSales > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-emerald-400/20 text-emerald-400">
                    {Math.round((s4Totals.totalProfit / s4Totals.totalSales) * 100)}% Margin
                  </span>
                )}
              </div>
              <span className="text-xl md:text-2xl font-bold text-emerald-400 tracking-tight block">
                {formatINR(s4Totals.totalProfit)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Net channel profit
              </span>
            </div>

            {/* Card 5: Active Channels */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1 col-span-2 md:col-span-1">
              <span className="text-xs text-zinc-400 uppercase font-medium">Active Channels</span>
              <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight block">
                {availablePlatforms.length} Channels
              </span>
              <span className="text-[11px] text-zinc-500 block truncate">
                {availablePlatforms.join(', ') || 'Direct'}
              </span>
            </div>
          </div>

          {/* =========================================================================
              MAIN CHART: STACKED COLUMN CHART (PLATFORM TRAJECTORY)
              ========================================================================= */}
          <div className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-yellow-400" />
                  <span className="text-sm md:text-base font-bold text-white tracking-tight">
                    {s4ChartDisplayTitle}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5 font-medium">
                  {s4Metric === 'orders'
                    ? 'Order Volume'
                    : s4Metric === 'sales'
                    ? 'Gross Sales (₹)'
                    : 'Net Profit (₹)'}
                </p>
              </div>

              {/* Compact Legend */}
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                {orderedPlatforms.map((plat, idx) => {
                  const theme = getPlatformTheme(plat, idx);
                  const isActive = s4ActivePlatforms.has(plat);
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => toggleS4Platform(plat)}
                      className={`flex items-center gap-1.5 cursor-pointer transition-all duration-150 ${
                        isActive ? 'opacity-100' : 'opacity-35 hover:opacity-75'
                      }`}
                      title={`Click to toggle ${plat}`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: theme.stroke }}
                      />
                      <span className="text-zinc-300 font-medium">{plat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SVG Stacked Column Viewport */}
            <div className="relative w-full overflow-x-auto">
              <svg
                key={s4AnimationKey}
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-72 overflow-visible select-none"
                onMouseLeave={() => setS4HoverIndex(null)}
              >
                {/* Y-Axis Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                  const y = padTop + chartH - pct * chartH;
                  const val = pct * s4MaxVal;
                  const label = s4Metric === 'orders' ? Math.round(val) : formatShortINR(val);

                  return (
                    <g key={idx}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgW - padRight}
                        y2={y}
                        stroke="#27272a"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 10}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="#71717a"
                        fontSize="9.5"
                        fontFamily="'Poppins', sans-serif"
                        fontWeight="600"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {/* Baseline Axis Line */}
                <line
                  x1={padLeft}
                  y1={padTop + chartH}
                  x2={svgW - padRight}
                  y2={padTop + chartH}
                  stroke="#3f3f46"
                  strokeWidth="1"
                />

                {/* Stacked Columns & Inactive Indicators */}
                {s4Points.map((pt, i) => {
                  const slotW = chartW / s4Points.length;
                  const barW = Math.max(
                    Math.min(slotW * 0.72, 34),
                    slotW > 12 ? 8 : Math.max(slotW - 2, 2)
                  );
                  const centerX = padLeft + (i + 0.5) * slotW;
                  const colX = centerX - barW / 2;
                  const baselineY = padTop + chartH;
                  const isHovered = s4HoverIndex === i;

                  // Label sampling to avoid collision on dense monthly views
                  const totalCount = s4Points.length;
                  const showXLabel =
                    totalCount <= 12
                      ? true
                      : totalCount <= 20
                      ? i % 2 === 0 || i === totalCount - 1
                      : totalCount <= 32
                      ? i === 0 || (i + 1) % 5 === 0 || i === totalCount - 1
                      : i === 0 || i % Math.ceil(totalCount / 10) === 0 || i === totalCount - 1;

                  // Calculate total for this day across active platforms
                  let dayActiveTotal = 0;
                  orderedPlatforms.forEach((p) => {
                    if (s4ActivePlatforms.has(p)) {
                      const v = pt.platformValues[p];
                      dayActiveTotal +=
                        s4Metric === 'orders'
                          ? v?.orders || 0
                          : s4Metric === 'sales'
                          ? v?.sales || 0
                          : v?.profit || 0;
                    }
                  });

                  // Identify top-most non-zero platform segment for rounded corners
                  const activeNonZeroPlatforms = orderedPlatforms.filter((p) => {
                    if (!s4ActivePlatforms.has(p)) return false;
                    const v = pt.platformValues[p];
                    const amt =
                      s4Metric === 'orders'
                        ? v?.orders || 0
                        : s4Metric === 'sales'
                        ? v?.sales || 0
                        : v?.profit || 0;
                    return amt > 0;
                  });
                  const topPlatformName =
                    activeNonZeroPlatforms.length > 0
                      ? activeNonZeroPlatforms[activeNonZeroPlatforms.length - 1]
                      : null;

                  let currentY = baselineY;

                  return (
                    <g key={i}>
                      {/* Hover column background highlight */}
                      {isHovered && (
                        <rect
                          x={padLeft + i * slotW}
                          y={padTop}
                          width={slotW}
                          height={chartH}
                          fill="#ffffff"
                          fillOpacity="0.04"
                          rx="4"
                          pointerEvents="none"
                        />
                      )}

                      {/* Inactive / Zero baseline tick */}
                      {dayActiveTotal <= 0 ? (
                        <rect
                          x={colX}
                          y={baselineY - 2}
                          width={barW}
                          height={2}
                          fill="#27272a"
                          rx="1"
                          opacity="0.6"
                        />
                      ) : (
                        /* Stacked segments for active platforms */
                        orderedPlatforms.map((plat, pIdx) => {
                          if (!s4ActivePlatforms.has(plat)) return null;

                          const val = pt.platformValues[plat];
                          const amount =
                            s4Metric === 'orders'
                              ? val?.orders || 0
                              : s4Metric === 'sales'
                              ? val?.sales || 0
                              : val?.profit || 0;

                          if (amount <= 0) return null;

                          const theme = getPlatformTheme(plat, pIdx);
                          const segH = (amount / s4MaxVal) * chartH;
                          const segY = currentY - segH;
                          currentY = segY;

                          const isTop = plat === topPlatformName;

                          return (
                            <rect
                              key={plat}
                              x={colX}
                              y={segY}
                              width={barW}
                              height={Math.max(segH, 1)}
                              fill={theme.stroke}
                              rx={isTop ? 3 : 0}
                              ry={isTop ? 3 : 0}
                              stroke="#09090b"
                              strokeWidth="0.5"
                              className="transition-all duration-300 ease-out"
                            />
                          );
                        })
                      )}

                      {/* X-Axis Date Label */}
                      {showXLabel && (
                        <text
                          x={centerX}
                          y={baselineY + 18}
                          textAnchor="middle"
                          fill={isHovered ? '#facc15' : '#71717a'}
                          fontSize="9.5"
                          fontFamily="'Poppins', sans-serif"
                          fontWeight={isHovered ? '600' : '400'}
                        >
                          {pt.label}
                        </text>
                      )}

                      {/* Transparent Hover Hit Area for complete date coverage */}
                      <rect
                        x={padLeft + i * slotW}
                        y={padTop}
                        width={slotW}
                        height={chartH + 30}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setS4HoverIndex(i)}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Floating Tooltip */}
              {s4HoverIndex !== null && s4Points[s4HoverIndex] && (() => {
                const pt = s4Points[s4HoverIndex];
                const slotW = chartW / s4Points.length;
                const centerX = padLeft + (s4HoverIndex + 0.5) * slotW;
                const tooltipLeft = Math.min(Math.max(centerX, 130), svgW - 140);

                let dayActiveTotal = 0;
                let dayActiveOrders = 0;
                let dayActiveSales = 0;
                let dayActiveProfit = 0;

                orderedPlatforms.forEach((p) => {
                  if (s4ActivePlatforms.has(p)) {
                    const v = pt.platformValues[p] || { orders: 0, sales: 0, profit: 0 };
                    dayActiveOrders += v.orders;
                    dayActiveSales += v.sales;
                    dayActiveProfit += v.profit;
                    dayActiveTotal +=
                      s4Metric === 'orders'
                        ? v.orders
                        : s4Metric === 'sales'
                        ? v.sales
                        : v.profit;
                  }
                });

                return (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${tooltipLeft}px`,
                      top: '12px',
                      transform: 'translateX(-50%)'
                    }}
                    className="bg-zinc-950/95 border border-zinc-700/80 rounded-2xl p-3.5 shadow-2xl space-y-2 min-w-[220px] pointer-events-none z-30 text-xs backdrop-blur-md animate-fade-in"
                  >
                    <div className="border-b border-zinc-800 pb-1.5 flex items-center justify-between">
                      <span className="font-bold text-white text-xs">{pt.dateStr || pt.label}</span>
                      <span className="text-yellow-400 font-extrabold text-xs px-2 py-0.5 rounded bg-yellow-400/10 border border-yellow-400/20">
                        {s4Metric === 'orders'
                          ? `${dayActiveOrders} ${dayActiveOrders === 1 ? 'order' : 'orders'}`
                          : s4Metric === 'sales'
                          ? formatINR(dayActiveSales)
                          : formatINR(dayActiveProfit)}
                      </span>
                    </div>

                    <div className="space-y-1 pt-0.5">
                      {orderedPlatforms.map((plat, idx) => {
                        if (!s4ActivePlatforms.has(plat)) return null;

                        const theme = getPlatformTheme(plat, idx);
                        const val = pt.platformValues[plat] || { orders: 0, sales: 0, profit: 0 };
                        const amount =
                          s4Metric === 'orders'
                            ? val.orders
                            : s4Metric === 'sales'
                            ? val.sales
                            : val.profit;
                        const sharePct =
                          dayActiveTotal > 0 ? Math.round((amount / dayActiveTotal) * 100) : 0;

                        return (
                          <div
                            key={plat}
                            className="flex justify-between items-center text-xs font-semibold"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: theme.stroke }}
                              />
                              <span className="text-zinc-200">{plat}:</span>
                            </div>
                            <div className="flex items-center gap-1.5 font-mono">
                              <span className="font-bold text-white">
                                {s4Metric === 'orders' ? amount : formatINR(amount)}
                              </span>
                              <span className="text-zinc-400 text-[10.5px]">({sharePct}%)</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-zinc-800/80 flex justify-between items-center text-[11px] text-zinc-400">
                      {s4Metric === 'orders' ? (
                        <>
                          <span>Sales: <strong className="text-zinc-200 font-mono">{formatINR(dayActiveSales)}</strong></span>
                          <span>Profit: <strong className="text-emerald-400 font-mono">{formatINR(dayActiveProfit)}</strong></span>
                        </>
                      ) : s4Metric === 'sales' ? (
                        <>
                          <span>Orders: <strong className="text-white font-mono">{dayActiveOrders}</strong></span>
                          <span>Profit: <strong className="text-emerald-400 font-mono">{formatINR(dayActiveProfit)}</strong></span>
                        </>
                      ) : (
                        <>
                          <span>Orders: <strong className="text-white font-mono">{dayActiveOrders}</strong></span>
                          <span>Sales: <strong className="text-zinc-200 font-mono">{formatINR(dayActiveSales)}</strong></span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="text-xs text-zinc-500 text-center pt-1 border-t border-zinc-900 flex items-center justify-center gap-2">
              <span>Tip: Select or deselect platforms above to compare channels. Dynamic with Orders, Gross Sales, and Profit.</span>
            </div>
          </div>

          {/* =========================================================================
              SECOND VISUALIZATION: PLATFORM PERFORMANCE (HORIZONTAL BARS)
              ========================================================================= */}
          <div className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-yellow-400" />
                  <span className="text-sm md:text-base font-bold text-white tracking-tight">
                    Platform Performance
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Ranked channel comparison · {s4Metric === 'orders' ? 'Order Volume' : s4Metric === 'sales' ? 'Gross Sales' : 'Net Channel Profit'}
                </p>
              </div>

              {/* Metric Toggle: [ Orders ] [ Gross Sales ] [ Profit ] */}
              <div className="flex items-center bg-zinc-900/90 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setS4Metric('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s4Metric === 'orders'
                      ? 'bg-yellow-400 text-black font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Orders
                </button>
                <button
                  type="button"
                  onClick={() => setS4Metric('sales')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s4Metric === 'sales'
                      ? 'bg-yellow-400 text-black font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Gross Sales
                </button>
                <button
                  type="button"
                  onClick={() => setS4Metric('profit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s4Metric === 'profit'
                      ? 'bg-yellow-400 text-black font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Profit
                </button>
              </div>
            </div>

            {/* Horizontal Bar Breakdown Cards */}
            <div className="space-y-3 pt-1">
              {sortedPlatforms.map((item) => {
                const theme = item.theme;
                const pctOfMax = maxPerfVal > 0 ? (item.val / maxPerfVal) * 100 : 0;
                const pctOfTotalOrders =
                  s4Totals.totalOrders > 0
                    ? Math.round((item.stat.orders / s4Totals.totalOrders) * 100)
                    : 0;

                return (
                  <div
                    key={item.plat}
                    onClick={() => toggleS4Platform(item.plat)}
                    className="group p-3.5 md:p-4 rounded-2xl border bg-zinc-900/50 border-zinc-900 hover:border-zinc-800 transition-all duration-200 cursor-pointer"
                    title={`Click to toggle ${item.plat}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: theme.stroke }}
                        />
                        <span className="text-sm font-bold text-white group-hover:text-yellow-400 transition-colors">
                          {item.plat}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700/40">
                          {pctOfTotalOrders}% of active
                        </span>
                      </div>

                      <div className="flex items-center gap-3 md:gap-5 text-xs">
                        <span className="text-zinc-400 hidden sm:inline">
                          Gross: <strong className="text-zinc-200 font-mono">{formatINR(item.stat.sales)}</strong>
                        </span>
                        <span className="text-zinc-400 hidden sm:inline">
                          Profit: <strong className="text-emerald-400 font-mono">{formatINR(item.stat.profit)}</strong>
                        </span>
                        <div className="text-right min-w-[75px]">
                          <span className="text-base font-black text-white font-mono tracking-tight block">
                            {s4Metric === 'orders'
                              ? `${item.stat.orders}`
                              : s4Metric === 'sales'
                              ? formatINR(item.stat.sales)
                              : formatINR(item.stat.profit)}
                          </span>
                          <span className="text-[10px] text-zinc-500 uppercase font-semibold block">
                            {s4Metric === 'orders'
                              ? item.stat.orders === 1 ? 'order' : 'orders'
                              : s4Metric === 'sales' ? 'sales' : 'profit'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Progress Track and Bar */}
                    <div className="w-full bg-zinc-950/80 h-3.5 rounded-full overflow-hidden p-0.5 border border-zinc-800/80">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${Math.max(pctOfMax, item.val > 0 ? 3 : 0)}%`,
                          backgroundColor: theme.stroke,
                          boxShadow: `0 0 12px ${theme.stroke}55`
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

      {/* =========================================================================
          MINUTE REPORT: 60-MINUTE ORDER INFLUX & ANALOG CLOCK VISUALIZATION
          Identifies exact peak minutes of order influx with interactive clock hands
          ========================================================================= */}
      {activeTab === 'minute_based' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-6">
          
          {/* Controls & Filter Bar */}
          <div className="space-y-4 pb-5 border-b border-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-lg shadow-yellow-400/5">
                    <Timer className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg md:text-xl font-black text-white tracking-tight flex items-center gap-2">
                      Minute-of-Hour Influx & Velocity
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-400 border border-yellow-400/30">
                        Clock Visualization
                      </span>
                      {minSelectedDay !== 'ALL' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-400 text-black border border-yellow-400 capitalize">
                          {minSelectedDay === 'weekdays' ? 'Weekdays' : minSelectedDay === 'weekends' ? 'Weekends' : minSelectedDay}
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Pinpoint the exact minute (:00 to :59) orders flood into your kitchen across all operating hours
                    </p>
                  </div>
                </div>
              </div>

              {/* Metric View Switcher */}
              <div className="flex items-center gap-2 bg-zinc-900/90 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setMinMetric('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    minMetric === 'orders'
                      ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/20'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                  }`}
                >
                  Order Count
                </button>
                <button
                  type="button"
                  onClick={() => setMinMetric('sales')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    minMetric === 'sales'
                      ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/20'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                  }`}
                >
                  Gross Sales (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setMinMetric('profit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    minMetric === 'profit'
                      ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/20'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                  }`}
                >
                  Net Profit (₹)
                </button>
              </div>
            </div>

            {/* Filter Bar (Matching Week-based: Year, Month, Timeframe, Platform, Custom Date) */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              
              {/* Year Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
                <select
                  value={minSelectedYear}
                  onChange={(e) => {
                    setMinSelectedYear(e.target.value);
                    setMinDateFilter('all');
                  }}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Years</option>
                  {minAvailableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Month Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
                <select
                  value={minSelectedMonth}
                  onChange={(e) => {
                    setMinSelectedMonth(e.target.value);
                    setMinDateFilter('all');
                  }}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Months</option>
                  {minAvailableMonths.map((mIdx) => (
                    <option key={mIdx} value={mIdx}>
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Day Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Select Day:</span>
                <select
                  value={minSelectedDay}
                  onChange={(e) => {
                    setMinSelectedDay(e.target.value);
                    if (e.target.value !== 'ALL' && (minDateFilter === 'today' || minDateFilter === 'yesterday')) {
                      setMinDateFilter('all');
                    }
                  }}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Days</option>
                  <option value="weekdays">Weekdays</option>
                  <option value="weekends">Weekends</option>
                  <option value="monday">Monday</option>
                  <option value="tuesday">Tuesday</option>
                  <option value="wednesday">Wednesday</option>
                  <option value="thursday">Thursday</option>
                  <option value="friday">Friday</option>
                  <option value="saturday">Saturday</option>
                  <option value="sunday">Sunday</option>
                </select>
              </div>

              {/* Delivery Platform Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Platform:</span>
                <select
                  value={minSelectedPlatform}
                  onChange={(e) => setMinSelectedPlatform(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Platforms</option>
                  {availablePlatforms.map((plat) => (
                    <option key={plat} value={plat}>
                      {plat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Filter Pills */}
              <div className="flex flex-wrap items-center gap-1 bg-zinc-900/60 p-1 rounded-xl border border-zinc-800">
                {[
                  { key: 'all', label: 'All Time' },
                  { key: 'today', label: 'Today' },
                  { key: 'yesterday', label: 'Yesterday' },
                  { key: 'this_week', label: 'This Week' },
                  { key: 'custom', label: 'Custom' }
                ].map((df) => (
                  <button
                    key={df.key}
                    type="button"
                    onClick={() => {
                      setMinDateFilter(df.key);
                      if (df.key !== 'all' && df.key !== 'custom') {
                        setMinSelectedYear('ALL');
                        setMinSelectedMonth('ALL');
                        setMinSelectedDay('ALL');
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      minDateFilter === df.key
                        ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/20'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                    }`}
                  >
                    {df.label}
                  </button>
                ))}
              </div>

              {/* Custom Date Pickers */}
              {minDateFilter === 'custom' && (
                <div className="flex items-center gap-2 animate-fade-in">
                  <div className="flex items-center gap-1.5 bg-zinc-900/80 border border-zinc-800 rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] text-zinc-400 font-medium">From:</span>
                    <input
                      type="date"
                      value={minFromDate}
                      onChange={(e) => setMinFromDate(e.target.value)}
                      className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 bg-zinc-900/80 border border-zinc-800 rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] text-zinc-400 font-medium">To:</span>
                    <input
                      type="date"
                      value={minToDate}
                      onChange={(e) => setMinToDate(e.target.value)}
                      className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* 4 Headline KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            
            {/* Card 1: Peak Influx Minute */}
            <div className="p-4 rounded-2xl border border-yellow-500/30 bg-yellow-500/10 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-yellow-400" />
                  Peak Minute of Hour
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-400 font-extrabold border border-yellow-400/30">
                  HIGHEST SURGE
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <div className="text-2xl font-black text-white tracking-tight">
                  {minuteReportData.peakMinute.val > 0
                    ? `Minute :${String(minuteReportData.peakMinute.minute).padStart(2, '0')}`
                    : '—'}
                </div>
                <div className="text-xs text-yellow-400 font-bold">
                  {minuteReportData.peakMinute.val > 0
                    ? `(${minuteReportData.peakMinute.pctOfTotal}% of volume)`
                    : ''}
                </div>
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                {minuteReportData.peakMinute.val > 0
                  ? `${minuteReportData.peakMinute.orderCount} orders · ${formatINR(minuteReportData.peakMinute.sales)} gross sales`
                  : 'No orders recorded in period'}
              </div>
            </div>

            {/* Card 2: Peak Surge Quarter */}
            <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  Busiest 15-Min Quarter
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-400 font-extrabold border border-emerald-400/30">
                  {minuteReportData.peakQuarter.label}
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <div className="text-2xl font-black text-white tracking-tight">
                  {minuteReportData.peakQuarter.timeRange}
                </div>
                <div className="text-xs text-emerald-400 font-bold">
                  {minuteReportData.peakQuarter.metricSum > 0
                    ? `${minuteReportData.peakQuarter.pct}% share`
                    : ''}
                </div>
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                {minuteReportData.peakQuarter.orderCount} total orders · {formatINR(minuteReportData.peakQuarter.sales)} sales
              </div>
            </div>

            {/* Card 3: Average Influx Speed */}
            <div className="p-4 rounded-2xl border border-sky-500/30 bg-sky-500/10 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-sky-400" />
                  Avg Surge Velocity
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-400 font-extrabold border border-sky-400/30">
                  ACTIVE MINUTES
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <div className="text-2xl font-black text-white tracking-tight">
                  {minuteReportData.avgOrdersActiveMinute}
                </div>
                <div className="text-xs text-zinc-400 font-semibold">orders / active min</div>
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                Across {minuteReportData.activeMinutesCount} active minute slots ({minuteReportData.totalOrders} total orders)
              </div>
            </div>

            {/* Card 4: Peak Hour Anchor */}
            <div className="p-4 rounded-2xl border border-purple-500/30 bg-purple-500/10 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-purple-400" />
                  Peak Hour Anchor
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-400/20 text-purple-400 font-extrabold border border-purple-400/30">
                  HOUR HAND
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <div className="text-2xl font-black text-white tracking-tight">
                  {minuteReportData.peakHour === 0 ? '12 AM' : minuteReportData.peakHour === 12 ? '12 PM' : minuteReportData.peakHour > 12 ? `${minuteReportData.peakHour - 12} PM` : `${minuteReportData.peakHour} AM`}
                </div>
                <div className="text-xs text-purple-400 font-bold">
                  Busiest hour of day
                </div>
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                Hour hand synchronizes with this peak operating window
              </div>
            </div>

          </div>

          {/* Main Visual Showcase: Left = Analog Clock Dial, Right = Active Minute Inspector & Rankings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* LEFT COLUMN: THE ANALOG CLOCK WITH HANDS (lg:col-span-7) */}
            <div className="lg:col-span-7 bg-zinc-900/50 border border-zinc-800/90 rounded-3xl p-5 md:p-7 flex flex-col items-center justify-center space-y-4 shadow-2xl relative overflow-hidden">
              
              {/* Clock Header Bar */}
              <div className="w-full flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-zinc-800/80">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 ring-4 ring-yellow-400/20" />
                  <span className="text-xs font-black text-white uppercase tracking-wider">
                    60-Minute Dial Visualizer
                  </span>
                </div>
                
                {/* Reset to Peak Minute action */}
                <button
                  type="button"
                  onClick={() => {
                    setMinActiveMinute(null);
                    setMinHoverMinute(null);
                  }}
                  className="flex items-center gap-1.5 text-[11px] font-bold text-yellow-400 hover:text-yellow-300 bg-yellow-400/10 hover:bg-yellow-400/20 px-2.5 py-1 rounded-lg border border-yellow-400/20 transition cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Snap Hand to Peak Minute</span>
                </button>
              </div>

              {/* The SVG Analog Clock Viewport */}
              <div className="relative w-full max-w-[480px] aspect-square flex items-center justify-center select-none py-2">
                <svg
                  viewBox="0 0 560 560"
                  className="w-full h-full overflow-visible drop-shadow-2xl"
                >
                  <defs>
                    {/* Dial Face Radial Gradient */}
                    <radialGradient id="dialFaceGrad" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#18181b" />
                      <stop offset="70%" stopColor="#0f0f12" />
                      <stop offset="100%" stopColor="#09090b" />
                    </radialGradient>

                    {/* Outer Bezel Rim Metallic Gradient */}
                    <linearGradient id="bezelRimGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#3f3f46" />
                      <stop offset="50%" stopColor="#18181b" />
                      <stop offset="100%" stopColor="#27272a" />
                    </linearGradient>

                    {/* Golden Hand Gradient */}
                    <linearGradient id="goldHandGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#fef08a" />
                      <stop offset="50%" stopColor="#facc15" />
                      <stop offset="100%" stopColor="#ca8a04" />
                    </linearGradient>

                    {/* Hour Hand Brushed Titanium Gradient */}
                    <linearGradient id="hourHandGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#f4f4f5" />
                      <stop offset="50%" stopColor="#d4d4d8" />
                      <stop offset="100%" stopColor="#71717a" />
                    </linearGradient>

                    {/* Intense Peak Glow Filter */}
                    <filter id="peakMinuteGlow" x="-50%" y="-50%" width="200%" height="200%">
                      <feGaussianBlur stdDeviation="4" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Outer Luxury Bezel Ring */}
                  <circle
                    cx="280"
                    cy="280"
                    r="255"
                    fill="url(#dialFaceGrad)"
                    stroke="url(#bezelRimGrad)"
                    strokeWidth="8"
                    className="drop-shadow-2xl"
                  />

                  {/* Inner Track Ring */}
                  <circle
                    cx="280"
                    cy="280"
                    r="242"
                    fill="none"
                    stroke="#27272a"
                    strokeWidth="1.5"
                    strokeDasharray="4 2"
                  />

                  {/* Quadrant Cross-hair Guidelines (12-6 and 9-3) */}
                  <line x1="280" y1="85" x2="280" y2="475" stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
                  <line x1="85" y1="280" x2="475" y2="280" stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />

                  {/* Inner Hub Circle Guideline */}
                  <circle
                    cx="280"
                    cy="280"
                    r="135"
                    fill="#09090b"
                    fillOpacity="0.4"
                    stroke="#27272a"
                    strokeWidth="1"
                  />

                  {/* 60 Minute Radial Activity Bars & Heatmap Ticks */}
                  {minuteReportData.minutes.map((mStat) => {
                    const m = mStat.minute;
                    const angleDeg = m * 6;
                    const angleRad = ((angleDeg - 90) * Math.PI) / 180;
                    
                    const isPeak = m === minuteReportData.peakMinute.minute && minuteReportData.peakMinute.val > 0;
                    const isTop5 = minuteReportData.topMinutes.some((t) => t.minute === m && t.val > 0);
                    const isSelected = m === minActiveMinuteData.minute;
                    
                    const ratio = minuteReportData.maxVal > 0 ? mStat.val / minuteReportData.maxVal : 0;
                    
                    // Dynamic bar length based on order volume (from 6px base up to 34px)
                    const baseRadius = 196;
                    const barLength = mStat.val > 0 ? 8 + ratio * 28 : (m % 5 === 0 ? 6 : 3);
                    const endRadius = baseRadius + barLength;
                    
                    const x1 = 280 + baseRadius * Math.cos(angleRad);
                    const y1 = 280 + baseRadius * Math.sin(angleRad);
                    const x2 = 280 + endRadius * Math.cos(angleRad);
                    const y2 = 280 + endRadius * Math.sin(angleRad);

                    // Colors
                    let strokeColor = '#3f3f46';
                    let strokeWidth = m % 5 === 0 ? 1.5 : 1;

                    if (isPeak) {
                      strokeColor = '#facc15';
                      strokeWidth = 4;
                    } else if (isSelected) {
                      strokeColor = '#38bdf8';
                      strokeWidth = 3.5;
                    } else if (isTop5) {
                      strokeColor = '#fbbf24';
                      strokeWidth = 3;
                    } else if (mStat.val > 0) {
                      strokeColor = ratio > 0.4 ? '#34d399' : '#60a5fa';
                      strokeWidth = 2;
                    }

                    return (
                      <g key={m}>
                        {/* Radial Line Bar */}
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={strokeColor}
                          strokeWidth={strokeWidth}
                          strokeLinecap="round"
                          filter={isPeak ? 'url(#peakMinuteGlow)' : undefined}
                          className="transition-all duration-300"
                        />

                        {/* Special Peak Indicator Dot at the Tip */}
                        {isPeak && (
                          <circle
                            cx={x2}
                            cy={y2}
                            r="3.5"
                            fill="#facc15"
                            filter="url(#peakMinuteGlow)"
                          />
                        )}

                        {/* Interactive Click/Hover Hit Circle for each of the 60 minutes */}
                        <circle
                          cx={280 + 210 * Math.cos(angleRad)}
                          cy={280 + 210 * Math.sin(angleRad)}
                          r="11"
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setMinHoverMinute(m)}
                          onMouseLeave={() => setMinHoverMinute(null)}
                          onClick={() => setMinActiveMinute(m)}
                        />
                      </g>
                    );
                  })}

                  {/* 12 Major Hour Numerals & Minute Badges */}
                  {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => {
                    const angleDeg = m * 6;
                    const angleRad = ((angleDeg - 90) * Math.PI) / 180;
                    const hourNum = m === 0 ? '12' : String(m / 5);
                    const minuteTag = `:${String(m).padStart(2, '0')}`;
                    
                    const numRadius = 166;
                    const nx = 280 + numRadius * Math.cos(angleRad);
                    const ny = 280 + numRadius * Math.sin(angleRad);

                    const isMajorActive = Math.abs(minActiveMinuteData.minute - m) <= 2;
                    const isMajorPeak = Math.abs(minuteReportData.peakMinute.minute - m) <= 2 && minuteReportData.peakMinute.val > 0;

                    return (
                      <g key={m} className="pointer-events-none select-none">
                        {/* Hour Number (12, 1, 2, ... 11) */}
                        <text
                          x={nx}
                          y={ny + 4}
                          textAnchor="middle"
                          fill={isMajorPeak ? '#facc15' : isMajorActive ? '#38bdf8' : '#e4e4e7'}
                          fontSize="15"
                          fontFamily="'Poppins', sans-serif"
                          fontWeight={isMajorPeak || isMajorActive ? '900' : '700'}
                          filter={isMajorPeak ? 'url(#peakMinuteGlow)' : undefined}
                        >
                          {hourNum}
                        </text>

                        {/* Small Minute Tag (:00, :05, :15...) */}
                        <text
                          x={nx}
                          y={ny + 16}
                          textAnchor="middle"
                          fill={isMajorPeak ? '#facc15' : '#71717a'}
                          fontSize="8"
                          fontFamily="'Poppins', sans-serif"
                          fontWeight="700"
                        >
                          {minuteTag}
                        </text>
                      </g>
                    );
                  })}

                  {/* =========================================================
                      THE CLOCK HANDS
                      1. Hour Hand (Peak Operating Hour Anchor)
                      2. Minute Hand (Interactive Influx Pointer)
                      ========================================================= */}

                  {/* 1. HOUR HAND (Anchor to peak operating hour) */}
                  {(() => {
                    const hrAngle = ((minuteReportData.peakHour % 12) * 30) + (minActiveMinuteData.minute / 60) * 30;
                    return (
                      <g
                        style={{
                          transform: `rotate(${hrAngle}deg)`,
                          transformOrigin: '280px 280px',
                          transition: 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)'
                        }}
                        className="pointer-events-none"
                      >
                        {/* Hour Hand Spear Silhouette */}
                        <path
                          d="M 275,280 L 277,195 L 280,165 L 283,195 L 285,280 L 282,305 L 278,305 Z"
                          fill="url(#hourHandGrad)"
                          stroke="#18181b"
                          strokeWidth="1.5"
                          style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.6))' }}
                        />
                        {/* Hour Hand Center Inlay */}
                        <line x1="280" y1="260" x2="280" y2="185" stroke="#facc15" strokeWidth="1.2" opacity="0.8" />
                      </g>
                    );
                  })()}

                  {/* 2. MINUTE HAND (The Primary Surge Pointer) */}
                  {(() => {
                    const minAngle = minActiveMinuteData.minute * 6;
                    return (
                      <g
                        style={{
                          transform: `rotate(${minAngle}deg)`,
                          transformOrigin: '280px 280px',
                          transition: 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)'
                        }}
                        className="pointer-events-none"
                      >
                        {/* Minute Hand Tapered Sword */}
                        <path
                          d="M 276,280 L 278,140 L 280,102 L 282,140 L 284,280 L 282,312 L 278,312 Z"
                          fill="url(#goldHandGrad)"
                          stroke="#713f12"
                          strokeWidth="1"
                          style={{ filter: 'drop-shadow(0 3px 8px rgba(250,204,21,0.55))' }}
                        />
                        {/* Center Spine Line */}
                        <line x1="280" y1="270" x2="280" y2="115" stroke="#fef08a" strokeWidth="1" />
                        
                        {/* Pointer Reticle / Tip Jewel */}
                        <circle cx="280" cy="98" r="4.5" fill="#facc15" stroke="#000" strokeWidth="1.5" filter="url(#peakMinuteGlow)" />
                      </g>
                    );
                  })()}

                  {/* Center Pivot & Hub Assembly */}
                  <g className="pointer-events-none">
                    <circle cx="280" cy="280" r="18" fill="#18181b" stroke="#ca8a04" strokeWidth="2.5" />
                    <circle cx="280" cy="280" r="10" fill="#27272a" stroke="#facc15" strokeWidth="1.5" />
                    <circle cx="280" cy="280" r="4.5" fill="#facc15" filter="url(#peakMinuteGlow)" />
                  </g>

                  {/* Dial Center Status Readout Box */}
                  <g className="pointer-events-none select-none">
                    <rect
                      x="230"
                      y="325"
                      width="100"
                      height="38"
                      rx="12"
                      fill="#09090b"
                      fillOpacity="0.9"
                      stroke={minActiveMinuteData.minute === minuteReportData.peakMinute.minute && minuteReportData.peakMinute.val > 0 ? '#facc15' : '#3f3f46'}
                      strokeWidth="1.5"
                    />
                    <text
                      x="280"
                      y="341"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="13"
                      fontFamily="'Poppins', sans-serif"
                      fontWeight="900"
                    >
                      :{String(minActiveMinuteData.minute).padStart(2, '0')}
                    </text>
                    <text
                      x="280"
                      y="354"
                      textAnchor="middle"
                      fill={minActiveMinuteData.minute === minuteReportData.peakMinute.minute && minuteReportData.peakMinute.val > 0 ? '#facc15' : '#a1a1aa'}
                      fontSize="8.5"
                      fontFamily="'Poppins', sans-serif"
                      fontWeight="700"
                    >
                      {minActiveMinuteData.minute === minuteReportData.peakMinute.minute && minuteReportData.peakMinute.val > 0
                        ? '★ PEAK SURGE'
                        : `${minActiveMinuteData.orderCount} ORDERS`}
                    </text>
                  </g>
                </svg>
              </div>

              {/* Dial Legend & Quick Tips */}
              <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded-full bg-yellow-400" />
                    <span className="text-zinc-300 font-semibold">Gold Hand: Surge Minute</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded-full bg-zinc-300" />
                    <span className="text-zinc-400">Silver Hand: Peak Hour Anchor</span>
                  </div>
                </div>
                <div className="text-zinc-500 text-[10px]">
                  Hover dial ticks to steer clock hand
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: ACTIVE MINUTE INSPECTOR & TOP 5 LEADERBOARD (lg:col-span-5) */}
            <div className="lg:col-span-5 space-y-4">
              
              {/* Active Inspected Minute Card */}
              <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black text-white">
                      Minute :{String(minActiveMinuteData.minute).padStart(2, '0')}
                    </span>
                    {minActiveMinuteData.minute === minuteReportData.peakMinute.minute && minuteReportData.peakMinute.val > 0 ? (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-400 border border-yellow-400/30">
                        #1 PEAK
                      </span>
                    ) : minActiveMinuteData.orderCount > 0 ? (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-400 border border-sky-400/30">
                        ACTIVE
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-500">
                        NO ORDERS
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-zinc-400 font-medium">
                    {minActiveMinuteData.pctOfTotal}% of volume
                  </span>
                </div>

                {/* 3 Metric Value Pillars */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 bg-zinc-950/80 rounded-2xl border border-zinc-800/80">
                    <div className="text-[10px] text-zinc-400 font-bold uppercase">Orders</div>
                    <div className="text-lg font-black text-yellow-400 mt-0.5">
                      {minActiveMinuteData.orderCount}
                    </div>
                  </div>
                  <div className="p-3 bg-zinc-950/80 rounded-2xl border border-zinc-800/80">
                    <div className="text-[10px] text-zinc-400 font-bold uppercase">Gross Sales</div>
                    <div className="text-lg font-black text-white mt-0.5 truncate">
                      {formatINR(minActiveMinuteData.sales)}
                    </div>
                  </div>
                  <div className="p-3 bg-zinc-950/80 rounded-2xl border border-zinc-800/80">
                    <div className="text-[10px] text-zinc-400 font-bold uppercase">Net Profit</div>
                    <div className="text-lg font-black text-emerald-400 mt-0.5 truncate">
                      {formatINR(minActiveMinuteData.profit)}
                    </div>
                  </div>
                </div>

                {/* Operational Dispatch Context */}
                <div className="p-3 bg-zinc-950/60 rounded-2xl border border-zinc-800/60 text-xs text-zinc-300 space-y-1">
                  <div className="font-bold text-yellow-400 text-[11px] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Kitchen Dispatch Cycle
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    {minActiveMinuteData.minute <= 14
                      ? `Minute :${String(minActiveMinuteData.minute).padStart(2, '0')} sits in the opening quarter of the hour, driven by fresh incoming customer orders.`
                      : minActiveMinuteData.minute <= 29
                      ? `Minute :${String(minActiveMinuteData.minute).padStart(2, '0')} lies in the quarter-past surge, commonly aligned with delivery app order dispatch triggers.`
                      : minActiveMinuteData.minute <= 44
                      ? `Minute :${String(minActiveMinuteData.minute).padStart(2, '0')} falls into the mid-hour rhythm, demanding rapid packaging turnarounds.`
                      : `Minute :${String(minActiveMinuteData.minute).padStart(2, '0')} marks the end-of-hour rush where riders arrive for final order collections.`}
                  </p>
                </div>
              </div>

              {/* Top 5 Peak Surge Minutes Leaderboard */}
              <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-3xl space-y-3.5 shadow-xl">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-yellow-400" />
                    Top 5 Busiest Minutes
                  </h3>
                  <span className="text-[10px] text-zinc-500 font-semibold">Ranked by volume</span>
                </div>

                {minuteReportData.topMinutes.length === 0 ? (
                  <div className="py-6 text-center text-xs text-zinc-500">
                    No orders recorded for current filter settings
                  </div>
                ) : (
                  <div className="space-y-2">
                    {minuteReportData.topMinutes.map((tMin, idx) => {
                      const isSelected = tMin.minute === minActiveMinuteData.minute;
                      return (
                        <div
                          key={tMin.minute}
                          onClick={() => setMinActiveMinute(tMin.minute)}
                          className={`flex items-center justify-between p-2.5 rounded-2xl border transition cursor-pointer ${
                            isSelected
                              ? 'bg-yellow-400/15 border-yellow-400/40 text-white'
                              : 'bg-zinc-950/60 hover:bg-zinc-900/80 border-zinc-800/80 text-zinc-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                              idx === 0 ? 'bg-yellow-400 text-black' : idx === 1 ? 'bg-zinc-300 text-black' : idx === 2 ? 'bg-amber-600 text-white' : 'bg-zinc-800 text-zinc-400'
                            }`}>
                              #{idx + 1}
                            </span>
                            <span className="text-xs font-bold text-white">
                              Minute :{String(tMin.minute).padStart(2, '0')}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs">
                            <span className="font-bold text-yellow-400">
                              {tMin.orderCount} orders
                            </span>
                            <span className="text-zinc-400 text-[11px] hidden sm:inline">
                              {formatINR(tMin.sales)}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 font-bold">
                              {tMin.pctOfTotal}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4-Quarters Influx Breakdown */}
              <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-3xl space-y-3.5 shadow-xl">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    Hourly 4-Quarter Distribution
                  </h3>
                  <span className="text-[10px] text-zinc-500 font-semibold">15-Min Windows</span>
                </div>

                <div className="space-y-2.5">
                  {minuteReportData.quarters.map((q) => {
                    const isPeakQ = q.label === minuteReportData.peakQuarter.label && q.metricSum > 0;
                    return (
                      <div key={q.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white">{q.label}</span>
                            <span className="text-zinc-400 text-[11px]">({q.timeRange})</span>
                            {isPeakQ && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-yellow-400/20 text-yellow-400 font-bold">
                                PEAK
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-200">{q.orderCount} orders</span>
                            <span className="text-[11px] text-zinc-400">({q.pct}%)</span>
                          </div>
                        </div>

                        {/* Progress bar */}
                        <div className="w-full bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800/80">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isPeakQ ? 'bg-yellow-400 shadow-sm shadow-yellow-400/50' : 'bg-emerald-400/80'
                            }`}
                            style={{ width: `${Math.max(q.pct, q.orderCount > 0 ? 4 : 0)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>

          {/* Full 60-Minute Linear Timeline & Density Strip */}
          <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-zinc-800">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Timer className="w-4 h-4 text-yellow-400" />
                  Full 60-Minute Density Strip (:00 to :59)
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Hover any minute bar to immediately rotate the clock hands and inspect metrics
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-300 font-semibold">
                60 Minute Windows
              </span>
            </div>

            {/* 60 Bar Column Grid */}
            <div className="grid grid-cols-60 gap-0.5 sm:gap-1 items-end h-24 pt-4 px-1">
              {minuteReportData.minutes.map((mStat) => {
                const m = mStat.minute;
                const isPeak = m === minuteReportData.peakMinute.minute && minuteReportData.peakMinute.val > 0;
                const isSelected = m === minActiveMinuteData.minute;
                const ratio = minuteReportData.maxVal > 0 ? mStat.val / minuteReportData.maxVal : 0;
                const barHeight = Math.max(ratio * 100, mStat.val > 0 ? 8 : 3);

                return (
                  <div
                    key={m}
                    onMouseEnter={() => setMinHoverMinute(m)}
                    onMouseLeave={() => setMinHoverMinute(null)}
                    onClick={() => setMinActiveMinute(m)}
                    className="flex flex-col items-center h-full justify-end group cursor-pointer relative"
                    title={`Minute :${String(m).padStart(2, '0')} - ${mStat.orderCount} orders, ${formatINR(mStat.sales)} sales`}
                  >
                    {/* Hover Tooltip Pill */}
                    {isSelected && (
                      <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-yellow-400 text-black font-extrabold text-[9px] px-1 py-0.5 rounded shadow-lg pointer-events-none whitespace-nowrap z-20 animate-fade-in">
                        :{String(m).padStart(2, '0')} ({mStat.orderCount})
                      </div>
                    )}

                    {/* Bar */}
                    <div
                      className={`w-full rounded-t transition-all duration-200 ${
                        isPeak
                          ? 'bg-yellow-400 shadow-md shadow-yellow-400/50 ring-1 ring-yellow-300'
                          : isSelected
                          ? 'bg-sky-400 shadow-md shadow-sky-400/50'
                          : mStat.val > 0
                          ? 'bg-emerald-400/70 hover:bg-emerald-400'
                          : 'bg-zinc-800/60 hover:bg-zinc-700'
                      }`}
                      style={{ height: `${barHeight}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* X-axis labels at 0, 10, 20, 30, 40, 50, 59 */}
            <div className="flex justify-between text-[10px] text-zinc-500 font-semibold px-1 pt-1 border-t border-zinc-800">
              <span>:00</span>
              <span>:10</span>
              <span>:20</span>
              <span>:30</span>
              <span>:40</span>
              <span>:50</span>
              <span>:59</span>
            </div>
          </div>

          {/* Operational Intelligence Guide Card */}
          <div className="p-4 bg-zinc-900/30 border border-zinc-800 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-zinc-400">
            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-yellow-400" />
                <span>1. Peak Surge Windows</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Order arrivals cluster around specific minute marks due to delivery platform batching algorithms and meal-break triggers.
              </p>
            </div>

            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>2. Kitchen Batch Prep</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Ensure meal boxes and packaging materials are assembled 5 minutes prior to identified peak surge windows to minimize kitchen ticket-to-handover time.
              </p>
            </div>

            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-400" />
                <span>3. Rider Dispatch Alignment</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Platform delivery riders typically queue at the store 10–12 minutes following order surge peaks. Streamlining handovers during these spikes boosts on-time delivery ratings.
              </p>
            </div>
          </div>

        </div>
      )}

      {/* =========================================================================
          SECTION 5: 24-HOUR HOURLY ORDER INTELLIGENCE & FREE HOUR DETECTION
          Detailed hourly breakdown, peak rush identification, free-hour filter
          ========================================================================= */}
      {activeTab === 'hour_based' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
          
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-zinc-900">
            <div className="flex flex-wrap items-center gap-2.5">
              
              {/* Year Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
                <select
                  value={s5SelectedYear}
                  onChange={(e) => {
                    setS5SelectedYear(e.target.value);
                    setS5DateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    s5DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                >
                  <option value="ALL">All Years</option>
                  {s5AvailableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Month Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
                <select
                  value={s5SelectedMonth}
                  onChange={(e) => {
                    setS5SelectedMonth(e.target.value);
                    setS5DateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    s5DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                >
                  <option value="ALL">All Months</option>
                  {s5AvailableMonths.map((mIdx) => (
                    <option key={mIdx} value={mIdx}>
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Day Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Select Day:</span>
                <select
                  value={s5SelectedDay}
                  onChange={(e) => setS5SelectedDay(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  {DAY_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Filter Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Date:</span>
                <select
                  value={s5DateFilter}
                  onChange={(e) => setS5DateFilter(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="today">Today (Default)</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="this_week">This Week (Total Hourly)</option>
                  <option value="this_month">This Month (Total Hourly)</option>
                  <option value="all">All Time</option>
                  <option value="custom">Custom Date Range...</option>
                </select>
              </div>

              {/* Custom Date Pickers */}
              {s5DateFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 animate-fade-in">
                  <Calendar className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">From:</span>
                    <input
                      type="date"
                      value={s5FromDate}
                      onChange={(e) => setS5FromDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                  <span className="text-zinc-600 font-bold">•</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">To:</span>
                    <input
                      type="date"
                      value={s5ToDate}
                      onChange={(e) => setS5ToDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Platform Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Platform:</span>
                <select
                  value={s5SelectedPlatform}
                  onChange={(e) => setS5SelectedPlatform(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Platforms</option>
                  {availablePlatforms.map((plat) => (
                    <option key={plat} value={plat}>
                      {plat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Metric Toggle: Orders vs Sales vs Profit */}
              <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setS5Metric('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s5Metric === 'orders'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Orders (Count)
                </button>
                <button
                  type="button"
                  onClick={() => setS5Metric('sales')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s5Metric === 'sales'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Gross Sales (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setS5Metric('profit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s5Metric === 'profit'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Profit (₹)
                </button>
              </div>

              {/* View Filter Mode Buttons: All 24 Hours / Peak Hours / Free Hours */}
              <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setS5ViewMode('all_24')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s5ViewMode === 'all_24'
                      ? 'bg-zinc-800 text-white font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  All 24 Hours
                </button>
                <button
                  type="button"
                  onClick={() => setS5ViewMode('peak_hours')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    s5ViewMode === 'peak_hours'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-yellow-400/80 hover:text-yellow-400'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Peak Hours</span>
                </button>
                <button
                  type="button"
                  onClick={() => setS5ViewMode('free_hours')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    s5ViewMode === 'free_hours'
                      ? 'bg-emerald-400 text-black font-bold'
                      : 'text-emerald-400/80 hover:text-emerald-400'
                  }`}
                >
                  <Coffee className="w-3.5 h-3.5" />
                  <span>Free Hours (0 Orders)</span>
                </button>
              </div>

            </div>

            {/* Refresh */}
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

          {/* Actionable Kitchen Insight Banner based on selected view mode */}
          {s5ViewMode === 'free_hours' ? (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-start gap-3 animate-fade-in">
              <div className="p-2 bg-emerald-500/20 rounded-xl text-emerald-400 shrink-0">
                <Coffee className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white text-sm">Free / Zero-Order Windows Identified:</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    {s5HourlyData.freeHoursCount} Quiet Hours
                  </span>
                </div>
                <p className="text-xs text-zinc-300">
                  <strong className="text-white">Quiet Timeframes:</strong> {s5HourlyData.freeHoursFormatted}.
                </p>
                <p className="text-xs text-zinc-400">
                  💡 <strong>Actionable Tip:</strong> You receive 0 or negligible orders during these hours. Ideal window for ingredient prep, inventory packaging replenishment, deep cleaning, or launching targeted happy-hour flash discounts (e.g. 20% off) to generate off-peak demand.
                </p>
              </div>
            </div>
          ) : s5ViewMode === 'peak_hours' ? (
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-2xl flex items-start gap-3 animate-fade-in">
              <div className="p-2 bg-yellow-500/20 rounded-xl text-yellow-400 shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white text-sm">Peak Rush Hour Traffic:</span>
                  {s5HourlyData.peakHour && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-yellow-400 text-black">
                      Top Hour: {s5HourlyData.peakHour.rangeLabel} ({s5HourlyData.peakHour.orderCount} orders)
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400">
                  ⚡ <strong>Actionable Tip:</strong> Order demand reaches its highest intensity during these rush hours. Pre-portion high-velocity menu items, ensure dedicated bag-packing staff are in place, and keep delivery handoff counter clear 30 minutes prior.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-zinc-900/50 border border-zinc-900 rounded-2xl flex items-start gap-3">
              <div className="p-2 bg-yellow-400/10 rounded-xl text-yellow-400 shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-bold text-white text-sm flex items-center gap-2">
                  <span>24-Hour Operating Cycle Overview</span>
                  {s5HourlyData.peakHour && (
                    <span className="text-[11px] font-normal text-zinc-400">
                      • Rush peak at <strong className="text-yellow-400">{s5HourlyData.peakHour.rangeLabel}</strong> ({s5HourlyData.peakHour.orderCount} orders • {formatINR(s5HourlyData.peakHour.sales)} sales • <span className="text-emerald-400 font-semibold">{formatINR(s5HourlyData.peakHour.profit)} profit</span>)
                    </span>
                  )}
                </div>
                <p className="text-zinc-400">
                  Hover over any hour column to view order volume, revenue, and platform split. Toggle <strong>Peak Hours</strong> to pinpoint high-demand periods, or <strong>Free Hours</strong> to find rest and prep windows.
                </p>
              </div>
            </div>
          )}

          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {/* Card 1: Peak Rush Hour */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Busiest Peak Hour</span>
                <Flame className="w-3.5 h-3.5 text-yellow-400" />
              </div>
              <span className="text-lg md:text-xl font-bold text-yellow-400 tracking-tight block truncate">
                {s5HourlyData.peakHour ? s5HourlyData.peakHour.rangeLabel : 'No Orders'}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                {s5HourlyData.peakHour ? `${s5HourlyData.peakHour.orderCount} orders recorded` : '0 orders in period'}
              </span>
            </div>

            {/* Card 2: Free / Quiet Hours */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Free Hours</span>
                <Coffee className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <span className="text-xl md:text-2xl font-bold text-emerald-400 tracking-tight block">
                {s5HourlyData.freeHoursCount} Hours
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Zero orders received (prep window)
              </span>
            </div>

            {/* Card 3: Hourly Order Velocity */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <span className="text-xs text-zinc-400 uppercase font-medium">Avg per Active Hour</span>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
                {s5HourlyData.avgOrdersActiveHour} <span className="text-xs font-normal text-zinc-500">orders/hr</span>
              </span>
              <span className="text-[11px] text-zinc-500 block">
                During operating windows
              </span>
            </div>

            {/* Card 4: Total Orders & Revenue */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition ${
              s5Metric === 'sales' || s5Metric === 'orders' ? 'border-yellow-400/40 bg-yellow-400/5' : 'border-zinc-900'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Gross Revenue</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-yellow-400/20 text-yellow-400">
                  {s5HourlyData.totalOrders} Orders
                </span>
              </div>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
                {formatINR(s5HourlyData.totalSales)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Total customer billing
              </span>
            </div>

            {/* Card 5: Net Profit */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition col-span-2 md:col-span-1 ${
              s5Metric === 'profit' ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-zinc-900'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Net Profit</span>
                {s5HourlyData.totalSales > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-emerald-400/20 text-emerald-400">
                    {Math.round((s5HourlyData.totalProfit / s5HourlyData.totalSales) * 100)}% Margin
                  </span>
                )}
              </div>
              <span className="text-xl md:text-2xl font-bold text-emerald-400 tracking-tight block">
                {formatINR(s5HourlyData.totalProfit)}
              </span>
              <span className="text-[11px] text-zinc-500 block">
                Estimated profit volume
              </span>
            </div>
          </div>

          {/* =========================================================================
              24-HOUR OPERATING ACTIVITY VISUALIZATION (HORIZONTAL ACTIVITY TRACKS)
              ========================================================================= */}
          <div key={s5AnimationKey} className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-5">
            
            {/* Header: Title, Subtitle, Metric Info, Legend */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-yellow-400" />
                  <span className="text-sm md:text-base font-bold text-white tracking-tight">
                    24-Hour Operating Activity
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5 font-medium">
                  Hourly order activity and operating intensity · {
                    s5Metric === 'orders' ? 'Order Volume' : s5Metric === 'sales' ? 'Gross Sales (₹)' : 'Net Profit (₹)'
                  }
                </p>
              </div>

              {/* Status Legend */}
              <div className="flex flex-wrap items-center gap-3.5 text-xs font-semibold">
                <div className="flex items-center gap-1.5 text-yellow-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.5)]" />
                  <span>Peak Rush</span>
                </div>
                <div className="flex items-center gap-1.5 text-cyan-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.4)]" />
                  <span>Active Window</span>
                </div>
                <div className="flex items-center gap-1.5 text-zinc-400">
                  <span className="w-2.5 h-1 rounded-full bg-zinc-700" />
                  <span>Free / 0 Orders</span>
                </div>
              </div>
            </div>

            {/* 24-Hour Summary Strip (Peak, Active, Free) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-zinc-950/60 rounded-2xl border border-zinc-800/80">
              {/* PEAK WINDOW */}
              <div className="flex items-start gap-3 p-3 rounded-xl bg-yellow-400/5 border border-yellow-400/20">
                <div className="p-2 rounded-lg bg-yellow-400/20 text-yellow-400 shrink-0">
                  <Flame className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-yellow-400 uppercase tracking-wider block">
                    PEAK WINDOW
                  </span>
                  <span className="text-sm font-bold text-white block truncate">
                    {s5HourlyData.peakHour ? s5HourlyData.peakHour.rangeLabel : 'None (0 Orders)'}
                  </span>
                  <span className="text-[11px] text-zinc-400 block truncate">
                    {s5HourlyData.peakHour
                      ? s5Metric === 'orders'
                        ? `${s5HourlyData.peakHour.orderCount} orders recorded`
                        : s5Metric === 'sales'
                        ? `${formatINR(s5HourlyData.peakHour.sales)} sales volume`
                        : `${formatINR(s5HourlyData.peakHour.profit)} profit generated`
                      : 'No orders in selected timeframe'}
                  </span>
                </div>
              </div>

              {/* ACTIVE WINDOWS */}
              <div className="flex items-start gap-3 p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/20">
                <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400 shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block">
                      ACTIVE WINDOWS
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold">
                      {s5HourlyData.activeHoursCount} {s5HourlyData.activeHoursCount === 1 ? 'Hour' : 'Hours'}
                    </span>
                  </div>
                  <span
                    className="text-xs font-semibold text-zinc-200 block truncate"
                    title={s5HourlyData.activeHoursFormatted}
                  >
                    {s5HourlyData.activeHoursFormatted || 'No active hours'}
                  </span>
                  <span className="text-[11px] text-zinc-400 block">
                    Operating customer traffic
                  </span>
                </div>
              </div>

              {/* FREE HOURS */}
              <div className="flex items-start gap-3 p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
                <div className="p-2 rounded-lg bg-zinc-800 text-zinc-400 shrink-0">
                  <Coffee className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                    FREE HOURS
                  </span>
                  <span className="text-sm font-bold text-white block">
                    {s5HourlyData.freeHoursCount} {s5HourlyData.freeHoursCount === 1 ? 'Hour' : 'Hours'} Inactive
                  </span>
                  <span
                    className="text-[11px] text-zinc-500 block truncate"
                    title={s5HourlyData.freeHoursFormatted}
                  >
                    {s5HourlyData.freeHoursCount === 24
                      ? 'All 24 hours inactive'
                      : s5HourlyData.freeHoursFormatted || 'Kitchen active 24h'}
                  </span>
                </div>
              </div>
            </div>

            {/* 24-Hour Horizontal Overview Ruler */}
            <div className="p-3 bg-zinc-950/70 rounded-xl border border-zinc-800/80 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-zinc-400 font-semibold px-0.5">
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <Clock className="w-3.5 h-3.5 text-yellow-400" />
                  <span>24-Hour Time Ruler (12 AM → 11 PM)</span>
                </span>
                <span className="text-[10px] text-zinc-500 hidden sm:inline">
                  Hover on any block to inspect hour
                </span>
              </div>

              {/* 24 Segments Bar */}
              <div className="flex gap-1 w-full h-4 bg-zinc-900/90 rounded-lg p-0.5 border border-zinc-800">
                {s5HourlyData.hours.map((h, i) => {
                  const val = s5Metric === 'orders' ? h.orderCount : s5Metric === 'sales' ? h.sales : h.profit;
                  const isPeak = h.isPeak;
                  const isFree = h.isFree;
                  const isHovered = s5HoverHour === i;
                  return (
                    <button
                      type="button"
                      key={i}
                      onMouseEnter={() => setS5HoverHour(i)}
                      className={`flex-1 h-full rounded-sm transition-all cursor-pointer relative ${
                        isPeak
                          ? 'bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.6)]'
                          : !isFree
                          ? 'bg-cyan-500 hover:bg-cyan-400'
                          : 'bg-zinc-800/80 hover:bg-zinc-700'
                      } ${isHovered ? 'ring-2 ring-white scale-110 z-10' : ''}`}
                      title={`${h.rangeLabel}: ${val} ${s5Metric === 'orders' ? 'orders' : '₹'}`}
                    />
                  );
                })}
              </div>

              {/* Ruler Ticks */}
              <div className="flex justify-between text-[10px] text-zinc-500 font-mono pt-0.5 px-0.5 select-none">
                <span>12 AM</span>
                <span>3 AM</span>
                <span>6 AM</span>
                <span>9 AM</span>
                <span>12 PM</span>
                <span>3 PM</span>
                <span>6 PM</span>
                <span>9 PM</span>
                <span>11 PM</span>
              </div>
            </div>

            {/* Primary Visualization: Dual Column AM / PM Activity Tracks */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Column 1: AM Operating Cycle (12 AM to 11 AM) */}
              <div className="space-y-1.5 p-3.5 bg-zinc-950/40 rounded-2xl border border-zinc-800/60">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800/60 px-1">
                  <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Sunrise className="w-3.5 h-3.5 text-amber-400" />
                    <span>AM Operating Cycle · 12 AM – 12 PM</span>
                  </span>
                  <span className="text-[10px] text-zinc-500 font-mono">12 Hours</span>
                </div>

                <div className="space-y-1">
                  {s5HourlyData.hours.slice(0, 12).map((h, sliceIdx) => {
                    const idx = sliceIdx;
                    const val = s5Metric === 'orders' ? h.orderCount : s5Metric === 'sales' ? h.sales : h.profit;
                    const maxVal = s5HourlyData.maxMetricVal > 0 ? s5HourlyData.maxMetricVal : 1;
                    const pctOfMax = val > 0 ? Math.max(Math.min(Math.round((val / maxVal) * 100), 100), 12) : 0;
                    const isPeak = h.isPeak;
                    const isFree = h.isFree;
                    const isHovered = s5HoverHour === idx;
                    const isDimmed =
                      (s5ViewMode === 'peak_hours' && !h.isPeak) ||
                      (s5ViewMode === 'free_hours' && !h.isFree);

                    return (
                      <div
                        key={idx}
                        onMouseEnter={() => setS5HoverHour(idx)}
                        className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-all duration-150 cursor-pointer border ${
                          isHovered
                            ? 'bg-zinc-800/95 border-zinc-600 ring-1 ring-zinc-500 shadow-md scale-[1.01]'
                            : isPeak
                            ? 'bg-yellow-400/5 border-yellow-400/30'
                            : !isFree
                            ? 'bg-zinc-900/50 border-zinc-800/70 hover:border-zinc-700'
                            : 'bg-zinc-950/30 border-zinc-900/40 hover:border-zinc-800'
                        } ${isDimmed ? 'opacity-20' : 'opacity-100'}`}
                      >
                        {/* Hour Label */}
                        <div className="w-14 shrink-0 flex items-center gap-1">
                          <span
                            className={`text-xs font-mono ${
                              isPeak
                                ? 'text-yellow-400 font-extrabold'
                                : !isFree
                                ? 'text-zinc-200 font-bold'
                                : 'text-zinc-500 font-normal'
                            }`}
                          >
                            {h.label}
                          </span>
                        </div>

                        {/* Compact Horizontal Track */}
                        <div className="flex-1 flex items-center min-w-0 px-1">
                          {isFree ? (
                            <div className="w-full flex items-center">
                              <div className="w-full h-1 bg-zinc-800/60 rounded-full border-t border-dashed border-zinc-700/40" />
                            </div>
                          ) : (
                            <div className="w-full bg-zinc-950/90 h-2.5 rounded-full p-0.5 border border-zinc-800/80 overflow-hidden relative">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ease-out ${
                                  isPeak
                                    ? 'bg-gradient-to-r from-amber-400 to-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]'
                                    : s5Metric === 'profit'
                                    ? 'bg-gradient-to-r from-emerald-600 to-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                                    : 'bg-gradient-to-r from-cyan-600 to-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
                                }`}
                                style={{ width: `${pctOfMax}%` }}
                              />
                            </div>
                          )}
                        </div>

                        {/* Metric Intensity Value & Activity Beads */}
                        <div className="flex items-center justify-end gap-1.5 shrink-0 min-w-[75px]">
                          {s5Metric === 'orders' && h.orderCount > 0 && h.orderCount <= 5 && (
                            <div className="hidden sm:flex items-center gap-0.5 mr-0.5">
                              {Array.from({ length: h.orderCount }).map((_, dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isPeak ? 'bg-yellow-400 shadow-[0_0_4px_#facc15]' : 'bg-cyan-400'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                          <span
                            className={`text-xs font-mono text-right ${
                              isPeak
                                ? 'text-yellow-400 font-extrabold'
                                : !isFree
                                ? s5Metric === 'profit'
                                  ? 'text-emerald-400 font-bold'
                                  : 'text-zinc-200 font-bold'
                                : 'text-zinc-500 font-normal'
                            }`}
                          >
                            {isFree
                              ? '—'
                              : s5Metric === 'orders'
                              ? `${h.orderCount} ${h.orderCount === 1 ? 'order' : 'orders'}`
                              : s5Metric === 'sales'
                              ? formatINR(h.sales)
                              : formatINR(h.profit)}
                          </span>
                        </div>

                        {/* Status Badge */}
                        <div className="w-14 shrink-0 flex justify-end">
                          {isPeak ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-yellow-400 text-black shadow-sm flex items-center gap-0.5 leading-none">
                              ★ PEAK
                            </span>
                          ) : !isFree ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-950/70 text-cyan-300 border border-cyan-800/50 leading-none">
                              ACTIVE
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-zinc-900 text-zinc-500 border border-zinc-800/80 leading-none">
                              FREE
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Column 2: PM Operating Cycle (12 PM to 11 PM) */}
              <div className="space-y-1.5 p-3.5 bg-zinc-950/40 rounded-2xl border border-zinc-800/60">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800/60 px-1">
                  <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Sunset className="w-3.5 h-3.5 text-orange-400" />
                    <span>PM Operating Cycle · 12 PM – 12 AM</span>
                  </span>
                  <span className="text-[10px] text-zinc-500 font-mono">12 Hours</span>
                </div>

                <div className="space-y-1">
                  {s5HourlyData.hours.slice(12, 24).map((h, sliceIdx) => {
                    const idx = sliceIdx + 12;
                    const val = s5Metric === 'orders' ? h.orderCount : s5Metric === 'sales' ? h.sales : h.profit;
                    const maxVal = s5HourlyData.maxMetricVal > 0 ? s5HourlyData.maxMetricVal : 1;
                    const pctOfMax = val > 0 ? Math.max(Math.min(Math.round((val / maxVal) * 100), 100), 12) : 0;
                    const isPeak = h.isPeak;
                    const isFree = h.isFree;
                    const isHovered = s5HoverHour === idx;
                    const isDimmed =
                      (s5ViewMode === 'peak_hours' && !h.isPeak) ||
                      (s5ViewMode === 'free_hours' && !h.isFree);

                    return (
                      <div
                        key={idx}
                        onMouseEnter={() => setS5HoverHour(idx)}
                        className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-all duration-150 cursor-pointer border ${
                          isHovered
                            ? 'bg-zinc-800/95 border-zinc-600 ring-1 ring-zinc-500 shadow-md scale-[1.01]'
                            : isPeak
                            ? 'bg-yellow-400/5 border-yellow-400/30'
                            : !isFree
                            ? 'bg-zinc-900/50 border-zinc-800/70 hover:border-zinc-700'
                            : 'bg-zinc-950/30 border-zinc-900/40 hover:border-zinc-800'
                        } ${isDimmed ? 'opacity-20' : 'opacity-100'}`}
                      >
                        {/* Hour Label */}
                        <div className="w-14 shrink-0 flex items-center gap-1">
                          <span
                            className={`text-xs font-mono ${
                              isPeak
                                ? 'text-yellow-400 font-extrabold'
                                : !isFree
                                ? 'text-zinc-200 font-bold'
                                : 'text-zinc-500 font-normal'
                            }`}
                          >
                            {h.label}
                          </span>
                        </div>

                        {/* Compact Horizontal Track */}
                        <div className="flex-1 flex items-center min-w-0 px-1">
                          {isFree ? (
                            <div className="w-full flex items-center">
                              <div className="w-full h-1 bg-zinc-800/60 rounded-full border-t border-dashed border-zinc-700/40" />
                            </div>
                          ) : (
                            <div className="w-full bg-zinc-950/90 h-2.5 rounded-full p-0.5 border border-zinc-800/80 overflow-hidden relative">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ease-out ${
                                  isPeak
                                    ? 'bg-gradient-to-r from-amber-400 to-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]'
                                    : s5Metric === 'profit'
                                    ? 'bg-gradient-to-r from-emerald-600 to-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                                    : 'bg-gradient-to-r from-cyan-600 to-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
                                }`}
                                style={{ width: `${pctOfMax}%` }}
                              />
                            </div>
                          )}
                        </div>

                        {/* Metric Intensity Value & Activity Beads */}
                        <div className="flex items-center justify-end gap-1.5 shrink-0 min-w-[75px]">
                          {s5Metric === 'orders' && h.orderCount > 0 && h.orderCount <= 5 && (
                            <div className="hidden sm:flex items-center gap-0.5 mr-0.5">
                              {Array.from({ length: h.orderCount }).map((_, dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isPeak ? 'bg-yellow-400 shadow-[0_0_4px_#facc15]' : 'bg-cyan-400'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                          <span
                            className={`text-xs font-mono text-right ${
                              isPeak
                                ? 'text-yellow-400 font-extrabold'
                                : !isFree
                                ? s5Metric === 'profit'
                                  ? 'text-emerald-400 font-bold'
                                  : 'text-zinc-200 font-bold'
                                : 'text-zinc-500 font-normal'
                            }`}
                          >
                            {isFree
                              ? '—'
                              : s5Metric === 'orders'
                              ? `${h.orderCount} ${h.orderCount === 1 ? 'order' : 'orders'}`
                              : s5Metric === 'sales'
                              ? formatINR(h.sales)
                              : formatINR(h.profit)}
                          </span>
                        </div>

                        {/* Status Badge */}
                        <div className="w-14 shrink-0 flex justify-end">
                          {isPeak ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-yellow-400 text-black shadow-sm flex items-center gap-0.5 leading-none">
                              ★ PEAK
                            </span>
                          ) : !isFree ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-950/70 text-cyan-300 border border-cyan-800/50 leading-none">
                              ACTIVE
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-zinc-900 text-zinc-500 border border-zinc-800/80 leading-none">
                              FREE
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive Tooltip / Hour Inspector Card */}
            {s5HoverHour !== null && s5HourlyData.hours[s5HoverHour] ? (() => {
              const h = s5HourlyData.hours[s5HoverHour];
              const pctOfTotal = s5HourlyData.totalOrders > 0
                ? Math.round((h.orderCount / s5HourlyData.totalOrders) * 100)
                : 0;

              return (
                <div className="p-4 bg-zinc-950/95 border border-zinc-700/80 rounded-2xl shadow-2xl space-y-2.5 backdrop-blur-md animate-fade-in">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-yellow-400" />
                      <span className="font-bold text-white text-sm">{h.rangeLabel}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {h.isPeak ? (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-yellow-400 text-black font-black uppercase shadow-sm">
                          ★ Peak Operating Rush
                        </span>
                      ) : h.isFree ? (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-bold uppercase">
                          Free / Zero Orders
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-bold uppercase border border-cyan-500/30">
                          Active Operating Hour
                        </span>
                      )}
                      <span className="text-xs font-mono font-bold text-yellow-400 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                        {h.orderCount} {h.orderCount === 1 ? 'order' : 'orders'} ({pctOfTotal}% of day)
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                      <span className="text-[10px] text-zinc-400 uppercase font-medium block">Total Orders</span>
                      <span className="text-base font-bold text-white font-mono">{h.orderCount}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                      <span className="text-[10px] text-zinc-400 uppercase font-medium block">Gross Revenue</span>
                      <span className="text-base font-bold text-yellow-400 font-mono">{formatINR(h.sales)}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 col-span-2 sm:col-span-1">
                      <span className="text-[10px] text-zinc-400 uppercase font-medium block">Net Profit</span>
                      <span className="text-base font-bold text-emerald-400 font-mono">{formatINR(h.profit)}</span>
                    </div>
                  </div>

                  {Object.keys(h.platformBreakdown).length > 0 ? (
                    <div className="pt-2 border-t border-zinc-800/80 space-y-1.5">
                      <span className="text-[10px] uppercase text-zinc-400 font-bold tracking-wider block">
                        Platform Breakdown:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                        {Object.entries(h.platformBreakdown).map(([plat, data]) => {
                          const theme = getPlatformTheme(plat, 0);
                          return (
                            <div key={plat} className="flex items-center justify-between p-2 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                                  style={{ backgroundColor: theme.stroke }}
                                />
                                <span className="text-zinc-200 font-semibold">{plat}:</span>
                              </div>
                              <span className="text-white font-mono font-bold">
                                {data.count} <span className="text-[10px] text-zinc-400 font-normal">({formatINR(data.sales)})</span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-zinc-500 italic pt-1">
                      No platform order activity recorded during this hour.
                    </div>
                  )}
                </div>
              );
            })() : (
              <div className="text-xs text-zinc-500 text-center pt-1 border-t border-zinc-900 flex items-center justify-center gap-2">
                <span>Tip: Hover over any hour track or ruler segment to inspect orders, revenue, profit, and platform breakdown.</span>
              </div>
            )}

          </div>

          {/* Hourly Shift Windows Analysis */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Kitchen Shift Performance Breakdown</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {/* Shift 1: Breakfast & Morning */}
              <div className="p-3.5 bg-zinc-900/50 border border-zinc-900 rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">Morning Shift (6 AM – 11 AM)</span>
                  <span className="text-[10px] font-semibold text-zinc-400">Breakfast</span>
                </div>
                {(() => {
                  const mOrders = s5HourlyData.hours.slice(6, 11).reduce((acc, curr) => acc + curr.orderCount, 0);
                  const mSales = s5HourlyData.hours.slice(6, 11).reduce((acc, curr) => acc + curr.sales, 0);
                  const mProfit = s5HourlyData.hours.slice(6, 11).reduce((acc, curr) => acc + curr.profit, 0);
                  return (
                    <div className="space-y-0.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-base font-black text-white">{mOrders} <span className="text-xs font-normal text-zinc-500">orders</span></span>
                        <span className="text-xs text-yellow-400 font-bold">{formatINR(mSales)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-500">Net Profit:</span>
                        <span className="font-bold text-emerald-400">{formatINR(mProfit)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Shift 2: Lunch Rush */}
              <div className="p-3.5 bg-zinc-900/50 border border-zinc-900 rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">Lunch Peak (11 AM – 3 PM)</span>
                  <span className="text-[10px] font-semibold text-yellow-400">High Volume</span>
                </div>
                {(() => {
                  const lOrders = s5HourlyData.hours.slice(11, 15).reduce((acc, curr) => acc + curr.orderCount, 0);
                  const lSales = s5HourlyData.hours.slice(11, 15).reduce((acc, curr) => acc + curr.sales, 0);
                  const lProfit = s5HourlyData.hours.slice(11, 15).reduce((acc, curr) => acc + curr.profit, 0);
                  return (
                    <div className="space-y-0.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-base font-black text-white">{lOrders} <span className="text-xs font-normal text-zinc-500">orders</span></span>
                        <span className="text-xs text-yellow-400 font-bold">{formatINR(lSales)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-500">Net Profit:</span>
                        <span className="font-bold text-emerald-400">{formatINR(lProfit)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Shift 3: Afternoon Slump */}
              <div className="p-3.5 bg-zinc-900/50 border border-zinc-900 rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">Afternoon (3 PM – 7 PM)</span>
                  <span className="text-[10px] font-semibold text-emerald-400">Prep Window</span>
                </div>
                {(() => {
                  const aOrders = s5HourlyData.hours.slice(15, 19).reduce((acc, curr) => acc + curr.orderCount, 0);
                  const aSales = s5HourlyData.hours.slice(15, 19).reduce((acc, curr) => acc + curr.sales, 0);
                  const aProfit = s5HourlyData.hours.slice(15, 19).reduce((acc, curr) => acc + curr.profit, 0);
                  return (
                    <div className="space-y-0.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-base font-black text-white">{aOrders} <span className="text-xs font-normal text-zinc-500">orders</span></span>
                        <span className="text-xs text-yellow-400 font-bold">{formatINR(aSales)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-500">Net Profit:</span>
                        <span className="font-bold text-emerald-400">{formatINR(aProfit)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Shift 4: Dinner Rush */}
              <div className="p-3.5 bg-zinc-900/50 border border-zinc-900 rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">Dinner Peak (7 PM – 11 PM)</span>
                  <span className="text-[10px] font-semibold text-yellow-400">Highest Volume</span>
                </div>
                {(() => {
                  const dOrders = s5HourlyData.hours.slice(19, 23).reduce((acc, curr) => acc + curr.orderCount, 0);
                  const dSales = s5HourlyData.hours.slice(19, 23).reduce((acc, curr) => acc + curr.sales, 0);
                  const dProfit = s5HourlyData.hours.slice(19, 23).reduce((acc, curr) => acc + curr.profit, 0);
                  return (
                    <div className="space-y-0.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-base font-black text-white">{dOrders} <span className="text-xs font-normal text-zinc-500">orders</span></span>
                        <span className="text-xs text-yellow-400 font-bold">{formatINR(dSales)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-500">Net Profit:</span>
                        <span className="font-bold text-emerald-400">{formatINR(dProfit)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

        </div>
      )}

      {/* =========================================================================
          SECTION 6: WEEK-BASED REPORTING (MONDAY TO SUNDAY ANALYSIS)
          Detailed day-of-week breakdown, top sales, highest profit, busiest days
          ========================================================================= */}
      {activeTab === 'week_based' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
          
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-zinc-900">
            <div className="flex flex-wrap items-center gap-2.5">
              
              {/* Year Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
                <select
                  value={s6SelectedYear}
                  onChange={(e) => {
                    setS6SelectedYear(e.target.value);
                    setS6DateFilter('all');
                  }}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Years</option>
                  {s6AvailableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Month Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
                <select
                  value={s6SelectedMonth}
                  onChange={(e) => {
                    setS6SelectedMonth(e.target.value);
                    setS6DateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    s6DateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                  title={s6DateFilter !== 'all' ? 'Select month (switches period to month view)' : 'Select month'}
                >
                  <option value="ALL">All Months</option>
                  {s6AvailableMonths.map((mIdx) => (
                    <option key={mIdx} value={mIdx}>
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Filter Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Date:</span>
                <select
                  value={s6DateFilter}
                  onChange={(e) => setS6DateFilter(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="all">All Time (Year/Month)</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="this_week">This Week</option>
                  <option value="this_month">This Month</option>
                  <option value="custom">Custom Date (From - To)...</option>
                </select>
              </div>

              {/* Custom Date Pickers */}
              {s6DateFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 animate-fade-in">
                  <Calendar className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">From:</span>
                    <input
                      type="date"
                      value={s6FromDate}
                      onChange={(e) => setS6FromDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                  <span className="text-zinc-600 font-bold">•</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">To:</span>
                    <input
                      type="date"
                      value={s6ToDate}
                      onChange={(e) => setS6ToDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Platform Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Platform:</span>
                <select
                  value={s6SelectedPlatform}
                  onChange={(e) => setS6SelectedPlatform(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  <option value="ALL">All Platforms</option>
                  {availablePlatforms.map((plat) => (
                    <option key={plat} value={plat}>
                      {plat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Metric Toggle: Orders vs Sales vs Profit */}
              <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setS6Metric('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s6Metric === 'orders'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Orders (Count)
                </button>
                <button
                  type="button"
                  onClick={() => setS6Metric('sales')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s6Metric === 'sales'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Gross Sales (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setS6Metric('profit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    s6Metric === 'profit'
                      ? 'bg-yellow-400 text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Profit (₹)
                </button>
              </div>

            </div>

            {/* Refresh */}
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

          {/* 5 Executive KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {/* Card 1: Busiest Day (Orders) */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition ${
              s6Metric === 'orders' ? 'border-yellow-400/40 bg-yellow-400/5' : 'border-zinc-900'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Busiest Day</span>
                {s6WeeklyData.busiestDay && s6WeeklyData.busiestDay.orderCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-orange-400/20 text-orange-400 flex items-center gap-1">
                    <Flame className="w-2.5 h-2.5" />
                    {s6WeeklyData.busiestDay.ordersShare}% Vol
                  </span>
                )}
              </div>
              <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight block truncate">
                {s6WeeklyData.busiestDay && s6WeeklyData.busiestDay.orderCount > 0
                  ? s6WeeklyData.busiestDay.dayName
                  : 'No Orders'}
              </span>
              <span className="text-[11px] text-zinc-400 block">
                {s6WeeklyData.busiestDay && s6WeeklyData.busiestDay.orderCount > 0
                  ? `${s6WeeklyData.busiestDay.orderCount} orders recorded`
                  : '0 orders recorded'}
              </span>
            </div>

            {/* Card 2: Highest Revenue Day */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition ${
              s6Metric === 'sales' ? 'border-yellow-400/40 bg-yellow-400/5' : 'border-zinc-900'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Top Sales Day</span>
                {s6WeeklyData.topSalesDay && s6WeeklyData.topSalesDay.sales > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-yellow-400/20 text-yellow-400 flex items-center gap-1">
                    <Trophy className="w-2.5 h-2.5" />
                    {s6WeeklyData.topSalesDay.salesShare}% Sales
                  </span>
                )}
              </div>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block truncate">
                {s6WeeklyData.topSalesDay && s6WeeklyData.topSalesDay.sales > 0
                  ? s6WeeklyData.topSalesDay.dayName
                  : 'No Sales'}
              </span>
              <span className="text-[11px] text-yellow-400 font-bold block">
                {s6WeeklyData.topSalesDay && s6WeeklyData.topSalesDay.sales > 0
                  ? formatINR(s6WeeklyData.topSalesDay.sales)
                  : '₹0'}
              </span>
            </div>

            {/* Card 3: Most Profitable Day */}
            <div className={`p-4 bg-zinc-900/60 border rounded-2xl space-y-1 transition ${
              s6Metric === 'profit' ? 'border-emerald-400/40 bg-emerald-400/5' : 'border-zinc-900'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Top Profit Day</span>
                {s6WeeklyData.topProfitDay && s6WeeklyData.topProfitDay.profit > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-emerald-400/20 text-emerald-400 flex items-center gap-1">
                    <IndianRupee className="w-2.5 h-2.5" />
                    {s6WeeklyData.topProfitDay.margin}% Margin
                  </span>
                )}
              </div>
              <span className="text-xl md:text-2xl font-bold text-emerald-400 tracking-tight block truncate">
                {s6WeeklyData.topProfitDay && s6WeeklyData.topProfitDay.profit > 0
                  ? s6WeeklyData.topProfitDay.dayName
                  : 'No Profit'}
              </span>
              <span className="text-[11px] text-emerald-400 font-bold block">
                {s6WeeklyData.topProfitDay && s6WeeklyData.topProfitDay.profit > 0
                  ? formatINR(s6WeeklyData.topProfitDay.profit)
                  : '₹0'}
              </span>
            </div>

            {/* Card 4: Total Period Sales & Profit */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 uppercase font-medium">Period Sales & Profit</span>
                {s6WeeklyData.totalSales > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-yellow-400/20 text-yellow-400">
                    {s6WeeklyData.overallMargin}% Margin
                  </span>
                )}
              </div>
              <span className="text-xl md:text-2xl font-bold text-white tracking-tight block">
                {formatINR(s6WeeklyData.totalSales)}
              </span>
              <span className="text-[11px] text-emerald-400 font-bold block">
                Profit: {formatINR(s6WeeklyData.totalProfit)}
              </span>
            </div>

            {/* Card 5: Total Orders & Daily Average */}
            <div className="p-4 bg-zinc-900/60 border border-zinc-900 rounded-2xl space-y-1 col-span-2 md:col-span-1">
              <span className="text-xs text-zinc-400 uppercase font-medium">Total Orders</span>
              <span className="text-xl md:text-2xl font-bold text-yellow-400 tracking-tight block">
                {s6WeeklyData.totalOrders} Orders
              </span>
              <span className="text-[11px] text-zinc-500 block">
                {s6WeeklyData.totalOrders > 0
                  ? `Avg ${(s6WeeklyData.totalOrders / 7).toFixed(1)} orders / day`
                  : 'Across Monday to Sunday'}
              </span>
            </div>
          </div>

          {/* 7-Day Visual SVG Distribution Chart */}
          <div className="bg-zinc-900/40 rounded-2xl p-5 border border-zinc-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-yellow-400" />
                  <span>
                    Weekly Distribution Profile • Monday to Sunday
                    {s6Metric === 'orders' ? ' (Order Volume)' : s6Metric === 'sales' ? ' (Gross Revenue)' : ' (Net Profit)'}
                  </span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Comparative day-of-week performance highlighting highest gross sales, net profit, and rush volume.
                </p>
              </div>

              {/* Legend */}
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-gradient-to-r from-yellow-400 to-amber-500 shadow-sm" />
                  <span className="text-zinc-300 font-medium">Peak / Top Day</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" />
                  <span className="text-zinc-300 font-medium">Active Day</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-zinc-800 border border-zinc-700" />
                  <span className="text-zinc-500 font-medium">Low / Zero Activity</span>
                </div>
              </div>
            </div>

            {/* SVG Interactive Chart Area */}
            <div className="relative w-full overflow-x-auto select-none pt-2">
              <svg
                key={s6AnimationKey}
                viewBox={`0 0 ${svgW} ${svgH + 20}`}
                className="w-full h-auto min-w-[720px] overflow-visible"
              >
                <defs>
                  {/* Top / Peak Day Gold Gradient */}
                  <linearGradient id="weekGoldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#facc15" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.3" />
                  </linearGradient>

                  {/* Active Day Teal / Blue Gradient */}
                  <linearGradient id="weekTealGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.25" />
                  </linearGradient>

                  {/* Profit Emerald Gradient */}
                  <linearGradient id="weekEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.25" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                  const y = padTop + chartH - pct * chartH;
                  const labelVal = pct * s6MaxVal;
                  const formatted = s6Metric === 'orders'
                    ? Math.round(labelVal).toString()
                    : formatINR(Math.round(labelVal));

                  return (
                    <g key={idx}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={padLeft + chartW}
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
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {formatted}
                      </text>
                    </g>
                  );
                })}

                {/* 7 Day Vertical Columns */}
                {s6WeeklyData.days.map((day, i) => {
                  const val = s6Metric === 'orders' ? day.orderCount : s6Metric === 'sales' ? day.sales : day.profit;
                  const coords = getS6BarCoordinates(i, val);
                  const isTopDay = s6Metric === 'orders'
                    ? day.isBusiest
                    : s6Metric === 'sales'
                    ? day.isTopSales
                    : day.isTopProfit;

                  const colW = chartW / 7;
                  const colX = padLeft + i * colW;
                  const isHovered = s6HoverDay === i;

                  return (
                    <g
                      key={day.shortName}
                      onMouseEnter={() => setS6HoverDay(i)}
                      onMouseLeave={() => setS6HoverDay(null)}
                      className="cursor-pointer"
                    >
                      {/* Transparent hit/hover zone */}
                      <rect
                        x={colX}
                        y={padTop}
                        width={colW}
                        height={chartH + padBottom}
                        fill={isHovered ? 'rgba(250, 204, 21, 0.06)' : 'transparent'}
                        rx="8"
                        className="transition-colors duration-150"
                      />

                      {/* Bar Column */}
                      {val > 0 ? (
                        <rect
                          x={coords.x}
                          y={coords.y}
                          width={coords.w}
                          height={Math.max(coords.barH, 4)}
                          rx="8"
                          fill={
                            isTopDay
                              ? 'url(#weekGoldGrad)'
                              : s6Metric === 'profit'
                              ? 'url(#weekEmeraldGrad)'
                              : 'url(#weekTealGrad)'
                          }
                          stroke={isTopDay ? '#facc15' : s6Metric === 'profit' ? '#34d399' : '#38bdf8'}
                          strokeWidth={isHovered ? 2 : 1}
                          className="animate-bar-smooth transition-all duration-200"
                        />
                      ) : (
                        <rect
                          x={coords.x}
                          y={padTop + chartH - 4}
                          width={coords.w}
                          height="4"
                          rx="2"
                          fill="#3f3f46"
                          opacity="0.4"
                        />
                      )}

                      {/* Peak Crown Badge above top-performing bar */}
                      {isTopDay && val > 0 && (
                        <g transform={`translate(${coords.x + coords.w / 2}, ${coords.y - 12})`}>
                          <rect
                            x="-32"
                            y="-14"
                            width="64"
                            height="16"
                            rx="8"
                            fill="#facc15"
                            className="shadow-md"
                          />
                          <text
                            x="0"
                            y="-3"
                            textAnchor="middle"
                            fill="#000000"
                            fontSize="9"
                            fontWeight="900"
                            letterSpacing="0.5"
                          >
                            TOP DAY
                          </text>
                        </g>
                      )}

                      {/* Numeric Value on top of bar */}
                      {val > 0 && !isTopDay && (
                        <text
                          x={coords.x + coords.w / 2}
                          y={coords.y - 6}
                          textAnchor="middle"
                          fill="#e4e4e7"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {s6Metric === 'orders' ? val : formatINR(val)}
                        </text>
                      )}

                      {/* Bottom X-Axis Label: Day abbreviation */}
                      <text
                        x={coords.x + coords.w / 2}
                        y={padTop + chartH + 20}
                        textAnchor="middle"
                        fill={isHovered || isTopDay ? '#facc15' : '#a1a1aa'}
                        fontSize="12"
                        fontWeight={isTopDay || isHovered ? '800' : '600'}
                      >
                        {day.shortName}
                      </text>

                      {/* Orders count micro-subtext under day name */}
                      <text
                        x={coords.x + coords.w / 2}
                        y={padTop + chartH + 34}
                        textAnchor="middle"
                        fill="#71717a"
                        fontSize="9"
                        fontWeight="500"
                      >
                        {day.orderCount} orders
                      </text>
                    </g>
                  );
                })}

                {/* Smooth Trend Curve connecting the tops of the bars */}
                <path
                  d={s6TrendLinePath}
                  fill="none"
                  stroke={s6Metric === 'profit' ? '#10b981' : '#facc15'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-line-sales"
                  opacity="0.85"
                />

                {/* Highlight Circle Markers on curve */}
                {s6WeeklyData.days.map((day, i) => {
                  const val = s6Metric === 'orders' ? day.orderCount : s6Metric === 'sales' ? day.sales : day.profit;
                  const coords = getS6LineCoordinates(i, val);
                  const isHovered = s6HoverDay === i;
                  const isTopDay = s6Metric === 'orders'
                    ? day.isBusiest
                    : s6Metric === 'sales'
                    ? day.isTopSales
                    : day.isTopProfit;

                  return (
                    <circle
                      key={i}
                      cx={coords.x}
                      cy={coords.y}
                      r={isHovered ? 6 : isTopDay ? 5 : 3.5}
                      fill={isTopDay ? '#facc15' : s6Metric === 'profit' ? '#10b981' : '#06b6d4'}
                      stroke="#09090b"
                      strokeWidth="2"
                      className="transition-all duration-150"
                    />
                  );
                })}
              </svg>

              {/* Floating Tooltip */}
              {s6HoverDay !== null && s6WeeklyData.days[s6HoverDay] && (() => {
                const day = s6WeeklyData.days[s6HoverDay];
                const colW = chartW / 7;
                const tooltipX = padLeft + s6HoverDay * colW + colW * 0.5;

                return (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${Math.min(Math.max(tooltipX, 120), svgW - 140)}px`,
                      top: '12px',
                      transform: 'translateX(-50%)'
                    }}
                    className="bg-zinc-950/95 border border-zinc-700 rounded-xl p-3 shadow-2xl space-y-1.5 min-w-[210px] pointer-events-none z-30 text-xs backdrop-blur-md"
                  >
                    <div className="font-bold text-white border-b border-zinc-800 pb-1 flex justify-between items-center">
                      <span className="text-sm font-extrabold">{day.dayName}</span>
                      <span className="text-yellow-400 font-bold">{day.orderCount} orders ({day.ordersShare}%)</span>
                    </div>
                    <div className="space-y-1 pt-1 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-zinc-400">Gross Sales:</span>
                        <span className="font-bold text-yellow-400 font-mono">{formatINR(day.sales)} ({day.salesShare}%)</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-zinc-400">Net Profit:</span>
                        <span className="font-bold text-emerald-400 font-mono">{formatINR(day.profit)} ({day.margin}% margin)</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-zinc-400">Average Ticket:</span>
                        <span className="font-semibold text-zinc-200 font-mono">{formatINR(day.aov)} / order</span>
                      </div>
                    </div>

                    {/* Platform Split in Tooltip */}
                    {Object.keys(day.platformBreakdown).length > 0 && (
                      <div className="pt-1.5 border-t border-zinc-800 space-y-1">
                        <span className="text-[10px] text-zinc-400 font-bold uppercase block">Channel Split:</span>
                        {Object.entries(day.platformBreakdown).map(([plat, pData]) => (
                          <div key={plat} className="flex justify-between items-center text-[11px]">
                            <span className="text-zinc-300 font-medium">{plat}:</span>
                            <span className="font-mono text-white">{pData.count} orders ({formatINR(pData.sales)})</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="text-xs text-zinc-500 text-center pt-2 border-t border-zinc-900">
              Tip: Hover over any day column to view ticket size, channel split, and complete sales and profit margins.
            </div>
          </div>

          {/* 7-Day Detailed Performance Cards Grid */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
              7-Day Performance & Platform Breakdown (Monday to Sunday)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7 gap-3">
              {s6WeeklyData.days.map((day) => {
                const isHighlight = day.isTopSales || day.isTopProfit || day.isBusiest;

                return (
                  <div
                    key={day.dayName}
                    className={`p-3.5 rounded-2xl border transition-all duration-200 space-y-2.5 flex flex-col justify-between ${
                      isHighlight
                        ? 'bg-zinc-900/90 border-yellow-400/40 shadow-lg shadow-yellow-400/5'
                        : 'bg-zinc-900/40 border-zinc-900 hover:border-zinc-800'
                    }`}
                  >
                    <div>
                      {/* Day Header & Badges */}
                      <div className="flex items-center justify-between pb-1.5 border-b border-zinc-800/80">
                        <span className="font-extrabold text-white text-sm tracking-wide">
                          {day.dayName}
                        </span>

                        <div className="flex items-center gap-1">
                          {day.isTopSales && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-yellow-400 text-black shadow-sm" title="Highest Gross Sales">
                              🏆 Top Sales
                            </span>
                          )}
                          {!day.isTopSales && day.isTopProfit && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-400 text-black shadow-sm" title="Highest Net Profit">
                              💰 Top Profit
                            </span>
                          )}
                          {!day.isTopSales && !day.isTopProfit && day.isBusiest && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-orange-400 text-black shadow-sm" title="Most Orders">
                              🔥 Busiest
                            </span>
                          )}
                          {day.isSlowest && day.orderCount > 0 && !isHighlight && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60" title="Slowest volume day">
                              Slow Day
                            </span>
                          )}
                          {day.orderCount === 0 && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-500 border border-zinc-800">
                              Zero Orders
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Main Metrics */}
                      <div className="space-y-1.5 pt-1.5">
                        {/* Orders Count */}
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-zinc-400">Orders:</span>
                          <span className="font-extrabold text-white font-mono">
                            {day.orderCount} <span className="text-[10px] font-normal text-zinc-500">({day.ordersShare}%)</span>
                          </span>
                        </div>

                        {/* Gross Sales */}
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-zinc-400">Gross Sales:</span>
                          <span className="font-black text-yellow-400 font-mono">
                            {formatINR(day.sales)}
                          </span>
                        </div>

                        {/* Net Profit */}
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-zinc-400">Net Profit:</span>
                          <span className="font-black text-emerald-400 font-mono">
                            {formatINR(day.profit)}
                          </span>
                        </div>

                        {/* Profit Margin & AOV */}
                        <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-0.5">
                          <span>Margin: <strong className="text-zinc-300 font-mono">{day.margin}%</strong></span>
                          <span>AOV: <strong className="text-zinc-300 font-mono">{formatINR(day.aov)}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar & Channel Distribution */}
                    <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                      <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(day.salesShare, 2)}%`,
                            backgroundColor: isHighlight ? '#facc15' : '#06b6d4'
                          }}
                        />
                      </div>

                      {/* Channel breakdown pills */}
                      {Object.keys(day.platformBreakdown).length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {Object.entries(day.platformBreakdown).slice(0, 3).map(([plat, pData], pIdx) => {
                            const theme = getPlatformTheme(plat, pIdx);
                            return (
                              <span
                                key={plat}
                                className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-zinc-800/70 border border-zinc-700/50 text-zinc-300"
                                title={`${plat}: ${pData.count} orders (${formatINR(pData.sales)})`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.stroke }} />
                                <span>{plat.slice(0, 3)}:</span>
                                <span className="font-bold text-white">{pData.count}</span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-[10px] text-zinc-500 block">No channel activity</span>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekly Operational & Strategic Insights Panel */}
          <div className="p-5 bg-zinc-900/40 border border-zinc-900 rounded-2xl space-y-4">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
              <Coffee className="w-4 h-4 text-yellow-400" />
              <span>Weekly Culinary Shift & Inventory Planning Insights</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Weekend vs Weekday Revenue & Volume Split */}
              <div className="p-4 bg-zinc-900/70 border border-zinc-800/80 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">Weekday vs. Weekend Split</span>
                  <span className="text-[10px] font-bold text-zinc-400 uppercase">Revenue Contribution</span>
                </div>

                {/* Split Dual-Bar */}
                <div className="w-full bg-zinc-800 h-3 rounded-full overflow-hidden flex">
                  <div
                    style={{ width: `${s6WeeklyData.weekdaySalesPct}%` }}
                    className="h-full bg-cyan-500 transition-all duration-500"
                    title={`Weekday: ${s6WeeklyData.weekdaySalesPct}%`}
                  />
                  <div
                    style={{ width: `${s6WeeklyData.weekendSalesPct}%` }}
                    className="h-full bg-yellow-400 transition-all duration-500"
                    title={`Weekend: ${s6WeeklyData.weekendSalesPct}%`}
                  />
                </div>

                {/* Figures comparison */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-2.5 bg-zinc-950/60 rounded-xl border border-zinc-800/60 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-cyan-500" />
                      <span className="text-xs font-bold text-zinc-200">Weekdays (Mon–Thu)</span>
                    </div>
                    <div className="text-sm font-black text-white">{formatINR(s6WeeklyData.weekdaySales)}</div>
                    <div className="text-[11px] text-zinc-400">
                      {s6WeeklyData.weekdayOrders} orders • {s6WeeklyData.weekdaySalesPct}% share
                    </div>
                    <div className="text-[10px] text-emerald-400 font-semibold">
                      Profit: {formatINR(s6WeeklyData.weekdayProfit)}
                    </div>
                  </div>

                  <div className="p-2.5 bg-zinc-950/60 rounded-xl border border-zinc-800/60 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-yellow-400" />
                      <span className="text-xs font-bold text-zinc-200">Weekend (Fri–Sun)</span>
                    </div>
                    <div className="text-sm font-black text-white">{formatINR(s6WeeklyData.weekendSales)}</div>
                    <div className="text-[11px] text-zinc-400">
                      {s6WeeklyData.weekendOrders} orders • {s6WeeklyData.weekendSalesPct}% share
                    </div>
                    <div className="text-[10px] text-emerald-400 font-semibold">
                      Profit: {formatINR(s6WeeklyData.weekendProfit)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Actionable Kitchen Strategies */}
              <div className="p-4 bg-zinc-900/70 border border-zinc-800/80 rounded-2xl space-y-3 flex flex-col justify-between">
                <div>
                  <span className="font-bold text-white text-xs block mb-2">Operational Recommendations</span>
                  <div className="space-y-2 text-xs">
                    {/* Peak Day prep alert */}
                    {s6WeeklyData.topSalesDay && s6WeeklyData.topSalesDay.sales > 0 ? (
                      <div className="p-2.5 bg-yellow-400/10 border border-yellow-400/20 rounded-xl space-y-0.5">
                        <div className="font-bold text-yellow-400 flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5" />
                          <span>Peak Revenue Window: {s6WeeklyData.topSalesDay.dayName}</span>
                        </div>
                        <p className="text-zinc-300 text-[11px] leading-relaxed">
                          {s6WeeklyData.topSalesDay.dayName} accounts for <strong>{s6WeeklyData.topSalesDay.salesShare}%</strong> of total sales ({formatINR(s6WeeklyData.topSalesDay.sales)}). Ensure extra stock of high-runner ingredients and packaging containers are replenished before {s6WeeklyData.topSalesDay.dayName}.
                        </p>
                      </div>
                    ) : null}

                    {/* Slow day strategy */}
                    {s6WeeklyData.slowestDay && s6WeeklyData.slowestDay.orderCount > 0 ? (
                      <div className="p-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl space-y-0.5">
                        <div className="font-bold text-zinc-300 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Off-Peak Optimization: {s6WeeklyData.slowestDay.dayName}</span>
                        </div>
                        <p className="text-zinc-400 text-[11px] leading-relaxed">
                          {s6WeeklyData.slowestDay.dayName} experiences the lowest traffic ({s6WeeklyData.slowestDay.orderCount} orders). Utilize this window for kitchen deep cleans, batch sauce/prep cook cycles, and consider running targeted platform promo discounts to stimulate mid-week demand.
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="text-[10px] text-zinc-500 pt-1 border-t border-zinc-800">
                  Data reflects orders matching current Year, Month, Date range, and Platform filters.
                </div>
              </div>

            </div>
          </div>

        </div>
      )}

      {/* =========================================================================
          SECTION 7: PAYOUTS & 5-LINE FINANCIAL RECONCILIATION
          ========================================================================= */}
      {activeTab === 'payout' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-6">
          
          {/* Section 7 Header & Controls */}
          <div className="space-y-4 pb-5 border-b border-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-lg shadow-yellow-400/5">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg md:text-xl font-black text-white tracking-tight flex items-center gap-2">
                      Payout & 5-Line Reconciliation
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-400 border border-yellow-400/30">
                        Multi-Metric Graph
                      </span>
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Track Total vs Actual Payouts, Net Profits, and Kitchen Base Material Investments simultaneously
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadData()}
                  className="flex items-center gap-2 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-semibold border border-zinc-800 transition cursor-pointer"
                  title="Reload payouts and orders data"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-yellow-400' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Top Filter Bar */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              
              {/* Delivery Platform Filter */}
              <div className="flex items-center gap-2 bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2">
                <span className="text-xs text-zinc-400 font-medium">Platform:</span>
                <select
                  value={payoutPlatform}
                  onChange={(e) => setPayoutPlatform(e.target.value)}
                  className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer pr-2"
                >
                  <option value="ALL" className="bg-zinc-900 text-white">All Platforms</option>
                  {availablePlatforms.map((plat) => (
                    <option key={plat} value={plat} className="bg-zinc-900 text-white">
                      {plat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Timeframe Selector Pills */}
              <div className="flex flex-wrap items-center gap-1.5 bg-zinc-900/60 p-1 rounded-xl border border-zinc-800">
                {[
                  { key: 'today', label: 'Today' },
                  { key: 'yesterday', label: 'Yesterday' },
                  { key: '7days', label: 'Last 7 Days' },
                  { key: 'month_year', label: 'Month & Year' },
                  { key: 'custom', label: 'Custom Date' },
                  { key: 'all', label: 'All Time' },
                ].map((tf) => (
                  <button
                    key={tf.key}
                    type="button"
                    onClick={() => setPayoutTimeframe(tf.key as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      payoutTimeframe === tf.key
                        ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/20'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              {/* Dynamic Sub-filters: Month & Year Selector */}
              {payoutTimeframe === 'month_year' && (
                <div className="flex items-center gap-2 animate-fade-in">
                  <div className="flex items-center gap-2 bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2">
                    <span className="text-xs text-zinc-400 font-medium">Year:</span>
                    <select
                      value={payoutSelectedYear}
                      onChange={(e) => setPayoutSelectedYear(e.target.value)}
                      className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer"
                    >
                      {availableYears.map((yr) => (
                        <option key={yr} value={String(yr)} className="bg-zinc-900 text-white">
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2">
                    <span className="text-xs text-zinc-400 font-medium">Month:</span>
                    <select
                      value={payoutSelectedMonth}
                      onChange={(e) => setPayoutSelectedMonth(e.target.value)}
                      className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer"
                    >
                      {MONTH_NAMES.map((name, idx) => (
                        <option key={name} value={String(idx)} className="bg-zinc-900 text-white">
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Dynamic Sub-filters: Custom Date Range */}
              {payoutTimeframe === 'custom' && (
                <div className="flex items-center gap-2 animate-fade-in">
                  <div className="flex items-center gap-2 bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-1.5">
                    <span className="text-xs text-zinc-400 font-medium">From:</span>
                    <input
                      type="date"
                      value={payoutFromDate}
                      onChange={(e) => setPayoutFromDate(e.target.value)}
                      className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center gap-2 bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-1.5">
                    <span className="text-xs text-zinc-400 font-medium">To:</span>
                    <input
                      type="date"
                      value={payoutToDate}
                      onChange={(e) => setPayoutToDate(e.target.value)}
                      className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* 5 Top Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            
            {/* Card 1: Total Payout (Expected) */}
            <div
              className={`p-4 rounded-2xl border transition relative overflow-hidden ${
                payoutShowTotalPayout
                  ? 'bg-yellow-500/10 border-yellow-500/30'
                  : 'bg-zinc-900/40 border-zinc-800 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 ring-4 ring-yellow-400/20" />
                  <span className="text-xs font-bold text-zinc-300">1. Total Payout</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPayoutShowTotalPayout(!payoutShowTotalPayout)}
                  className="text-zinc-400 hover:text-white transition cursor-pointer"
                  title="Toggle Total Payout Line on graph"
                >
                  {payoutShowTotalPayout ? <Eye className="w-4 h-4 text-yellow-400" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-3">
                <div className="text-xl font-black text-white tracking-tight">
                  {formatINR(payoutChartData.totals.totalPayout)}
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  Expected sales post-commission
                </div>
              </div>
            </div>

            {/* Card 2: Actual Payout (Received) */}
            <div
              className={`p-4 rounded-2xl border transition relative overflow-hidden ${
                payoutShowActualPayout
                  ? 'bg-sky-500/10 border-sky-500/30'
                  : 'bg-zinc-900/40 border-zinc-800 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400 ring-4 ring-sky-400/20" />
                  <span className="text-xs font-bold text-zinc-300">2. Actual Payout</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPayoutShowActualPayout(!payoutShowActualPayout)}
                  className="text-zinc-400 hover:text-white transition cursor-pointer"
                  title="Toggle Actual Payout Line on graph"
                >
                  {payoutShowActualPayout ? <Eye className="w-4 h-4 text-sky-400" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-3">
                <div className="text-xl font-black text-white tracking-tight">
                  {formatINR(payoutChartData.totals.actualPayout)}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                  {payoutChartData.totals.payoutDiff === 0 ? (
                    <span className="text-zinc-400">Match (₹0 variance)</span>
                  ) : payoutChartData.totals.payoutDiff > 0 ? (
                    <span className="text-emerald-400 font-semibold">
                      +{formatINR(payoutChartData.totals.payoutDiff)} surplus
                    </span>
                  ) : (
                    <span className="text-rose-400 font-semibold">
                      {formatINR(payoutChartData.totals.payoutDiff)} deduction
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Card 3: Total Profit (Expected) */}
            <div
              className={`p-4 rounded-2xl border transition relative overflow-hidden ${
                payoutShowTotalProfit
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-zinc-900/40 border-zinc-800 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-400/20" />
                  <span className="text-xs font-bold text-zinc-300">3. Total Profit</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPayoutShowTotalProfit(!payoutShowTotalProfit)}
                  className="text-zinc-400 hover:text-white transition cursor-pointer"
                  title="Toggle Total Profit Line on graph"
                >
                  {payoutShowTotalProfit ? <Eye className="w-4 h-4 text-emerald-400" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-3">
                <div className="text-xl font-black text-white tracking-tight">
                  {formatINR(payoutChartData.totals.totalProfit)}
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  {payoutChartData.totals.totalPayout > 0
                    ? `${Math.round((payoutChartData.totals.totalProfit / payoutChartData.totals.totalPayout) * 100)}% expected margin`
                    : 'Expected net profit'}
                </div>
              </div>
            </div>

            {/* Card 4: Actual Profit (Realized) */}
            <div
              className={`p-4 rounded-2xl border transition relative overflow-hidden ${
                payoutShowActualProfit
                  ? 'bg-purple-500/10 border-purple-500/30'
                  : 'bg-zinc-900/40 border-zinc-800 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-400 ring-4 ring-purple-400/20" />
                  <span className="text-xs font-bold text-zinc-300">4. Actual Profit</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPayoutShowActualProfit(!payoutShowActualProfit)}
                  className="text-zinc-400 hover:text-white transition cursor-pointer"
                  title="Toggle Actual Profit Line on graph"
                >
                  {payoutShowActualProfit ? <Eye className="w-4 h-4 text-purple-400" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-3">
                <div className="text-xl font-black text-white tracking-tight">
                  {formatINR(payoutChartData.totals.actualProfit)}
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  {payoutChartData.totals.actualPayout > 0
                    ? `${Math.round((payoutChartData.totals.actualProfit / payoutChartData.totals.actualPayout) * 100)}% realized margin`
                    : 'Bank-settled net profit'}
                </div>
              </div>
            </div>

            {/* Card 5: Invested (Ingredients + Packaging) */}
            <div
              className={`p-4 rounded-2xl border transition relative overflow-hidden ${
                payoutShowInvested
                  ? 'bg-rose-500/10 border-rose-500/30'
                  : 'bg-zinc-900/40 border-zinc-800 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400 ring-4 ring-rose-400/20" />
                  <span className="text-xs font-bold text-zinc-300">5. Invested Base</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPayoutShowInvested(!payoutShowInvested)}
                  className="text-zinc-400 hover:text-white transition cursor-pointer"
                  title="Toggle Invested Line on graph"
                >
                  {payoutShowInvested ? <Eye className="w-4 h-4 text-rose-400" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-3">
                <div className="text-xl font-black text-white tracking-tight">
                  {formatINR(payoutChartData.totals.invested)}
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  Ingredients + Packaging
                </div>
              </div>
            </div>

          </div>

          {/* Unified 5-Line Chart Container */}
          <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-5 space-y-4">
            
            {/* Chart Title and Interactive Legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-yellow-400" />
                  {payoutChartData.title}
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Click any line legend below to show or isolate specific metrics
                </p>
              </div>

              {/* Interactive Legend Pills with Toggles */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                
                {/* Line 1: Total Payout */}
                <button
                  type="button"
                  onClick={() => setPayoutShowTotalPayout(!payoutShowTotalPayout)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    payoutShowTotalPayout
                      ? 'bg-yellow-400/10 border-yellow-400/40 text-yellow-400 font-bold'
                      : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
                  }`}
                >
                  <span className="w-2.5 h-1 rounded-full bg-yellow-400" />
                  <span>Total Payout</span>
                </button>

                {/* Line 2: Actual Payout */}
                <button
                  type="button"
                  onClick={() => setPayoutShowActualPayout(!payoutShowActualPayout)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    payoutShowActualPayout
                      ? 'bg-sky-400/10 border-sky-400/40 text-sky-400 font-bold'
                      : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
                  }`}
                >
                  <span className="w-2.5 h-1 rounded-full bg-sky-400" />
                  <span>Actual Payout</span>
                </button>

                {/* Line 3: Total Profit */}
                <button
                  type="button"
                  onClick={() => setPayoutShowTotalProfit(!payoutShowTotalProfit)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    payoutShowTotalProfit
                      ? 'bg-emerald-400/10 border-emerald-400/40 text-emerald-400 font-bold'
                      : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
                  }`}
                >
                  <span className="w-2.5 h-1 rounded-full bg-emerald-400" />
                  <span>Total Profit</span>
                </button>

                {/* Line 4: Actual Profit */}
                <button
                  type="button"
                  onClick={() => setPayoutShowActualProfit(!payoutShowActualProfit)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    payoutShowActualProfit
                      ? 'bg-purple-400/10 border-purple-400/40 text-purple-400 font-bold'
                      : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
                  }`}
                >
                  <span className="w-2.5 h-1 rounded-full bg-purple-400" />
                  <span>Actual Profit</span>
                </button>

                {/* Line 5: Invested */}
                <button
                  type="button"
                  onClick={() => setPayoutShowInvested(!payoutShowInvested)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    payoutShowInvested
                      ? 'bg-rose-400/10 border-rose-400/40 text-rose-400 font-bold'
                      : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 line-through'
                  }`}
                >
                  <span className="w-2.5 h-1 rounded-full bg-rose-400" />
                  <span>Invested (Ing+Pkg)</span>
                </button>

              </div>
            </div>

            {/* SVG 5-Line Graph Viewport */}
            {payoutPoints.length === 0 ? (
              <div className="py-16 text-center text-zinc-500 space-y-2">
                <CreditCard className="w-10 h-10 mx-auto opacity-30 text-zinc-400" />
                <div className="text-sm font-semibold">No reconciliation data for this period</div>
                <div className="text-xs text-zinc-600 max-w-sm mx-auto">
                  Try adjusting the platform or selecting another timeframe such as Month & Year or All Time.
                </div>
              </div>
            ) : (
              <div className="relative w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${pSvgW} ${pSvgH}`}
                  className="w-full h-80 overflow-visible select-none"
                  onMouseLeave={() => setPayoutHoverIndex(null)}
                >
                  <defs>
                    <filter id="payoutDropGlow" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow dx="0" dy="2" stdDeviation="4" floodOpacity="0.4" />
                    </filter>
                  </defs>

                  {/* Horizontal Y-Axis Gridlines & Labels */}
                  {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                    const y = pPadTop + pChartH - pct * pChartH;
                    const val = pChartMin + pct * pRange;
                    return (
                      <g key={idx}>
                        <line
                          x1={pPadLeft}
                          y1={y}
                          x2={pSvgW - pPadRight}
                          y2={y}
                          stroke="#27272a"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                        <text
                          x={pPadLeft - 10}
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

                  {/* Break-even ₹0 Baseline (if scale includes negative profits) */}
                  {pChartMin < 0 && (
                    <g>
                      <line
                        x1={pPadLeft}
                        y1={pPadTop + pChartH - ((0 - pChartMin) / pRange) * pChartH}
                        x2={pSvgW - pPadRight}
                        y2={pPadTop + pChartH - ((0 - pChartMin) / pRange) * pChartH}
                        stroke="#e11d48"
                        strokeDasharray="6 3"
                        strokeWidth="1.5"
                        opacity="0.6"
                      />
                      <text
                        x={pSvgW - pPadRight + 4}
                        y={pPadTop + pChartH - ((0 - pChartMin) / pRange) * pChartH + 3}
                        fill="#f43f5e"
                        fontSize="8.5"
                        fontWeight="bold"
                      >
                        ₹0
                      </text>
                    </g>
                  )}

                  {/* 1. Total Payout Line (Yellow #facc15) */}
                  {payoutShowTotalPayout && totalPayoutPath && (
                    <path
                      d={totalPayoutPath}
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 2px 8px rgba(250,204,21,0.45))' }}
                    />
                  )}

                  {/* 2. Actual Payout Line (Sky Blue #38bdf8) */}
                  {payoutShowActualPayout && actualPayoutPath && (
                    <path
                      d={actualPayoutPath}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 2px 8px rgba(56,189,248,0.45))' }}
                    />
                  )}

                  {/* 3. Total Profit Line (Emerald Green #34d399) */}
                  {payoutShowTotalProfit && totalProfitPath && (
                    <path
                      d={totalProfitPath}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 2px 6px rgba(52,211,153,0.4))' }}
                    />
                  )}

                  {/* 4. Actual Profit Line (Vibrant Purple #c084fc) */}
                  {payoutShowActualProfit && actualProfitPath && (
                    <path
                      d={actualProfitPath}
                      fill="none"
                      stroke="#c084fc"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 2px 6px rgba(192,132,252,0.4))' }}
                    />
                  )}

                  {/* 5. Invested in Ingredients + Packaging (Coral Rose #f43f5e) */}
                  {payoutShowInvested && investedPath && (
                    <path
                      d={investedPath}
                      fill="none"
                      stroke="#f43f5e"
                      strokeWidth="2"
                      strokeDasharray="5 3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 2px 6px rgba(244,63,94,0.4))' }}
                    />
                  )}

                  {/* Data Points, Marker Nodes, and Hover Columns */}
                  {payoutPoints.map((pt, i) => {
                    const isHovered = payoutHoverIndex === i;
                    const c1 = getPayoutCoord(i, pt.totalPayout);
                    const c2 = getPayoutCoord(i, pt.actualPayout);
                    const c3 = getPayoutCoord(i, pt.totalProfit);
                    const c4 = getPayoutCoord(i, pt.actualProfit);
                    const c5 = getPayoutCoord(i, pt.invested);

                    const showXLabel =
                      payoutPoints.length <= 15 ||
                      i === 0 ||
                      i === payoutPoints.length - 1 ||
                      i % Math.ceil(payoutPoints.length / 10) === 0;

                    return (
                      <g key={i}>
                        {/* Hover vertical guideline */}
                        {isHovered && (
                          <line
                            x1={c1.x}
                            y1={pPadTop}
                            x2={c1.x}
                            y2={pPadTop + pChartH}
                            stroke="#71717a"
                            strokeDasharray="2 2"
                            strokeWidth="1.5"
                          />
                        )}

                        {/* Dot 1: Total Payout */}
                        {payoutShowTotalPayout && (
                          <circle
                            cx={c1.x}
                            cy={c1.y}
                            r={isHovered ? '6' : '3'}
                            fill="#facc15"
                            stroke="#09090b"
                            strokeWidth="2"
                          />
                        )}

                        {/* Dot 2: Actual Payout */}
                        {payoutShowActualPayout && (
                          <circle
                            cx={c2.x}
                            cy={c2.y}
                            r={isHovered ? '5.5' : '3'}
                            fill="#38bdf8"
                            stroke="#09090b"
                            strokeWidth="2"
                          />
                        )}

                        {/* Dot 3: Total Profit */}
                        {payoutShowTotalProfit && (
                          <circle
                            cx={c3.x}
                            cy={c3.y}
                            r={isHovered ? '5' : '2.5'}
                            fill="#34d399"
                            stroke="#09090b"
                            strokeWidth="2"
                          />
                        )}

                        {/* Dot 4: Actual Profit */}
                        {payoutShowActualProfit && (
                          <circle
                            cx={c4.x}
                            cy={c4.y}
                            r={isHovered ? '5' : '2.5'}
                            fill="#c084fc"
                            stroke="#09090b"
                            strokeWidth="2"
                          />
                        )}

                        {/* Dot 5: Invested */}
                        {payoutShowInvested && (
                          <circle
                            cx={c5.x}
                            cy={c5.y}
                            r={isHovered ? '4.5' : '2'}
                            fill="#f43f5e"
                            stroke="#09090b"
                            strokeWidth="1.5"
                          />
                        )}

                        {/* X-Axis Date/Time Label */}
                        {showXLabel && (
                          <text
                            x={c1.x}
                            y={pPadTop + pChartH + 20}
                            textAnchor="middle"
                            fill={isHovered ? '#facc15' : '#a1a1aa'}
                            fontSize="9.5"
                            fontFamily="'Poppins', sans-serif"
                            fontWeight={isHovered ? '700' : '400'}
                          >
                            {pt.label}
                          </text>
                        )}

                        {/* Transparent Hover Hit Area Column */}
                        <rect
                          x={c1.x - pChartW / (payoutPoints.length * 2)}
                          y={pPadTop}
                          width={Math.max(pChartW / payoutPoints.length, 14)}
                          height={pChartH + 35}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setPayoutHoverIndex(i)}
                        />
                      </g>
                    );
                  })}
                </svg>

                {/* Floating Interactive Hover Tooltip */}
                {payoutHoverIndex !== null && payoutPoints[payoutHoverIndex] && (() => {
                  const pt = payoutPoints[payoutHoverIndex];
                  const c = getPayoutCoord(payoutHoverIndex, pt.totalPayout);
                  const diff = Math.round((pt.actualPayout - pt.totalPayout) * 100) / 100;
                  const profitDiff = Math.round((pt.actualProfit - pt.totalProfit) * 100) / 100;

                  return (
                    <div
                      style={{
                        position: 'absolute',
                        left: `${Math.min(Math.max(c.x, 110), pSvgW - 160)}px`,
                        top: '12px',
                        transform: 'translateX(-50%)'
                      }}
                      className="bg-zinc-950/95 border border-zinc-700 rounded-2xl p-3.5 shadow-2xl space-y-2 min-w-[210px] pointer-events-none z-30 text-xs backdrop-blur-md"
                    >
                      <div className="flex items-center justify-between pb-1.5 border-b border-zinc-800 text-zinc-300">
                        <span className="font-extrabold text-white text-xs">{pt.fullDateStr || pt.label}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 font-bold">
                          {pt.orderCount} orders
                        </span>
                      </div>

                      <div className="space-y-1.5 text-[11px]">
                        {payoutShowTotalPayout && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-zinc-400">
                              <span className="w-2 h-2 rounded-full bg-yellow-400" />
                              Total Payout:
                            </span>
                            <span className="font-bold text-yellow-400">{formatINR(pt.totalPayout)}</span>
                          </div>
                        )}

                        {payoutShowActualPayout && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-zinc-400">
                              <span className="w-2 h-2 rounded-full bg-sky-400" />
                              Actual Payout:
                            </span>
                            <span className="font-bold text-sky-400">{formatINR(pt.actualPayout)}</span>
                          </div>
                        )}

                        {/* Payout Variance Display */}
                        {payoutShowTotalPayout && payoutShowActualPayout && (
                          <div className="flex items-center justify-between gap-4 pt-0.5 border-t border-zinc-800/80 text-[10px]">
                            <span className="text-zinc-400">Payout Variance:</span>
                            <span
                              className={`font-extrabold ${
                                diff === 0
                                  ? 'text-zinc-400'
                                  : diff > 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {diff > 0 ? `+${formatINR(diff)}` : formatINR(diff)}
                            </span>
                          </div>
                        )}

                        {payoutShowTotalProfit && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-zinc-400">
                              <span className="w-2 h-2 rounded-full bg-emerald-400" />
                              Total Profit:
                            </span>
                            <span className="font-bold text-emerald-400">{formatINR(pt.totalProfit)}</span>
                          </div>
                        )}

                        {payoutShowActualProfit && (
                          <div className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-zinc-400">
                              <span className="w-2 h-2 rounded-full bg-purple-400" />
                              Actual Profit:
                            </span>
                            <span className="font-bold text-purple-400">{formatINR(pt.actualProfit)}</span>
                          </div>
                        )}

                        {/* Profit Variance Display */}
                        {payoutShowTotalProfit && payoutShowActualProfit && (
                          <div className="flex items-center justify-between gap-4 pt-0.5 border-t border-zinc-800/80 text-[10px]">
                            <span className="text-zinc-400">Profit Variance:</span>
                            <span
                              className={`font-extrabold ${
                                profitDiff === 0
                                  ? 'text-zinc-400'
                                  : profitDiff > 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {profitDiff > 0 ? `+${formatINR(profitDiff)}` : formatINR(profitDiff)}
                            </span>
                          </div>
                        )}

                        {payoutShowInvested && (
                          <div className="flex items-center justify-between gap-4 pt-0.5 border-t border-zinc-800/80">
                            <span className="flex items-center gap-1.5 text-zinc-400">
                              <span className="w-2 h-2 rounded-full bg-rose-400" />
                              Invested Base:
                            </span>
                            <span className="font-bold text-rose-400">{formatINR(pt.invested)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Date-Wise Reconciliation Breakdown Table */}
          <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-yellow-400" />
                  Detailed Payout & Profit Breakdown Table
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Full granular breakdown across the selected timeline
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-300 font-semibold">
                {payoutPoints.length} time intervals
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-zinc-300">
                <thead className="bg-zinc-900/80 text-[11px] text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                  <tr>
                    <th className="py-3 px-3">Interval / Date</th>
                    <th className="py-3 px-3 text-center">Orders</th>
                    <th className="py-3 px-3 text-right text-yellow-400">Total Payout</th>
                    <th className="py-3 px-3 text-right text-sky-400">Actual Payout</th>
                    <th className="py-3 px-3 text-right">Variance</th>
                    <th className="py-3 px-3 text-right text-emerald-400">Total Profit</th>
                    <th className="py-3 px-3 text-right text-purple-400">Actual Profit</th>
                    <th className="py-3 px-3 text-right text-rose-400">Invested Base</th>
                    <th className="py-3 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-medium">
                  {payoutPoints.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-zinc-500">
                        No rows found matching current filter
                      </td>
                    </tr>
                  ) : (
                    payoutPoints.map((pt, idx) => {
                      const diff = Math.round((pt.actualPayout - pt.totalPayout) * 100) / 100;
                      return (
                        <tr key={idx} className="hover:bg-zinc-900/40 transition">
                          <td className="py-2.5 px-3 font-semibold text-white">
                            {pt.fullDateStr || pt.label}
                          </td>
                          <td className="py-2.5 px-3 text-center text-zinc-400">
                            {pt.orderCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-yellow-400">
                            {formatINR(pt.totalPayout)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-sky-400">
                            {formatINR(pt.actualPayout)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[11px] ${
                                diff === 0
                                  ? 'text-zinc-400'
                                  : diff > 0
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : 'bg-rose-500/10 text-rose-400'
                              }`}
                            >
                              {diff > 0 ? `+${formatINR(diff)}` : formatINR(diff)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                            {formatINR(pt.totalProfit)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-purple-400">
                            {formatINR(pt.actualProfit)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-rose-400">
                            {formatINR(pt.invested)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {diff === 0 && pt.totalPayout > 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                Reconciled
                              </span>
                            ) : diff > 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">
                                Surplus
                              </span>
                            ) : pt.totalPayout > 0 && pt.actualPayout === 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                                Pending
                              </span>
                            ) : diff < 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                                Deduction
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800 text-zinc-400">
                                Inactive
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {payoutPoints.length > 0 && (
                  <tfoot className="bg-zinc-900 text-white font-bold border-t-2 border-zinc-700 text-xs">
                    <tr>
                      <td className="py-3 px-3">Grand Total</td>
                      <td className="py-3 px-3 text-center">{payoutChartData.totals.orderCount}</td>
                      <td className="py-3 px-3 text-right text-yellow-400">{formatINR(payoutChartData.totals.totalPayout)}</td>
                      <td className="py-3 px-3 text-right text-sky-400">{formatINR(payoutChartData.totals.actualPayout)}</td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] ${
                            payoutChartData.totals.payoutDiff === 0
                              ? 'text-zinc-400'
                              : payoutChartData.totals.payoutDiff > 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {payoutChartData.totals.payoutDiff > 0
                            ? `+${formatINR(payoutChartData.totals.payoutDiff)}`
                            : formatINR(payoutChartData.totals.payoutDiff)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-400">{formatINR(payoutChartData.totals.totalProfit)}</td>
                      <td className="py-3 px-3 text-right text-purple-400">{formatINR(payoutChartData.totals.actualProfit)}</td>
                      <td className="py-3 px-3 text-right text-rose-400">{formatINR(payoutChartData.totals.invested)}</td>
                      <td className="py-3 px-3 text-center text-zinc-400">—</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Business Logic Explainer Card */}
          <div className="p-4 bg-zinc-900/30 border border-zinc-800 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-zinc-400">
            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-yellow-400" />
                <span>1. Payout Calculation</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                <strong>Total Payout</strong> is gross sales minus platform delivery commission. <strong>Actual Payout</strong> represents settlement deposits received into the bank account.
              </p>
            </div>

            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>2. Profit Calculation</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                <strong>Total Profit</strong> = Total Payout – Invested Base. <strong>Actual Profit</strong> = Actual Payout – Invested Base. Discrepancies indicate uncredited settlements or TDS/platform adjustments.
              </p>
            </div>

            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span>3. Invested Base</span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Represents exact cost of raw materials (recipe ingredients) and packaging consumables required to produce orders fulfilled during the selected period.
              </p>
            </div>
          </div>

        </div>
      )}

      {/* =========================================================================
          SECTION 8: INVENTORY MOVEMENT & HEALTH REPORTING
          ========================================================================= */}
      {activeTab === 'inventory' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-6">

          {/* Top Controls & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-zinc-900">
            
            {/* Left side: Date presets & Platform filter & Item checkbox selector */}
            <div className="flex flex-wrap items-center gap-3">

              {/* Year Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Year:</span>
                <select
                  value={invSelectedYear}
                  onChange={(e) => {
                    setInvSelectedYear(e.target.value);
                    setInvDateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    invDateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                >
                  <option value="ALL">All Years</option>
                  {invAvailableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Month Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Month:</span>
                <select
                  value={invSelectedMonth}
                  onChange={(e) => {
                    setInvSelectedMonth(e.target.value);
                    setInvDateFilter('all');
                  }}
                  className={`bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition ${
                    invDateFilter !== 'all' ? 'opacity-60 hover:opacity-100' : ''
                  }`}
                >
                  <option value="ALL">All Months</option>
                  {invAvailableMonths.map((mIdx) => (
                    <option key={mIdx} value={mIdx}>
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Day Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Select Day:</span>
                <select
                  value={invSelectedDay}
                  onChange={(e) => setInvSelectedDay(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer"
                >
                  {DAY_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Presets Dropdown */}
              <div className="flex items-center">
                <span className="text-xs font-semibold text-zinc-400 uppercase mr-1.5 tracking-wide">Date:</span>
                <select
                  value={invDateFilter}
                  onChange={(e) => setInvDateFilter(e.target.value as any)}
                  className="bg-zinc-900 hover:bg-zinc-800/80 text-zinc-200 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition shadow-sm"
                >
                  <option value="today">Today (Default)</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="this_week">This Week</option>
                  <option value="this_month">This Month</option>
                  <option value="all">All Time</option>
                  <option value="custom">Custom Date Range (From - To)...</option>
                </select>
              </div>

              {/* Custom Date Pickers (Shown when custom is selected) */}
              {invDateFilter === 'custom' && (
                <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 animate-fade-in">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">From:</span>
                    <input
                      type="date"
                      value={invCustomFromDate}
                      onChange={(e) => setInvCustomFromDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                  <span className="text-zinc-600 font-bold">•</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">To:</span>
                    <input
                      type="date"
                      value={invCustomToDate}
                      onChange={(e) => setInvCustomToDate(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Platform Filter Dropdown */}
              <div className="flex items-center">
                <span className="text-xs font-semibold text-zinc-400 uppercase mr-1.5 tracking-wide">Platform:</span>
                <select
                  value={invPlatformFilter}
                  onChange={(e) => setInvPlatformFilter(e.target.value)}
                  className="bg-zinc-900 hover:bg-zinc-800/80 text-zinc-200 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50 cursor-pointer transition shadow-sm"
                >
                  <option value="ALL">All Platforms</option>
                  <option value="Offline">In-Store / Offline</option>
                  {deliveryAppNames.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Multi-Select Inventory Checkbox Dropdown */}
              <div className="relative" ref={invDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsInvDropdownOpen(!isInvDropdownOpen)}
                  className={`flex items-center gap-2 py-2 px-3.5 rounded-xl text-xs font-semibold border transition shadow-sm cursor-pointer ${
                    isInvDropdownOpen || selectedInventoryItemIds.length > 0
                      ? 'bg-zinc-900 border-yellow-400/60 text-white'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <Boxes className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                  <span className="truncate max-w-[150px] md:max-w-[200px]">
                    {selectedInventoryItemIds.length === 0
                      ? `All Inventory Items (${allInventoryItems.length})`
                      : selectedInventoryItemIds.length === allInventoryItems.length
                      ? `All Items Selected (${allInventoryItems.length})`
                      : `${selectedInventoryItemIds.length} Selected`}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${isInvDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Dropdown Popover */}
                {isInvDropdownOpen && (
                  <div className="absolute left-0 top-full mt-2 w-72 md:w-80 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-3 z-50 animate-fade-in space-y-2.5">
                    
                    {/* Search box inside dropdown */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="text"
                        placeholder="Search inventory items..."
                        value={invSearchQuery}
                        onChange={(e) => setInvSearchQuery(e.target.value)}
                        className="w-full bg-zinc-900 text-xs font-semibold text-zinc-200 pl-8 pr-7 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50"
                      />
                      {invSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setInvSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Action buttons: Select All / Clear All */}
                    <div className="flex items-center justify-between px-1 py-1 border-b border-zinc-900 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setSelectedInventoryItemIds(allInventoryItems.map((i) => i.id))}
                        className="text-yellow-400 hover:text-yellow-300 cursor-pointer"
                      >
                        Select All ({allInventoryItems.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedInventoryItemIds([])}
                        className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        Clear Selection
                      </button>
                    </div>

                    {/* Scrollable list of items with checkboxes */}
                    <div className="max-h-56 overflow-y-auto space-y-1 scrollbar-thin scrollbar-thumb-zinc-700 pr-1">
                      {allInventoryItems
                        .filter((it) => {
                          if (!invSearchQuery) return true;
                          const q = invSearchQuery.toLowerCase();
                          return it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q);
                        })
                        .map((item) => {
                          const isSelected = selectedInventoryItemIds.includes(item.id);
                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedInventoryItemIds(selectedInventoryItemIds.filter((id) => id !== item.id));
                                } else {
                                  setSelectedInventoryItemIds([...selectedInventoryItemIds, item.id]);
                                }
                              }}
                              className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition select-none ${
                                isSelected ? 'bg-yellow-400/10 text-yellow-300' : 'hover:bg-zinc-900 text-zinc-300'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-yellow-400 shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-zinc-600 shrink-0" />
                                )}
                                <span className="text-xs font-semibold truncate">{item.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                                  {item.category}
                                </span>
                                <span className="text-[10px] font-mono text-zinc-500">
                                  {item.defaultUnit}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      {allInventoryItems.filter((it) => {
                        if (!invSearchQuery) return true;
                        const q = invSearchQuery.toLowerCase();
                        return it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q);
                      }).length === 0 && (
                        <div className="py-4 text-center text-xs text-zinc-500">
                          No items match "{invSearchQuery}"
                        </div>
                      )}
                    </div>

                    {/* Popover footer */}
                    <div className="pt-2 border-t border-zinc-900 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setIsInvDropdownOpen(false)}
                        className="px-3 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-200"
                      >
                        Done
                      </button>
                    </div>

                  </div>
                )}
              </div>

            </div>

            {/* Right side: View mode toggle & Refresh */}
            <div className="flex items-center gap-3">
              {/* Unit / Currency toggle */}
              <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setInvViewMode('volume')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    invViewMode === 'volume'
                      ? 'bg-yellow-400 text-black shadow-md'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Volume (Units)
                </button>
                <button
                  type="button"
                  onClick={() => setInvViewMode('financial')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    invViewMode === 'financial'
                      ? 'bg-yellow-400 text-black shadow-md'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Financial (₹)
                </button>
              </div>

              {/* Refresh button */}
              <button
                type="button"
                onClick={loadData}
                className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl border border-zinc-800 transition cursor-pointer shadow-sm"
                title="Refresh Inventory Data"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

          </div>

          {/* =========================================================================
              OVERALL INVENTORY SUMMARY CARDS (8 METRIC TILES)
              ========================================================================= */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            
            {/* Card 1: Incoming Volume */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-emerald-500/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Incoming Volume</span>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition-transform">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl md:text-2xl font-black text-white">
                {invSummary.incomingVolume} <span className="text-xs font-bold text-zinc-400">{invActiveUnitLabel}</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500">
                <span className="text-emerald-400 font-bold">{invSummary.incomingCount}</span>
                <span>purchases recorded</span>
              </div>
            </div>

            {/* Card 2: Incoming Expenses */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-emerald-500/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Incoming Expenses</span>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition-transform">
                  <IndianRupee className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl md:text-2xl font-black text-emerald-400">
                {formatINR(invSummary.incomingExpenses)}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500">
                <span>Total purchase cost</span>
              </div>
            </div>

            {/* Card 3: Sales Revenue & Profit */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-yellow-400/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Order Sales & Profit</span>
                <div className="p-2 rounded-xl bg-yellow-400/10 text-yellow-400 group-hover:scale-110 transition-transform">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-xl md:text-2xl font-black text-yellow-400">
                  {formatINR(invSummary.totalOrderSales)}
                </div>
                <div className="text-right">
                  <span className={`text-sm md:text-base font-black ${invSummary.totalOrderProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {invSummary.totalOrderProfit >= 0 ? `+${formatINR(invSummary.totalOrderProfit)}` : formatINR(invSummary.totalOrderProfit)}
                  </span>
                  <span className="text-[10px] text-zinc-400 block font-semibold">profit</span>
                </div>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                <div className="flex items-center gap-1.5">
                  <span className="text-yellow-400 font-bold">{invSummary.totalOrdersCount}</span>
                  <span>orders served</span>
                </div>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                  invSummary.totalOrderSales > 0 && invSummary.totalOrderProfit >= 0
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-zinc-800 text-zinc-400'
                }`}>
                  {invSummary.totalOrderSales > 0 ? `${Math.round((invSummary.totalOrderProfit / invSummary.totalOrderSales) * 100)}% margin` : '0%'}
                </span>
              </div>
            </div>

            {/* Card 4: Volume Sold */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-sky-400/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Volume Sold</span>
                <div className="p-2 rounded-xl bg-sky-400/10 text-sky-400 group-hover:scale-110 transition-transform">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl md:text-2xl font-black text-sky-400">
                {invSummary.soldVolume} <span className="text-xs font-bold text-zinc-400">{invActiveUnitLabel}</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500">
                <span>{formatINR(invSummary.soldAmount)} direct BOM cost</span>
              </div>
            </div>

            {/* Card 5: Wastage */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-amber-400/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Wastage</span>
                <div className="p-2 rounded-xl bg-amber-400/10 text-amber-400 group-hover:scale-110 transition-transform">
                  <Flame className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl md:text-2xl font-black text-amber-400">
                {invSummary.wastageVolume} <span className="text-xs font-bold text-zinc-400">{invActiveUnitLabel}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                <span className="text-amber-300 font-bold">{formatINR(invSummary.wastageAmount)} loss</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/10 text-amber-400 font-extrabold">
                  {invSummary.wastageRatePct}% rate
                </span>
              </div>
            </div>

            {/* Card 6: Expired */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-rose-500/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Expired Stock</span>
                <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 group-hover:scale-110 transition-transform">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl md:text-2xl font-black text-rose-400">
                {invSummary.expiredVolume} <span className="text-xs font-bold text-zinc-400">{invActiveUnitLabel}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                <span className="text-rose-300 font-bold">{formatINR(invSummary.expiredAmount)} loss</span>
                <span className="text-[10px] text-zinc-400">{invSummary.expiredCount} incident(s)</span>
              </div>
            </div>

            {/* Card 7: Family Eaten */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-purple-500/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Family / Staff Eaten</span>
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 group-hover:scale-110 transition-transform">
                  <Coffee className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl md:text-2xl font-black text-purple-400">
                {invSummary.familyVolume} <span className="text-xs font-bold text-zinc-400">{invActiveUnitLabel}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                <span className="text-purple-300 font-bold">{formatINR(invSummary.familyAmount)} value</span>
                <span className="text-[10px] text-zinc-400">{invSummary.familyCount} entry(ies)</span>
              </div>
            </div>

            {/* Card 8: Net Movement & Health */}
            <div className="p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl hover:border-cyan-400/40 transition group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Net Movement</span>
                <div className="p-2 rounded-xl bg-cyan-400/10 text-cyan-400 group-hover:scale-110 transition-transform">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div className={`text-xl md:text-2xl font-black ${
                invSummary.netVolumeMovement >= 0 ? 'text-cyan-400' : 'text-amber-400'
              }`}>
                {invSummary.netVolumeMovement > 0 ? `+${invSummary.netVolumeMovement}` : invSummary.netVolumeMovement}{' '}
                <span className="text-xs font-bold text-zinc-400">{invActiveUnitLabel}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                <span className="text-zinc-400">Sold efficiency</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-400/10 text-cyan-400 font-extrabold">
                  {invSummary.soldEfficiencyPct}%
                </span>
              </div>
            </div>

          </div>

          {/* =========================================================================
              CHARTS GRID: TIMELINE FLOW CHART (LEFT) & OUTFLOW DONUT (RIGHT)
              ========================================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Graph 1: Timeline Volume & Financial Flow (2 Columns) */}
            <div className="lg:col-span-2 bg-zinc-900/40 border border-zinc-800 rounded-3xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm md:text-base font-bold text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-yellow-400" />
                    <span>Inventory Flow Timeline</span>
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Comparing Inflow vs Sales vs Waste vs Expired vs Family Eaten over time ({invViewMode === 'volume' ? 'Units' : 'Rupees ₹'})
                  </p>
                </div>

                {/* Legend Chips */}
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="text-zinc-400">Incoming</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                    <span className="text-zinc-400">Sold</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="text-zinc-400">Wastage</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span className="text-zinc-400">Expired</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                    <span className="text-zinc-400">Family</span>
                  </div>
                </div>
              </div>

              {/* SVG Timeline Chart Area */}
              {invTimelineData.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-zinc-800 rounded-2xl text-zinc-500 space-y-2">
                  <Boxes className="w-8 h-8 text-zinc-600 animate-pulse" />
                  <span className="text-xs font-medium">No inventory transactions found for this date range & filter</span>
                </div>
              ) : (() => {
                const svgW = 860;
                const svgH = 280;
                const pLeft = 55;
                const pRight = 25;
                const pTop = 30;
                const pBottom = 40;
                const cW = svgW - pLeft - pRight;
                const cH = svgH - pTop - pBottom;

                // Determine maximum value across all series
                let maxVal = 0;
                invTimelineData.forEach((pt) => {
                  const inV = invViewMode === 'volume' ? pt.inVol : pt.inCost;
                  const soldV = invViewMode === 'volume' ? pt.soldVol : pt.soldCost;
                  const wasteV = invViewMode === 'volume' ? pt.wasteVol : pt.wasteCost;
                  const expV = invViewMode === 'volume' ? pt.expVol : pt.expCost;
                  const famV = invViewMode === 'volume' ? pt.famVol : pt.famCost;
                  maxVal = Math.max(maxVal, inV, soldV, wasteV, expV, famV);
                });
                if (maxVal <= 0) maxVal = 10;
                const chartMax = maxVal * 1.15;

                const n = invTimelineData.length;
                const slotW = cW / n;
                const barGroupWidth = Math.min(slotW * 0.75, 48);
                const barWidth = Math.max(barGroupWidth / 5 - 1.5, 3);

                return (
                  <div className="relative">
                    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-64 overflow-visible select-none">
                      {/* Grid Lines */}
                      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                        const y = pTop + cH - ratio * cH;
                        const val = Math.round(ratio * chartMax);
                        return (
                          <g key={ratio}>
                            <line
                              x1={pLeft}
                              y1={y}
                              x2={svgW - pRight}
                              y2={y}
                              stroke="#27272a"
                              strokeDasharray="3 3"
                              strokeWidth={1}
                            />
                            <text
                              x={pLeft - 8}
                              y={y + 3}
                              fill="#71717a"
                              fontSize={10}
                              fontWeight="bold"
                              textAnchor="end"
                            >
                              {invViewMode === 'financial' ? `₹${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}` : val}
                            </text>
                          </g>
                        );
                      })}

                      {/* Day Bars Group */}
                      {invTimelineData.map((pt, idx) => {
                        const centerX = pLeft + (idx + 0.5) * slotW;
                        const inV = invViewMode === 'volume' ? pt.inVol : pt.inCost;
                        const soldV = invViewMode === 'volume' ? pt.soldVol : pt.soldCost;
                        const wasteV = invViewMode === 'volume' ? pt.wasteVol : pt.wasteCost;
                        const expV = invViewMode === 'volume' ? pt.expVol : pt.expCost;
                        const famV = invViewMode === 'volume' ? pt.famVol : pt.famCost;

                        const inH = Math.max((inV / chartMax) * cH, inV > 0 ? 3 : 0);
                        const soldH = Math.max((soldV / chartMax) * cH, soldV > 0 ? 3 : 0);
                        const wasteH = Math.max((wasteV / chartMax) * cH, wasteV > 0 ? 3 : 0);
                        const expH = Math.max((expV / chartMax) * cH, expV > 0 ? 3 : 0);
                        const famH = Math.max((famV / chartMax) * cH, famV > 0 ? 3 : 0);

                        const isHovered = invTimelineHoverIdx === idx;

                        return (
                          <g key={pt.date}>
                            {/* Hover background column highlight */}
                            {isHovered && (
                              <rect
                                x={centerX - slotW / 2}
                                y={pTop}
                                width={slotW}
                                height={cH}
                                fill="#ffffff"
                                fillOpacity={0.03}
                                rx={8}
                              />
                            )}

                            {/* 1. Incoming Bar (Emerald) */}
                            {inV > 0 && (
                              <rect
                                x={centerX - barGroupWidth / 2}
                                y={pTop + cH - inH}
                                width={barWidth}
                                height={inH}
                                rx={2}
                                fill="#10b981"
                                className="transition-all duration-300"
                              />
                            )}

                            {/* 2. Sold Bar (Sky) */}
                            {soldV > 0 && (
                              <rect
                                x={centerX - barGroupWidth / 2 + barWidth + 1.5}
                                y={pTop + cH - soldH}
                                width={barWidth}
                                height={soldH}
                                rx={2}
                                fill="#38bdf8"
                                className="transition-all duration-300"
                              />
                            )}

                            {/* 3. Wastage Bar (Amber) */}
                            {wasteV > 0 && (
                              <rect
                                x={centerX - barGroupWidth / 2 + (barWidth + 1.5) * 2}
                                y={pTop + cH - wasteH}
                                width={barWidth}
                                height={wasteH}
                                rx={2}
                                fill="#f59e0b"
                                className="transition-all duration-300"
                              />
                            )}

                            {/* 4. Expired Bar (Rose) */}
                            {expV > 0 && (
                              <rect
                                x={centerX - barGroupWidth / 2 + (barWidth + 1.5) * 3}
                                y={pTop + cH - expH}
                                width={barWidth}
                                height={expH}
                                rx={2}
                                fill="#f43f5e"
                                className="transition-all duration-300"
                              />
                            )}

                            {/* 5. Family Bar (Purple) */}
                            {famV > 0 && (
                              <rect
                                x={centerX - barGroupWidth / 2 + (barWidth + 1.5) * 4}
                                y={pTop + cH - famH}
                                width={barWidth}
                                height={famH}
                                rx={2}
                                fill="#a855f7"
                                className="transition-all duration-300"
                              />
                            )}

                            {/* Date X Label */}
                            <text
                              x={centerX}
                              y={pTop + cH + 20}
                              fill={isHovered ? '#facc15' : '#a1a1aa'}
                              fontSize={10}
                              fontWeight={isHovered ? 'bold' : 'normal'}
                              textAnchor="middle"
                            >
                              {pt.label}
                            </text>

                            {/* Invisible touch/mouse event detector */}
                            <rect
                              x={centerX - slotW / 2}
                              y={pTop}
                              width={slotW}
                              height={cH + 30}
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={() => setInvTimelineHoverIdx(idx)}
                              onMouseLeave={() => setInvTimelineHoverIdx(null)}
                            />
                          </g>
                        );
                      })}
                    </svg>

                    {/* Interactive Floating Tooltip */}
                    {invTimelineHoverIdx !== null && invTimelineData[invTimelineHoverIdx] && (() => {
                      const pt = invTimelineData[invTimelineHoverIdx];
                      const centerX = pLeft + (invTimelineHoverIdx + 0.5) * slotW;
                      const tooltipLeft = Math.min(Math.max(centerX, 110), svgW - 140);
                      return (
                        <div
                          className="absolute top-2 pointer-events-none -translate-x-1/2 bg-zinc-950/95 border border-zinc-700/80 p-3 rounded-2xl shadow-2xl z-30 text-xs w-48 space-y-1.5 backdrop-blur-md animate-fade-in"
                          style={{ left: `${(tooltipLeft / svgW) * 100}%` }}
                        >
                          <div className="font-extrabold text-white border-b border-zinc-800 pb-1 flex items-center justify-between">
                            <span>{pt.label}</span>
                            <span className="text-[10px] text-zinc-500">{pt.date}</span>
                          </div>
                          <div className="space-y-1 text-[11px]">
                            <div className="flex items-center justify-between text-emerald-400">
                              <span className="flex items-center gap-1.5 font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                Incoming:
                              </span>
                              <span>{invViewMode === 'volume' ? `${pt.inVol} units` : formatINR(pt.inCost)}</span>
                            </div>
                            <div className="flex items-center justify-between text-sky-400">
                              <span className="flex items-center gap-1.5 font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                                Sold:
                              </span>
                              <span>{invViewMode === 'volume' ? `${pt.soldVol} units` : formatINR(pt.soldCost)}</span>
                            </div>
                            <div className="flex items-center justify-between text-amber-400">
                              <span className="flex items-center gap-1.5 font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                Wastage:
                              </span>
                              <span>{invViewMode === 'volume' ? `${pt.wasteVol} units` : formatINR(pt.wasteCost)}</span>
                            </div>
                            <div className="flex items-center justify-between text-rose-400">
                              <span className="flex items-center gap-1.5 font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                Expired:
                              </span>
                              <span>{invViewMode === 'volume' ? `${pt.expVol} units` : formatINR(pt.expCost)}</span>
                            </div>
                            <div className="flex items-center justify-between text-purple-400">
                              <span className="flex items-center gap-1.5 font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                                Family:
                              </span>
                              <span>{invViewMode === 'volume' ? `${pt.famVol} units` : formatINR(pt.famCost)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                  </div>
                );
              })()}
            </div>

            {/* Graph 2: Outflow Distribution Donut Chart (1 Column) */}
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-3xl p-5 space-y-4 flex flex-col justify-between">
              <div>
                <h3 className="text-sm md:text-base font-bold text-white flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-yellow-400" />
                  <span>Outflow Distribution</span>
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Breakdown of outgoing inventory by transaction type
                </p>
              </div>

              {/* Donut Chart Visual */}
              <div className="relative w-48 h-48 mx-auto my-2 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-lg">
                  {invDonutData.total === 0 ? (
                    <circle cx="100" cy="100" r="72" fill="none" stroke="#27272a" strokeWidth="14" />
                  ) : (
                    invDonutData.segments.map((seg, idx) => {
                      if (seg.value <= 0) return null;
                      const circumference = 2 * Math.PI * 72; // ~452.39
                      const strokeDash = (seg.pct / 100) * circumference;
                      const strokeOffset = -(seg.startAngle / 360) * circumference;
                      const isHovered = invDonutHoverIdx === idx;
                      return (
                        <circle
                          key={seg.name}
                          cx="100"
                          cy="100"
                          r="72"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={isHovered ? 18 : 14}
                          strokeDasharray={`${strokeDash} ${circumference}`}
                          strokeDashoffset={strokeOffset}
                          strokeLinecap="butt"
                          className="transition-all duration-300 cursor-pointer origin-center -rotate-90"
                          onMouseEnter={() => setInvDonutHoverIdx(idx)}
                          onMouseLeave={() => setInvDonutHoverIdx(null)}
                        />
                      );
                    })
                  )}
                </svg>

                {/* Center stats in Donut - Perfectly Centered with generous breathing room */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-2 select-none">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide">
                    Total Outflow
                  </span>
                  <span className="text-xl md:text-2xl font-black text-white leading-tight my-0.5">
                    {invViewMode === 'volume'
                      ? `${invSummary.totalOutflowVolume}`
                      : formatINR(invSummary.totalOutflowAmount)}
                  </span>
                  <span className="text-[10px] font-semibold text-zinc-500">
                    {invViewMode === 'volume' ? 'units' : 'rupees'}
                  </span>
                </div>
              </div>

              {/* Legend List with values */}
              <div className="space-y-2 pt-2 border-t border-zinc-900">
                {invDonutData.segments.map((seg, idx) => (
                  <div
                    key={seg.name}
                    onMouseEnter={() => setInvDonutHoverIdx(idx)}
                    onMouseLeave={() => setInvDonutHoverIdx(null)}
                    className={`flex items-center justify-between text-xs p-1.5 rounded-xl transition cursor-pointer ${
                      invDonutHoverIdx === idx ? 'bg-zinc-800/80 text-white' : 'text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                      <span className="font-semibold text-zinc-300">{seg.name}</span>
                    </div>
                    <div className="flex items-center gap-2 font-bold">
                      <span className="text-white">
                        {invViewMode === 'volume' ? `${seg.vol} units` : formatINR(seg.amt)}
                      </span>
                      <span className="text-[10px] text-zinc-500">({seg.pct}%)</span>
                    </div>
                  </div>
                ))}
              </div>

            </div>

          </div>

          {/* =========================================================================
              ITEM-BY-ITEM AUDIT LEDGER TABLE
              ========================================================================= */}
          <div className="bg-zinc-900/40 border border-zinc-800 rounded-3xl p-5 space-y-4">
            
            {/* Table Header Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm md:text-base font-bold text-white flex items-center gap-2">
                  <Boxes className="w-4 h-4 text-yellow-400" />
                  <span>Inventory Items Ledger & Breakdown</span>
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Comprehensive tracking of incoming, sold, wastage, expired, and family consumed volume per item
                </p>
              </div>

              {/* Table search filter */}
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Filter table items..."
                  value={invTableSearch}
                  onChange={(e) => setInvTableSearch(e.target.value)}
                  className="w-full bg-zinc-950 text-xs font-semibold text-zinc-200 pl-8 pr-7 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400/50"
                />
                {invTableSearch && (
                  <button
                    type="button"
                    onClick={() => setInvTableSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Table Container */}
            <div className="overflow-x-auto rounded-2xl border border-zinc-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-zinc-950/80 text-zinc-400 font-bold border-b border-zinc-800 select-none">
                    <th className="py-3 px-3.5">#</th>
                    <th className="py-3 px-3.5">Item Name & Category</th>
                    <th className="py-3 px-3.5 text-center">Unit</th>
                    <th className="py-3 px-3.5 text-right text-emerald-400">Incoming Vol (₹ Cost)</th>
                    <th className="py-3 px-3.5 text-right text-sky-400">Sold Vol (₹ BOM)</th>
                    <th className="py-3 px-3.5 text-right text-amber-400">Wastage Vol (₹ Loss)</th>
                    <th className="py-3 px-3.5 text-right text-rose-400">Expired Vol (₹ Loss)</th>
                    <th className="py-3 px-3.5 text-right text-purple-400">Family Vol (₹ Cost)</th>
                    <th className="py-3 px-3.5 text-right text-cyan-400">Net Movement</th>
                    <th className="py-3 px-3.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900 font-medium">
                  {invItemBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-zinc-500">
                        No inventory records matching active criteria
                      </td>
                    </tr>
                  ) : (
                    invItemBreakdown.map((row, idx) => {
                      const totalOut = row.soldVol + row.wasteVol + row.expVol + row.famVol;
                      const hasHighWaste = row.wasteVol > 0 && (
                        (row.inVol > 0 && (row.wasteVol / row.inVol) > 0.10) ||
                        (totalOut > 0 && (row.wasteVol / totalOut) > 0.15)
                      );
                      const hasExpiry = row.expVol > 0;

                      return (
                        <tr
                          key={row.itemId}
                          className="hover:bg-zinc-900/60 transition-colors duration-150 group"
                        >
                          <td className="py-3 px-3.5 text-zinc-500 font-mono text-[11px]">{idx + 1}</td>
                          <td className="py-3 px-3.5">
                            <div className="font-bold text-white group-hover:text-yellow-400 transition-colors">
                              {row.name}
                            </div>
                            <div className="text-[10px] text-zinc-500">{row.category}</div>
                          </td>
                          <td className="py-3 px-3.5 text-center font-mono text-zinc-400">
                            {row.unit}
                          </td>
                          <td className="py-3 px-3.5 text-right text-emerald-400">
                            <div className="font-bold">{row.inVol} {row.unit}</div>
                            <div className="text-[10px] text-zinc-500">{formatINR(row.inCost)}</div>
                          </td>
                          <td className="py-3 px-3.5 text-right text-sky-400">
                            <div className="font-bold">{row.soldVol} {row.unit}</div>
                            <div className="text-[10px] text-zinc-500">{formatINR(row.soldAmt)}</div>
                          </td>
                          <td className="py-3 px-3.5 text-right text-amber-400">
                            <div className="font-bold">{row.wasteVol} {row.unit}</div>
                            <div className="text-[10px] text-zinc-500">{formatINR(row.wasteAmt)}</div>
                          </td>
                          <td className="py-3 px-3.5 text-right text-rose-400">
                            <div className="font-bold">{row.expVol} {row.unit}</div>
                            <div className="text-[10px] text-zinc-500">{formatINR(row.expAmt)}</div>
                          </td>
                          <td className="py-3 px-3.5 text-right text-purple-400">
                            <div className="font-bold">{row.famVol} {row.unit}</div>
                            <div className="text-[10px] text-zinc-500">{formatINR(row.famAmt)}</div>
                          </td>
                          <td className="py-3 px-3.5 text-right font-mono font-bold">
                            <span className={row.netVol >= 0 ? 'text-cyan-400' : 'text-amber-400'}>
                              {row.netVol > 0 ? `+${row.netVol}` : row.netVol} {row.unit}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            {hasExpiry ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                <AlertTriangle className="w-3 h-3" />
                                Expired
                              </span>
                            ) : hasHighWaste ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                <Flame className="w-3 h-3" />
                                High Waste
                              </span>
                            ) : row.netVol < 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">
                                <AlertCircle className="w-3 h-3" />
                                Low Stock
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                <Check className="w-3 h-3" />
                                Optimal
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {invItemBreakdown.length > 0 && (
                  <tfoot>
                    <tr className="bg-zinc-950 font-bold border-t border-zinc-800 text-xs">
                      <td colSpan={3} className="py-3 px-3.5 text-zinc-400 uppercase tracking-wider">
                        Aggregated Totals ({invItemBreakdown.length} items)
                      </td>
                      <td className="py-3 px-3.5 text-right text-emerald-400">
                        <div>{invSummary.incomingVolume} {invActiveUnitLabel}</div>
                        <div className="text-[10px] text-zinc-400">{formatINR(invSummary.incomingExpenses)}</div>
                      </td>
                      <td className="py-3 px-3.5 text-right text-sky-400">
                        <div>{invSummary.soldVolume} {invActiveUnitLabel}</div>
                        <div className="text-[10px] text-zinc-400">{formatINR(invSummary.soldAmount)}</div>
                      </td>
                      <td className="py-3 px-3.5 text-right text-amber-400">
                        <div>{invSummary.wastageVolume} {invActiveUnitLabel}</div>
                        <div className="text-[10px] text-zinc-400">{formatINR(invSummary.wastageAmount)}</div>
                      </td>
                      <td className="py-3 px-3.5 text-right text-rose-400">
                        <div>{invSummary.expiredVolume} {invActiveUnitLabel}</div>
                        <div className="text-[10px] text-zinc-400">{formatINR(invSummary.expiredAmount)}</div>
                      </td>
                      <td className="py-3 px-3.5 text-right text-purple-400">
                        <div>{invSummary.familyVolume} {invActiveUnitLabel}</div>
                        <div className="text-[10px] text-zinc-400">{formatINR(invSummary.familyAmount)}</div>
                      </td>
                      <td className="py-3 px-3.5 text-right text-cyan-400 font-mono">
                        {invSummary.netVolumeMovement > 0 ? `+${invSummary.netVolumeMovement}` : invSummary.netVolumeMovement} {invActiveUnitLabel}
                      </td>
                      <td className="py-3 px-3.5 text-center text-zinc-500">—</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

          </div>

        </div>
      )}

      {/* =========================================================================
          PRICE HISTORY & DEMAND ANALYSIS
          ========================================================================= */}
      {activeTab === 'price_history' && (
        <PriceHistoryTab
          orders={orders}
          foodItems={foodItems}
          availablePlatforms={availablePlatforms}
          deliveryAppsList={deliveryAppsList}
          onRefresh={loadData}
          isLoading={isLoading}
        />
      )}

      {/* =========================================================================
          FOOD PERFORMANCE (4-LINE METRICS: PROFIT, SALES, KITCHEN REVENUE, EXPENSES)
          ========================================================================= */}
      {activeTab === 'food_performance' && (
        <FoodPerformanceTab
          orders={orders}
          foodItems={foodItems}
          availablePlatforms={availablePlatforms}
          deliveryAppsList={deliveryAppsList}
          onRefresh={loadData}
          isLoading={isLoading}
        />
      )}

      {/* =========================================================================
          BEST COMBO ORDERS & BASKET INTELLIGENCE
          ========================================================================= */}
      {activeTab === 'best_combos' && (
        <BestCombosTab
          orders={orders}
          foodItems={foodItems}
          availablePlatforms={availablePlatforms}
          deliveryAppsList={deliveryAppsList}
          onRefresh={loadData}
          isLoading={isLoading}
        />
      )}

      {/* =========================================================================
          AI PREDICTIVE FORECAST & PROJECTIONS
          ========================================================================= */}
      {activeTab === 'forecast' && (
        <ForecastProjectionsTab
          orders={orders}
          availablePlatforms={availablePlatforms}
          deliveryAppsList={deliveryAppsList}
          onRefresh={loadData}
          isLoading={isLoading}
        />
      )}

    </div>
  );
};
export default Reporting;
