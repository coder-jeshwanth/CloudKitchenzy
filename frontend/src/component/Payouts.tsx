import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  Plus,
  Search,
  Trash2,
  Edit2,
  Calendar,
  TrendingUp,
  TrendingDown,
  X,
  Store,
  Bike,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
  SlidersHorizontal,
  Filter,
  History,
  Utensils,
  Receipt,
  Sparkles,
  Clock,
  AlertTriangle
} from 'lucide-react';
import {
  fetchPayoutsAll,
  createPayout,
  updatePayout,
  deletePayout,
  fetchDeliveryApps,
  fetchOrdersAll,
  fetchAllFoodItems
} from '../apiConfig';

interface ChannelPrice {
  channelName: string;
  price: number;
  commissionPercentage?: number;
  profitAmount?: number;
}

interface FoodItemVariant {
  id?: number;
  name?: string;
  variantName?: string;
  prices?: { [key: string]: number | string };
  channelPrices?: ChannelPrice[];
  packagingCost?: number;
  ingredients?: any[];
  packagings?: any[];
}

interface FoodItem {
  id: number;
  name: string;
  description?: string;
  foodType?: 'veg' | 'non-veg' | 'egg';
  imageUrl?: string;
  categoryIds?: number[];
  categories?: { id: number; name: string }[];
  isVariant?: boolean;
  price?: number | string;
  channelPrices?: ChannelPrice[];
  variants?: FoodItemVariant[];
  linkedIngredients?: any[];
  linkedPackagings?: any[];
  conditions?: { name: string; percentage: number }[];
}

interface DeliveryApp {
  id: number;
  name: string;
  commission: number;
  logoUrl?: string;
}

interface PayoutRecord {
  id: number;
  platform: string;
  amount: number;
  payoutDate: string;
  periodFrom?: string;
  periodTo?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

interface OrderItemDto {
  id?: number;
  foodItemId?: number;
  foodItemName?: string;
  variantId?: number;
  variantName?: string;
  imageUrl?: string;
  foodType?: string;
  quantity?: number;
  unitPrice?: number;
  totalPrice?: number;
  profitAmount?: number;
}

interface OrderRecord {
  id: number;
  orderNumber: string;
  orderMode: string;
  status?: string;
  subtotal?: number;
  tax?: number;
  discount?: number;
  totalAmount: number;
  totalProfit?: number;
  notes?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  deliveryCharge?: number;
  restaurantDeliveryCharge?: number;
  createdAt: string;
  updatedAt?: string;
  items?: OrderItemDto[];
}

interface MatchedSettlement {
  periodFrom: string;
  periodTo: string;
  orderCount: number;
  totalSales: number;
  netPayout: number;
  totalProfit: number;
  matchScore: number;
  orders: OrderRecord[];
}

interface PayoutsProps {
  triggerToast?: (message: string) => void;
}

// Utility for completely safe string lowercase conversion
const safeLower = (val: any): string => {
  if (typeof val === 'string') return val.trim().toLowerCase();
  if (val !== null && val !== undefined) return String(val).trim().toLowerCase();
  return '';
};

export const Payouts: React.FC<PayoutsProps> = ({ triggerToast }) => {
  // Data States
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [deliveryApps, setDeliveryApps] = useState<DeliveryApp[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Top Stats Platform Filters (Independent dropdowns for Card 1, Card 2 & Card 3)
  const [card1Platform, setCard1Platform] = useState<string>('ALL');
  const [card2Platform, setCard2Platform] = useState<string>('ALL');
  const [card3Platform, setCard3Platform] = useState<string>('ALL');

  // Search Query
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Date Range Filter States (Default: ALL-TIME — no date restriction)
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [appliedFromDate, setAppliedFromDate] = useState<string>('ALL');
  const [appliedToDate, setAppliedToDate] = useState<string>('');

  const [tablePlatformFilter, setTablePlatformFilter] = useState<string>('ALL');

  // Filter Modal States
  const [isFilterModalOpen, setIsFilterModalOpen] = useState<boolean>(false);
  const [tempPlatform, setTempPlatform] = useState<string>('ALL');
  const [tempFromDate, setTempFromDate] = useState<string>('');
  const [tempToDate, setTempToDate] = useState<string>('');

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingPayout, setEditingPayout] = useState<PayoutRecord | null>(null);
  const [formPlatform, setFormPlatform] = useState<string>('');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formPeriodFrom, setFormPeriodFrom] = useState<string>('');
  const [formPeriodTo, setFormPeriodTo] = useState<string>('');
  const [isCustomDate, setIsCustomDate] = useState<boolean>(false);
  const [formCustomDate, setFormCustomDate] = useState<string>('');
  const [formCustomTime, setFormCustomTime] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // History Breakdown Modal State
  const [viewingHistoryPayout, setViewingHistoryPayout] = useState<PayoutRecord | null>(null);

  // Delete Confirmation State
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const notify = (msg: string) => {
    if (triggerToast) {
      triggerToast(msg);
    }
  };

  // Initial Load: ALL-TIME data by default (no date filter)
  useEffect(() => {
    loadAllData('ALL', '');
  }, []);

  const loadAllData = async (fDate?: string, tDate?: string) => {
    try {
      setIsLoading(true);
      const from = fDate !== undefined ? fDate : appliedFromDate;
      const to = tDate !== undefined ? tDate : appliedToDate;

      // Always fetch all orders across all dates for intelligent settlement matching
      const [payoutsData, appsData, ordersData, foodItemsData] = await Promise.all([
        fetchPayoutsAll('ALL', from, to).catch(() => []),
        fetchDeliveryApps().catch(() => []),
        fetchOrdersAll('ALL', '').catch(() => []),
        fetchAllFoodItems().catch(() => [])
      ]);

      setPayouts(Array.isArray(payoutsData) ? payoutsData : []);
      const apps = Array.isArray(appsData) ? appsData : [];
      setDeliveryApps(apps);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setFoodItems(Array.isArray(foodItemsData) ? foodItemsData : []);

      if (apps.length > 0 && !formPlatform) {
        setFormPlatform(apps[0].name);
      }
    } catch (err: any) {
      console.error('Failed to load payouts data', err);
      notify(err.message || 'Failed to load payouts data');
    } finally {
      setIsLoading(false);
    }
  };

  // Helper: Detailed Cost, Ingredients, Packaging, Commission & Profit Breakdown (Matches Orders.tsx exactly)
  const getOrderCostBreakdown = (order: OrderRecord) => {
    let totalIngCost = 0;
    let totalPkgCost = 0;
    let totalCondCost = 0;

    const orderMode = safeLower(order?.orderMode);
    const app = deliveryApps.find(a => safeLower(a?.name) === orderMode);
    const commissionPercent = app ? Number(app.commission) || 0 : 0;

    (order?.items || []).forEach(it => {
      const itFoodName = safeLower(it?.foodItemName);
      const food = foodItems.find(f => (it?.foodItemId && f?.id === it.foodItemId) || (itFoodName && safeLower(f?.name) === itFoodName));
      const isVar = Boolean(it?.variantId || it?.variantName);
      const itVarName = safeLower(it?.variantName);

      const variant = isVar && food?.variants
        ? food.variants.find(v => {
            if (it?.variantId && v?.id && v.id === it.variantId) return true;
            const vName = safeLower(v?.name || (v as any)?.variantName);
            return Boolean(itVarName && vName && vName === itVarName);
          })
        : null;

      const qty = typeof it?.quantity === 'number' && it.quantity > 0 ? it.quantity : 1;

      // 1. Ingredients
      const rawIngs = variant?.ingredients || food?.linkedIngredients || [];
      const ingredients = rawIngs.map((ing: any) => {
        const cost = (typeof ing?.amount === 'number' ? ing.amount : (parseFloat(ing?.amount || ing?.cost) || 0)) * qty;
        return { cost: Math.round(cost * 100) / 100 };
      });

      // 2. Packagings
      const rawPkgs = (variant as any)?.packagings || food?.linkedPackagings || [];
      const packagings = rawPkgs.map((pkg: any) => {
        const cost = (typeof pkg?.cost === 'number' ? pkg.cost : (parseFloat(pkg?.cost) || 0)) * qty;
        return { cost: Math.round(cost * 100) / 100 };
      });

      const itemIngCost = ingredients.reduce((sum: number, i: any) => sum + (i?.cost || 0), 0);
      const itemPkgCost = packagings.reduce((sum: number, p: any) => sum + (p?.cost || 0), 0);

      // Markup / Condition
      const condPercent = (food?.conditions || []).reduce((sum: number, c: any) => sum + (Number(c?.percentage) || 0), 0);
      const itemCondCost = Math.round((itemIngCost + itemPkgCost) * (condPercent / 100) * 100) / 100;

      totalIngCost += itemIngCost;
      totalPkgCost += itemPkgCost;
      totalCondCost += itemCondCost;
    });

    const totalBaseCost = Math.round((totalIngCost + totalPkgCost + totalCondCost) * 100) / 100;
    const totalAmt = typeof order?.totalAmount === 'number' ? order.totalAmount : (parseFloat(order?.totalAmount as any) || 0);
    const commissionAmount = Math.round(totalAmt * (commissionPercent / 100) * 100) / 100;
    const netPayout = Math.round((totalAmt - commissionAmount) * 100) / 100;

    const calculatedProfit = Math.round((netPayout - totalBaseCost - (order?.restaurantDeliveryCharge || 0)) * 100) / 100;
    const netProfit = (typeof order?.totalProfit === 'number')
      ? order.totalProfit
      : calculatedProfit;

    return {
      totalIngCost: Math.round(totalIngCost * 100) / 100,
      totalPkgCost: Math.round(totalPkgCost * 100) / 100,
      totalCondCost: Math.round(totalCondCost * 100) / 100,
      totalBaseCost,
      commissionPercent,
      commissionAmount,
      netPayout,
      netProfit
    };
  };

  // Helper function to calculate exact order net profit
  const calculateOrderProfit = (order: OrderRecord) => {
    const breakdown = getOrderCostBreakdown(order);
    return breakdown.netProfit;
  };

  // =========================================================================
  // SMART SETTLEMENT PERIOD AUTO-MATCHING ALGORITHM
  // Analyzes past order dates to find which orders match the payout amount
  // =========================================================================
  const findMatchingSettlementPeriod = (
    platformName: string,
    targetAmount: number,
    _referenceDate?: string
  ): MatchedSettlement | null => {
    if (!platformName || !targetAmount || targetAmount <= 0) return null;
    const targetPlatform = safeLower(platformName);
    const platformOrders = orders.filter(o => safeLower(o.orderMode) === targetPlatform);
    if (platformOrders.length === 0) return null;

    // Group platform orders by date (YYYY-MM-DD)
    const ordersByDate: { [date: string]: OrderRecord[] } = {};
    platformOrders.forEach(o => {
      const d = o.createdAt ? o.createdAt.split('T')[0] : '';
      if (d) {
        if (!ordersByDate[d]) ordersByDate[d] = [];
        ordersByDate[d].push(o);
      }
    });

    const dates = Object.keys(ordersByDate).sort().reverse(); // newest first
    const candidates: MatchedSettlement[] = [];

    const evaluateCandidate = (fromD: string, toD: string, rangeOrders: OrderRecord[]) => {
      if (rangeOrders.length === 0) return;
      const totalSales = rangeOrders.reduce((sum, o) => sum + (o?.totalAmount || 0), 0);
      const totalProfit = rangeOrders.reduce((sum, o) => sum + calculateOrderProfit(o), 0);

      const app = deliveryApps.find(a => safeLower(a.name) === targetPlatform);
      const commPct = app ? Number(app.commission) || 0 : 0;
      const netPayout = Math.round(totalSales * (1 - commPct / 100) * 100) / 100;

      const diffSales = Math.abs(totalSales - targetAmount);
      const diffNet = Math.abs(netPayout - targetAmount);
      const minDiff = Math.min(diffSales, diffNet);

      let matchScore = 0;
      if (minDiff < 1.0) {
        matchScore = 100 - minDiff * 2;
      } else if (targetAmount > 0) {
        const pct = Math.max(0, 100 - (minDiff / targetAmount) * 100);
        matchScore = Math.round(pct * 10) / 10;
      }

      if (matchScore >= 85 || minDiff <= 5.0) {
        candidates.push({
          periodFrom: fromD,
          periodTo: toD,
          orderCount: rangeOrders.length,
          totalSales: Math.round(totalSales * 100) / 100,
          netPayout,
          totalProfit: Math.round(totalProfit * 100) / 100,
          matchScore,
          orders: rangeOrders
        });
      }
    };

    // 1. Evaluate single dates (e.g. yesterday, 31-08, etc.)
    dates.forEach(d => {
      evaluateCandidate(d, d, ordersByDate[d]);
    });

    // 2. Evaluate contiguous multi-day windows (up to 14 days)
    for (let i = 0; i < dates.length; i++) {
      let accumOrders: OrderRecord[] = [];
      for (let j = i; j < Math.min(i + 14, dates.length); j++) {
        accumOrders = accumOrders.concat(ordersByDate[dates[j]]);
        const fromD = dates[j]; // older
        const toD = dates[i];   // newer
        if (fromD !== toD) {
          evaluateCandidate(fromD, toD, accumOrders);
        }
      }
    }

    if (candidates.length === 0) return null;

    // Pick candidate with highest score
    candidates.sort((a, b) => b.matchScore - a.matchScore);
    return candidates[0];
  };

  // Helper: Analyze a specific Payout against its Orders with Intelligent Auto-Detection
  const analyzePayoutOrders = (payout: PayoutRecord) => {
    const platform = safeLower(payout.platform);
    let pFrom = payout.periodFrom ? payout.periodFrom.split('T')[0] : '';
    let pTo = payout.periodTo ? payout.periodTo.split('T')[0] : '';
    const payoutDay = payout.payoutDate ? payout.payoutDate.split('T')[0] : todayStr;

    // Check orders within explicit bounds
    let matchedOrders: OrderRecord[] = [];
    if (pFrom || pTo) {
      matchedOrders = orders.filter(o => {
        if (safeLower(o.orderMode) !== platform) return false;
        const orderDate = o.createdAt ? o.createdAt.split('T')[0] : '';
        if (pFrom && orderDate < pFrom) return false;
        if (pTo && orderDate > pTo) return false;
        return true;
      });
    }

    let isAutoMatched = false;

    // ONLY auto-match when NEITHER periodFrom nor periodTo was explicitly saved by the user.
    // If either date is saved, the user explicitly set them — trust those dates completely.
    const hasExplicitPeriod = Boolean(payout.periodFrom || payout.periodTo);

    if (!hasExplicitPeriod) {
      // No saved period: try smart auto-matching
      const smartMatch = findMatchingSettlementPeriod(payout.platform, payout.amount, payoutDay);
      if (smartMatch && smartMatch.orders.length > 0) {
        matchedOrders = smartMatch.orders;
        pFrom = smartMatch.periodFrom;
        pTo = smartMatch.periodTo;
        isAutoMatched = true;
      } else {
        // Fallback: show same-day orders
        pFrom = payoutDay;
        pTo = payoutDay;
        matchedOrders = orders.filter(o => {
          if (safeLower(o.orderMode) !== platform) return false;
          const orderDate = o.createdAt ? o.createdAt.split('T')[0] : '';
          return orderDate === payoutDay;
        });
      }
    }

    const totalSales = matchedOrders.reduce((sum, o) => sum + (o?.totalAmount || 0), 0);
    const totalProfit = matchedOrders.reduce((sum, o) => sum + calculateOrderProfit(o), 0);

    // Aggregate food items sold
    const itemMap: { [key: string]: { name: string; variantName?: string; foodType?: string; quantity: number; unitPrice: number; totalRevenue: number } } = {};

    matchedOrders.forEach(o => {
      (o.items || []).forEach(it => {
        const key = `${it.foodItemId || it.foodItemName}_${it.variantId || it.variantName || 'standard'}`;
        const qty = typeof it.quantity === 'number' && it.quantity > 0 ? it.quantity : 1;
        const price = typeof it.unitPrice === 'number' ? it.unitPrice : (it.totalPrice ? it.totalPrice / qty : 0);
        const rev = typeof it.totalPrice === 'number' ? it.totalPrice : price * qty;

        if (!itemMap[key]) {
          itemMap[key] = {
            name: it.foodItemName || 'Item',
            variantName: it.variantName,
            foodType: it.foodType,
            quantity: 0,
            unitPrice: Math.round(price * 100) / 100,
            totalRevenue: 0
          };
        }
        itemMap[key].quantity += qty;
        itemMap[key].totalRevenue += rev;
      });
    });

    const itemsSoldList = Object.values(itemMap).map(i => ({
      ...i,
      totalRevenue: Math.round(i.totalRevenue * 100) / 100
    }));

    return {
      matchedOrders,
      orderCount: matchedOrders.length,
      effectivePeriodFrom: pFrom || payoutDay,
      effectivePeriodTo: pTo || payoutDay,
      isAutoMatched,
      totalSales: Math.round(totalSales * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      itemsSoldList
    };
  };

  // =========================================================================
  // MODAL LIVE ORDERS & INVESTMENT ANALYSIS (WHEN USER SELECTS PLATFORM & DATE RANGE)
  // =========================================================================
  const modalOrdersAnalysis = useMemo(() => {
    if (!formPlatform || !formPeriodFrom || !formPeriodTo) return null;
    const targetPlatform = safeLower(formPlatform);

    const matchedOrders = orders.filter(o => {
      if (safeLower(o.orderMode) !== targetPlatform) return false;
      const oDate = o.createdAt ? o.createdAt.split('T')[0] : '';
      if (formPeriodFrom && oDate < formPeriodFrom) return false;
      if (formPeriodTo && oDate > formPeriodTo) return false;
      return true;
    });

    let totalGrossSales = 0;
    let totalIngCost = 0;
    let totalPkgCost = 0;
    let totalCondCost = 0;
    let totalCommission = 0;
    let totalRestaurantDelivery = 0;
    let totalExpectedProfit = 0;

    const app = deliveryApps.find(a => safeLower(a?.name) === targetPlatform);
    const commPercent = app ? Number(app.commission) || 0 : (targetPlatform.includes('offline') ? 0 : 20);

    matchedOrders.forEach(o => {
      const b = getOrderCostBreakdown(o);
      const oAmt = typeof o?.totalAmount === 'number' ? o.totalAmount : (parseFloat(o?.totalAmount as any) || 0);
      totalGrossSales += oAmt;
      totalIngCost += (b.totalIngCost || 0);
      totalPkgCost += (b.totalPkgCost || 0);
      totalCondCost += (b.totalCondCost || 0);
      totalCommission += (b.commissionAmount || 0);
      totalRestaurantDelivery += (o?.restaurantDeliveryCharge || 0);
      totalExpectedProfit += (b.netProfit || 0);
    });

    const totalBaseInvestment = Math.round((totalIngCost + totalPkgCost + totalCondCost) * 100) / 100;
    totalGrossSales = Math.round(totalGrossSales * 100) / 100;
    totalCommission = Math.round(totalCommission * 100) / 100;
    const expectedNetPayout = Math.round((totalGrossSales - totalCommission) * 100) / 100;
    totalExpectedProfit = Math.round(totalExpectedProfit * 100) / 100;

    return {
      matchedOrders,
      orderCount: matchedOrders.length,
      totalGrossSales,
      totalIngCost: Math.round(totalIngCost * 100) / 100,
      totalPkgCost: Math.round(totalPkgCost * 100) / 100,
      totalCondCost: Math.round(totalCondCost * 100) / 100,
      totalBaseInvestment,
      commPercent,
      totalCommission,
      expectedNetPayout,
      totalRestaurantDelivery: Math.round(totalRestaurantDelivery * 100) / 100,
      totalExpectedProfit
    };
  }, [formPlatform, formPeriodFrom, formPeriodTo, orders, deliveryApps, foodItems]);

  // Real-time Settlement Profit / Loss / Exact Analysis when amount is entered
  const modalProfitLossAnalysis = useMemo(() => {
    const enteredAmt = parseFloat(formAmount);
    if (isNaN(enteredAmt) || enteredAmt <= 0 || !modalOrdersAnalysis) return null;

    const { expectedNetPayout, totalBaseInvestment, totalExpectedProfit, totalRestaurantDelivery, totalGrossSales } = modalOrdersAnalysis;
    const diffFromExpected = Math.round((enteredAmt - expectedNetPayout) * 100) / 100;
    const realizedProfit = Math.round((enteredAmt - totalBaseInvestment - totalRestaurantDelivery) * 100) / 100;

    let status: 'exact' | 'profit' | 'loss' = 'exact';
    if (diffFromExpected >= 0.5) {
      status = 'profit';
    } else if (diffFromExpected <= -0.5) {
      status = 'loss';
    }

    return {
      enteredAmt,
      expectedNetPayout,
      totalBaseInvestment,
      totalExpectedProfit,
      totalGrossSales,
      diffFromExpected,
      realizedProfit,
      status,
      isCriticalLoss: realizedProfit < 0
    };
  }, [formAmount, modalOrdersAnalysis]);

  // Quick preset helper for Add/Edit Modal Settlement Period
  const handleSetModalPreset = (preset: 'today' | 'yesterday' | 'week' | 'month') => {
    const now = new Date();
    const formatD = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    if (preset === 'today') {
      setFormPeriodFrom(todayStr);
      setFormPeriodTo(todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = formatD(y);
      setFormPeriodFrom(yStr);
      setFormPeriodTo(yStr);
    } else if (preset === 'week') {
      const w = new Date();
      w.setDate(w.getDate() - 6);
      setFormPeriodFrom(formatD(w));
      setFormPeriodTo(todayStr);
    } else if (preset === 'month') {
      const m = new Date(now.getFullYear(), now.getMonth(), 1);
      setFormPeriodFrom(formatD(m));
      setFormPeriodTo(todayStr);
    }
  };

  // Detected matching settlement suggestion in Add / Edit Modal
  const modalDetectedSettlement = useMemo(() => {
    const amt = parseFloat(formAmount);
    if (!formPlatform || isNaN(amt) || amt <= 0) return null;
    return findMatchingSettlementPeriod(formPlatform, amt, formCustomDate || todayStr);
  }, [formPlatform, formAmount, formCustomDate, orders, deliveryApps]);

  // Automatically pre-fill Period From & Period To if auto-detected
  useEffect(() => {
    if (isModalOpen && modalDetectedSettlement) {
      if (!formPeriodFrom && !formPeriodTo) {
        setFormPeriodFrom(modalDetectedSettlement.periodFrom);
        setFormPeriodTo(modalDetectedSettlement.periodTo);
      }
    }
  }, [modalDetectedSettlement, isModalOpen]);

  // Open Filter Modal
  const handleOpenFilterModal = () => {
    setTempPlatform(tablePlatformFilter);
    setTempFromDate(fromDate);
    setTempToDate(toDate);
    setIsFilterModalOpen(true);
  };

  // Apply Filters from Modal
  const handleApplyFilterModal = () => {
    const f = tempFromDate.trim() ? tempFromDate.trim() : 'ALL';
    const t = tempToDate.trim() ? tempToDate.trim() : '';
    setTablePlatformFilter(tempPlatform);
    setFromDate(tempFromDate);
    setToDate(tempToDate);
    setAppliedFromDate(f);
    setAppliedToDate(t);
    loadAllData(f, t);
    setIsFilterModalOpen(false);
  };

  // Reset Filters to All-Time & All Platforms (the default)
  const handleResetFilterModal = () => {
    setTempPlatform('ALL');
    setTempFromDate('');
    setTempToDate('');
    setTablePlatformFilter('ALL');
    setFromDate('');
    setToDate('');
    setAppliedFromDate('ALL');
    setAppliedToDate('');
    loadAllData('ALL', '');
    setIsFilterModalOpen(false);
  };

  // Preset: Today
  const handleSetPresetToday = () => {
    setTempFromDate(todayStr);
    setTempToDate(todayStr);
  };

  // Preset: All Time
  const handleSetPresetAllTime = () => {
    setTempFromDate('');
    setTempToDate('');
  };

  // Check if active filters differ from default (All-Time + All Platforms)
  const hasActiveFilters = useMemo(() => {
    return (
      tablePlatformFilter !== 'ALL' ||
      (appliedFromDate !== 'ALL' && appliedFromDate !== '') ||
      appliedToDate !== ''
    );
  }, [tablePlatformFilter, appliedFromDate, appliedToDate]);

  // Platform List including Delivery Apps + Offline Store
  const availablePlatforms = useMemo(() => {
    const list = deliveryApps.map(a => a?.name || '').filter(Boolean);
    if (!list.some(name => safeLower(name) === 'offline store' || safeLower(name) === 'offline')) {
      list.push('Offline Store');
    }
    return list;
  }, [deliveryApps]);

  // Card 1: Total Amount Received Calculation (including matched profit)
  const card1Stats = useMemo(() => {
    const targetPlatform = safeLower(card1Platform);
    const filtered = targetPlatform === 'all'
      ? payouts
      : payouts.filter(p => safeLower(p?.platform) === targetPlatform);

    const total = filtered.reduce((sum, p) => sum + (p?.amount || 0), 0);

    // Sum profit from matched orders for each payout
    const totalProfit = filtered.reduce((sum, p) => {
      const analysis = analyzePayoutOrders(p);
      return sum + (analysis.totalProfit || 0);
    }, 0);

    return {
      total: Math.round(total * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      count: filtered.length
    };
  }, [payouts, card1Platform, orders, foodItems, deliveryApps]);

  // Card 2: Total Profit Calculation (From Order History for Active Period)
  const card2Stats = useMemo(() => {
    const targetPlatform = safeLower(card2Platform);
    
    // Filter orders by active date range
    const periodFilteredOrders = orders.filter(o => {
      const oDate = o.createdAt ? o.createdAt.split('T')[0] : '';
      if (appliedFromDate === 'ALL') return true;
      if (appliedFromDate && oDate < appliedFromDate) return false;
      if (appliedToDate && oDate > appliedToDate) return false;
      return true;
    });

    const filtered = targetPlatform === 'all'
      ? periodFilteredOrders
      : periodFilteredOrders.filter(o => safeLower(o?.orderMode) === targetPlatform);

    const totalProfit = filtered.reduce((sum, o) => {
      return sum + calculateOrderProfit(o);
    }, 0);

    const totalSales = filtered.reduce((sum, o) => sum + (o?.totalAmount || 0), 0);

    return {
      totalProfit: Math.round(totalProfit * 100) / 100,
      totalSales: Math.round(totalSales * 100) / 100,
      count: filtered.length
    };
  }, [orders, card2Platform, foodItems, deliveryApps, appliedFromDate, appliedToDate]);

  // Card 3: Uncleared / Pending Settlement Amount Calculation (Orders not yet cleared by a payout)
  const card3Stats = useMemo(() => {
    // 1. Identify all order IDs that have already been cleared by any recorded payout
    const clearedOrderIds = new Set<number>();
    payouts.forEach(p => {
      const analysis = analyzePayoutOrders(p);
      analysis.matchedOrders.forEach(o => clearedOrderIds.add(o.id));
    });

    // 2. Filter orders for active date range
    const periodFilteredOrders = orders.filter(o => {
      const oDate = o.createdAt ? o.createdAt.split('T')[0] : '';
      if (appliedFromDate === 'ALL') return true;
      if (appliedFromDate && oDate < appliedFromDate) return false;
      if (appliedToDate && oDate > appliedToDate) return false;
      return true;
    });

    // 3. Filter by platform
    const targetPlatform = safeLower(card3Platform);
    const platformOrders = targetPlatform === 'all'
      ? periodFilteredOrders
      : periodFilteredOrders.filter(o => safeLower(o.orderMode) === targetPlatform);

    // 4. Uncleared orders: orders that do NOT belong to clearedOrderIds
    const unclearedOrders = platformOrders.filter(o => !clearedOrderIds.has(o.id));

    const unclearedProfit = unclearedOrders.reduce((sum, o) => sum + calculateOrderProfit(o), 0);
    const unclearedSales = unclearedOrders.reduce((sum, o) => sum + (o?.totalAmount || 0), 0);

    return {
      unclearedProfit: Math.round(unclearedProfit * 100) / 100,
      unclearedSales: Math.round(unclearedSales * 100) / 100,
      count: unclearedOrders.length
    };
  }, [payouts, orders, card3Platform, foodItems, deliveryApps, appliedFromDate, appliedToDate]);

  // Filtered Payouts for Table
  const filteredPayouts = useMemo(() => {
    const targetPlatform = safeLower(tablePlatformFilter);
    const q = safeLower(searchQuery);

    return payouts.filter(p => {
      // Platform Filter
      if (targetPlatform !== 'all' && safeLower(p?.platform) !== targetPlatform) {
        return false;
      }

      // Search Query
      if (q) {
        const matchesPlatform = safeLower(p?.platform).includes(q);
        const matchesNotes = safeLower(p?.notes).includes(q);
        const matchesAmount = (p?.amount?.toString() || '').includes(q);
        return matchesPlatform || matchesNotes || matchesAmount;
      }

      return true;
    });
  }, [payouts, tablePlatformFilter, searchQuery]);

  // Handler: when user changes From Date, auto-set To Date if To is empty or before the new From
  const handleFormPeriodFromChange = (newFrom: string) => {
    setFormPeriodFrom(newFrom);
    // Auto-sync To Date: if To is empty or earlier than From, snap To = From
    if (!formPeriodTo || formPeriodTo < newFrom) {
      setFormPeriodTo(newFrom);
    }
  };

  // Open Modal for Add
  const handleOpenAddModal = () => {
    setEditingPayout(null);
    setFormPlatform(availablePlatforms[0] || 'Swiggy');
    setFormAmount('');
    setFormNotes('');
    // Don't default to todayStr — user must explicitly choose the period
    setFormPeriodFrom('');
    setFormPeriodTo('');
    setIsCustomDate(false);

    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setFormCustomDate(dateStr);
    setFormCustomTime(timeStr);

    setIsModalOpen(true);
  };

  // Open Modal for Edit
  const handleOpenEditModal = (payout: PayoutRecord) => {
    setEditingPayout(payout);
    setFormPlatform(payout?.platform || '');
    setFormAmount(payout?.amount ? payout.amount.toString() : '');
    setFormNotes(payout?.notes || '');

    // Auto-fill from saved period or auto-detected matching period
    const analysis = analyzePayoutOrders(payout);
    const initialFrom = payout?.periodFrom ? payout.periodFrom.split('T')[0] : (analysis.effectivePeriodFrom || '');
    const initialTo = payout?.periodTo ? payout.periodTo.split('T')[0] : (analysis.effectivePeriodTo || '');

    setFormPeriodFrom(initialFrom);
    setFormPeriodTo(initialTo);

    if (payout?.payoutDate) {
      setIsCustomDate(true);
      const d = new Date(payout.payoutDate);
      if (!isNaN(d.getTime())) {
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        setFormCustomDate(dateStr);
        setFormCustomTime(timeStr);
      }
    } else {
      setIsCustomDate(false);
    }

    setIsModalOpen(true);
  };

  // Submit Modal (Create or Update)
  const handleSubmitPayout = async (e: React.FormEvent) => {
    e.preventDefault();

    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) {
      notify('Please enter a valid payout amount greater than 0');
      return;
    }

    if (!formPlatform.trim()) {
      notify('Please select a platform');
      return;
    }

    let finalPayoutDate: string | undefined = undefined;
    if (isCustomDate && formCustomDate) {
      if (formCustomTime) {
        finalPayoutDate = `${formCustomDate}T${formCustomTime}:00`;
      } else {
        finalPayoutDate = `${formCustomDate}T12:00:00`;
      }
    } else if (!editingPayout) {
      finalPayoutDate = new Date().toISOString();
    }

    let finalPeriodFrom = formPeriodFrom.trim();
    let finalPeriodTo = formPeriodTo.trim();
    if (!finalPeriodFrom && modalDetectedSettlement) {
      finalPeriodFrom = modalDetectedSettlement.periodFrom;
      finalPeriodTo = modalDetectedSettlement.periodTo;
    }

    try {
      setIsSubmitting(true);
      if (editingPayout) {
        await updatePayout(editingPayout.id, {
          platform: formPlatform.trim(),
          amount: amt,
          payoutDate: finalPayoutDate,
          periodFrom: finalPeriodFrom || undefined,
          periodTo: finalPeriodTo || undefined,
          notes: formNotes.trim() || undefined
        });
        notify(`Payout record updated and orders settled!`);
      } else {
        await createPayout({
          platform: formPlatform.trim(),
          amount: amt,
          payoutDate: finalPayoutDate,
          periodFrom: finalPeriodFrom || undefined,
          periodTo: finalPeriodTo || undefined,
          notes: formNotes.trim() || undefined
        });
        notify(`Payout of ₹${amt} for ${formPlatform} recorded and orders settled!`);
      }

      setIsModalOpen(false);
      await loadAllData();
    } catch (err: any) {
      console.error('Failed to save payout', err);
      notify(err.message || 'Failed to save payout record');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Payout
  const handleDeletePayout = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this payout entry?')) {
      return;
    }
    try {
      setDeletingId(id);
      await deletePayout(id);
      notify('Payout entry deleted successfully');
      setPayouts(prev => prev.filter(p => p.id !== id));
    } catch (err: any) {
      console.error('Failed to delete payout', err);
      notify(err.message || 'Failed to delete payout');
    } finally {
      setDeletingId(null);
    }
  };

  // Platform Badge helper
  const getPlatformBadge = (platformName: string) => {
    const p = safeLower(platformName);
    if (p.includes('zomato')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 shadow-sm">
          <Bike className="w-3.5 h-3.5" />
          Zomato
        </span>
      );
    }
    if (p.includes('swiggy')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-sm">
          <Bike className="w-3.5 h-3.5" />
          Swiggy
        </span>
      );
    }
    if (p.includes('ownly')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-pink-500/15 text-pink-400 border border-pink-500/30 shadow-sm">
          <Bike className="w-3.5 h-3.5" />
          Ownly
        </span>
      );
    }
    if (p.includes('offline')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-zinc-900 text-zinc-300 border border-zinc-800 shadow-sm">
          <Store className="w-3.5 h-3.5" />
          Offline Store
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm">
        <CreditCard className="w-3.5 h-3.5" />
        {platformName || 'Other'}
      </span>
    );
  };

  // Format Date Helper
  const formatPayoutDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const formatPayoutTime = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-zinc-100">
      
      {/* ========================================================================= */}
      {/* 1. TOP STATS CARDS (CLEAN SEAMLESS DARK THEME WITHOUT WHITE OUTLINES)     */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* CARD 1: Total Amount Received + Platform Dropdown Filter */}
        <div className="bg-zinc-950/70 border border-zinc-900/60 rounded-2xl p-5 shadow-lg space-y-3.5 transition-all duration-200">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-900/60">
            <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block animate-pulse"></span>
              Total Amount Received
            </span>

            {/* Platform Selector inside Card 1 */}
            <div className="relative">
              <select
                value={card1Platform}
                onChange={(e) => setCard1Platform(e.target.value)}
                className="bg-zinc-900/80 border border-zinc-800 text-white font-bold text-xs rounded-xl pl-3 pr-7 py-1.5 focus:outline-none focus:border-yellow-400 cursor-pointer transition appearance-none"
              >
                <option value="ALL">All Platforms</option>
                {availablePlatforms.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 w-3 h-3" />
            </div>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div>
              <span className="text-3xl font-black text-yellow-400 font-mono tracking-tight block">
                ₹{card1Stats.total.toLocaleString('en-IN')}
              </span>
              <p className="text-xs text-zinc-500 mt-1 font-medium">
                {card1Platform === 'ALL' ? 'Across all platforms' : `From ${card1Platform}`}
                {appliedFromDate === todayStr && appliedToDate === todayStr ? ' (Today)' : appliedFromDate === 'ALL' ? ' (All Time)' : appliedFromDate ? ` (${appliedFromDate} to ${appliedToDate || 'now'})` : ''}
              </p>
              <p className="text-xs text-zinc-500 mt-1 font-medium flex items-center gap-1">
                Profit:
                <strong className={`font-mono font-extrabold ${card1Stats.totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  ₹{card1Stats.totalProfit.toLocaleString('en-IN')}
                </strong>
              </p>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold text-zinc-400 bg-zinc-900/60 px-3 py-1 rounded-xl border border-zinc-900">
                {card1Stats.count} {card1Stats.count === 1 ? 'Payout' : 'Payouts'}
              </span>
            </div>
          </div>
        </div>

        {/* CARD 2: Profit How Much (Order History Profit) + Platform Dropdown Filter */}
        <div className="bg-zinc-950/70 border border-zinc-900/60 rounded-2xl p-5 shadow-lg space-y-3.5 transition-all duration-200">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-900/60">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Order History Profit
            </span>

            {/* Platform Selector inside Card 2 */}
            <div className="relative">
              <select
                value={card2Platform}
                onChange={(e) => setCard2Platform(e.target.value)}
                className="bg-zinc-900/80 border border-zinc-800 text-white font-bold text-xs rounded-xl pl-3 pr-7 py-1.5 focus:outline-none focus:border-emerald-400 cursor-pointer transition appearance-none"
              >
                <option value="ALL">All Platforms</option>
                {availablePlatforms.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 w-3 h-3" />
            </div>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div>
              <span className="text-3xl font-black text-white font-mono tracking-tight block">
                ₹{card2Stats.totalProfit.toLocaleString('en-IN')}
              </span>
              <p className="text-xs text-zinc-500 mt-1 font-medium">
                Sales: <strong className="text-zinc-300 font-mono">₹{card2Stats.totalSales.toLocaleString('en-IN')}</strong>
              </p>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-xl border border-emerald-500/20">
                {card2Stats.count} {card2Stats.count === 1 ? 'Order' : 'Orders'}
              </span>
            </div>
          </div>
        </div>

        {/* CARD 3: UNCLEARED AMOUNT (PENDING SETTLEMENT) + Platform Dropdown Filter */}
        <div className="bg-zinc-950/70 border border-zinc-900/60 rounded-2xl p-5 shadow-lg space-y-3.5 transition-all duration-200">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-900/60">
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              Uncleared Amount
            </span>

            {/* Platform Selector inside Card 3 */}
            <div className="relative">
              <select
                value={card3Platform}
                onChange={(e) => setCard3Platform(e.target.value)}
                className="bg-zinc-900/80 border border-zinc-800 text-white font-bold text-xs rounded-xl pl-3 pr-7 py-1.5 focus:outline-none focus:border-amber-400 cursor-pointer transition appearance-none"
              >
                <option value="ALL">All Platforms</option>
                {availablePlatforms.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 w-3 h-3" />
            </div>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div>
              <span className="text-3xl font-black text-amber-400 font-mono tracking-tight block">
                ₹{card3Stats.unclearedProfit.toLocaleString('en-IN')}
              </span>
              <p className="text-xs text-zinc-500 mt-1 font-medium">
                Sales: <strong className="text-zinc-300 font-mono">₹{card3Stats.unclearedSales.toLocaleString('en-IN')}</strong>
              </p>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-3 py-1 rounded-xl border border-amber-500/20">
                {card3Stats.count} {card3Stats.count === 1 ? 'Uncleared Order' : 'Uncleared Orders'}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* 2. TOOLBAR: SEARCH + FILTER BUTTON + ADD PAYOUT BUTTON                    */}
      {/* ========================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-3.5 bg-zinc-950/70 p-4 rounded-2xl border border-zinc-900/60 shadow-sm">
        
        {/* Left Side: Search Input + Filter Icon Button */}
        <div className="flex items-center gap-3 flex-1 max-w-xl">
          
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search platform, notes, amount..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900/80 border border-zinc-900 text-white text-xs font-semibold rounded-xl pl-9 pr-3.5 py-2.5 focus:outline-none focus:border-yellow-400/60 transition placeholder:text-zinc-600"
            />
          </div>

          {/* Filter Modal Trigger Button */}
          <button
            type="button"
            onClick={handleOpenFilterModal}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border ${
              hasActiveFilters
                ? 'bg-yellow-400/10 border-yellow-400/50 text-yellow-400 shadow-sm'
                : 'bg-zinc-900/80 hover:bg-zinc-900 border-zinc-900 text-zinc-300 hover:text-white'
            }`}
            title="Filter Payouts & Orders"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse"></span>
            )}
          </button>

          {/* Active Filter Indicators */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilterModal}
              className="px-2.5 py-2 bg-zinc-900/80 hover:bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-900 rounded-xl text-xs font-medium transition cursor-pointer flex items-center gap-1.5"
              title="Reset to All Time"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}

        </div>

        {/* Right Side: Add Payout Button */}
        <button
          type="button"
          onClick={handleOpenAddModal}
          className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-xl text-xs transition flex items-center gap-2 shadow-md shadow-yellow-400/20 hover:scale-105 active:scale-95 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          Add Payout
        </button>

      </div>

      {/* ========================================================================= */}
      {/* 3. PAYOUTS TABLE WITH INTELLIGENT MATCHING & SETTLEMENT PERIOD            */}
      {/* ========================================================================= */}
      {isLoading ? (
        <div className="py-20 text-center text-zinc-500 text-sm">
          Loading payouts data...
        </div>
      ) : filteredPayouts.length === 0 ? (
        <div className="relative border border-dashed border-zinc-900/80 rounded-2xl p-16 flex flex-col items-center justify-center text-center bg-zinc-950/40">
          <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-850 flex items-center justify-center text-yellow-400 mb-4 shadow-xl">
            <CreditCard className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">
            No Payouts Found
          </h3>
          <p className="text-xs text-zinc-400 max-w-sm leading-relaxed mb-6">
            {payouts.length === 0
              ? "You haven't recorded any payouts for this period yet. Click the button below to add your first settlement."
              : "No payout entries match your current search or date filters."}
          </p>
          <button
            onClick={handleOpenAddModal}
            className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-xl text-xs transition flex items-center gap-1.5 shadow-md shadow-yellow-400/20 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            Record First Payout
          </button>
        </div>
      ) : (
        <div className="bg-zinc-950/70 border border-zinc-900/60 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-900/80 text-zinc-400 font-extrabold uppercase tracking-wider text-xs border-b border-zinc-900/80">
                <tr>
                  <th className="py-4 px-5">Date of Payout</th>
                  <th className="py-4 px-5">Platform</th>
                  <th className="py-4 px-5">Settlement Period</th>
                  <th className="py-4 px-5">Amount Received</th>
                  <th className="py-4 px-5">Matched Orders & Profit</th>
                  <th className="py-4 px-5">Notes / Ref</th>
                  <th className="py-4 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900/60 text-zinc-200">
                {filteredPayouts.map((payout) => {
                  const analysis = analyzePayoutOrders(payout);
                  const pFromStr = formatPayoutDate(analysis.effectivePeriodFrom);
                  const pToStr = formatPayoutDate(analysis.effectivePeriodTo);

                  return (
                    <tr
                      key={payout.id}
                      className="hover:bg-zinc-900/30 transition-colors duration-150 group"
                    >
                      {/* Date of Payout */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-zinc-500 flex-shrink-0" />
                          <div>
                            <span className="font-semibold text-white text-sm block">
                              {formatPayoutDate(payout.payoutDate)}
                            </span>
                            <span className="text-xs text-zinc-500">
                              {formatPayoutTime(payout.payoutDate)}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Platform */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        {getPlatformBadge(payout.platform)}
                      </td>

                      {/* Settlement Period */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div>
                          <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                            <span>{pFromStr}</span>
                            {pFromStr !== pToStr && (
                              <>
                                <span className="text-zinc-600">→</span>
                                <span>{pToStr}</span>
                              </>
                            )}
                          </div>
                          {analysis.isAutoMatched && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-cyan-400 font-medium mt-0.5">
                              <Sparkles className="w-3 h-3" />
                              Auto-Matched Orders
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Amount Received */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="text-base font-black text-yellow-400 font-mono">
                          ₹{payout.amount.toLocaleString('en-IN')}
                        </span>
                      </td>

                      {/* Matched Orders & Profit */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-zinc-500">Profit:</span>
                            <span className="text-sm font-extrabold text-emerald-400 font-mono">
                              ₹{analysis.totalProfit.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {analysis.orderCount} {analysis.orderCount === 1 ? 'Order' : 'Orders'} (Sales: ₹{analysis.totalSales})
                          </div>
                        </div>
                      </td>

                      {/* Notes / Reference */}
                      <td className="py-4 px-5 max-w-[200px] truncate">
                        {payout.notes ? (
                          <span className="text-xs text-zinc-300 bg-zinc-900/80 px-2.5 py-1 rounded-lg border border-zinc-900 truncate block">
                            {payout.notes}
                          </span>
                        ) : (
                          <span className="text-xs text-zinc-600 italic">No notes</span>
                        )}
                      </td>

                      {/* Actions (History, Edit, Delete) */}
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          
                          {/* History / Settlement Breakdown Icon Button */}
                          <button
                            type="button"
                            onClick={() => setViewingHistoryPayout(payout)}
                            className="p-2 bg-zinc-900/80 hover:bg-cyan-950/40 text-cyan-400 hover:text-cyan-300 border border-zinc-900 hover:border-cyan-500/40 rounded-xl transition cursor-pointer shadow-sm flex items-center gap-1"
                            title="View Finished Orders & Food Items Sold"
                          >
                            <History className="w-4 h-4" />
                          </button>

                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(payout)}
                            className="p-2 bg-zinc-900/80 hover:bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-900 hover:border-yellow-400/40 rounded-xl transition cursor-pointer shadow-sm"
                            title="Edit Payout"
                          >
                            <Edit2 className="w-4 h-4 text-yellow-400" />
                          </button>

                          {/* Delete Button */}
                          <button
                            type="button"
                            disabled={deletingId === payout.id}
                            onClick={() => handleDeletePayout(payout.id)}
                            className="p-2 bg-zinc-900/80 hover:bg-rose-950/40 text-zinc-500 hover:text-rose-400 border border-zinc-900 hover:border-rose-800/40 rounded-xl transition cursor-pointer shadow-sm"
                            title="Delete Payout"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Footer Summary */}
          <div className="p-4 bg-zinc-900/40 border-t border-zinc-900/60 flex flex-wrap items-center justify-between text-xs text-zinc-500">
            <span>
              Showing <strong>{filteredPayouts.length}</strong> of <strong>{payouts.length}</strong> payout records
            </span>
            <span>
              Filtered Total: <strong className="text-yellow-400 font-mono text-sm ml-1">
                ₹{filteredPayouts.reduce((s, p) => s + (p.amount || 0), 0).toLocaleString('en-IN')}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. SETTLEMENT HISTORY & FOOD ITEMS SOLD BREAKDOWN MODAL                   */}
      {/* ========================================================================= */}
      {viewingHistoryPayout && (() => {
        const analysis = analyzePayoutOrders(viewingHistoryPayout);
        const pFromStr = formatPayoutDate(analysis.effectivePeriodFrom);
        const pToStr = formatPayoutDate(analysis.effectivePeriodTo);
        const variance = Math.round((viewingHistoryPayout.amount - analysis.totalProfit) * 100) / 100;

        return (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
            <div className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-900 rounded-3xl p-6 md:p-7 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
              
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shadow-inner">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-extrabold text-white">
                        Payout Settlement Analysis
                      </h3>
                      {getPlatformBadge(viewingHistoryPayout.platform)}
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5">
                      Period: <strong className="text-zinc-200">{pFromStr}</strong> to <strong className="text-zinc-200">{pToStr}</strong>
                      {analysis.isAutoMatched && (
                        <span className="text-cyan-400 font-semibold">(Auto-Matched Orders)</span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setViewingHistoryPayout(null)}
                  className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition border border-zinc-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="overflow-y-auto space-y-5 flex-1 pr-1 custom-scrollbar">
                
                {/* Summary Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-zinc-900/60 p-3 rounded-2xl border border-zinc-900">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">Orders Finished</span>
                    <span className="text-xl font-black text-white font-mono">{analysis.orderCount}</span>
                  </div>
                  <div className="bg-zinc-900/60 p-3 rounded-2xl border border-zinc-900">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">Gross Sales</span>
                    <span className="text-xl font-black text-white font-mono">₹{analysis.totalSales}</span>
                  </div>
                  <div className="bg-zinc-900/60 p-3 rounded-2xl border border-zinc-900">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 block">Order Net Profit</span>
                    <span className="text-xl font-black text-emerald-400 font-mono">₹{analysis.totalProfit}</span>
                  </div>
                  <div className="bg-zinc-900/60 p-3 rounded-2xl border border-zinc-900">
                    <span className="text-[10px] uppercase font-bold text-yellow-400 block">Payout Received</span>
                    <span className="text-xl font-black text-yellow-400 font-mono">₹{viewingHistoryPayout.amount}</span>
                    <span className="text-[10px] text-zinc-500 block mt-0.5 font-mono">
                      Diff: {variance >= 0 ? `+₹${variance}` : `-₹${Math.abs(variance)}`}
                    </span>
                  </div>
                </div>

                {/* Section 1: Food Items Sold Breakdown */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-yellow-400" />
                      Food Items Sold in this Settlement
                    </h4>
                    <span className="text-xs font-bold text-zinc-400 bg-zinc-900 px-2.5 py-0.5 rounded-lg border border-zinc-850">
                      {analysis.itemsSoldList.reduce((sum, it) => sum + it.quantity, 0)} Total Units Sold
                    </span>
                  </div>

                  {analysis.itemsSoldList.length === 0 ? (
                    <div className="p-6 bg-zinc-900/30 rounded-2xl border border-zinc-900 text-center text-xs text-zinc-500">
                      No specific menu items found for this settlement period.
                    </div>
                  ) : (
                    <div className="bg-zinc-900/40 border border-zinc-900/80 rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-zinc-900/80 text-zinc-400 font-bold uppercase tracking-wider border-b border-zinc-800/80">
                          <tr>
                            <th className="py-3 px-4">Item Name</th>
                            <th className="py-3 px-4 text-center">Qty Sold</th>
                            <th className="py-3 px-4 text-right">Unit Price</th>
                            <th className="py-3 px-4 text-right">Total Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900/60 text-zinc-300">
                          {analysis.itemsSoldList.map((item, idx) => (
                            <tr key={idx} className="hover:bg-zinc-900/40 transition">
                              <td className="py-3 px-4">
                                <div className="font-bold text-white flex items-center gap-2">
                                  <span>{item.name}</span>
                                  {item.variantName && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-400 font-normal">
                                      {item.variantName}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-center font-bold text-yellow-400 font-mono">
                                {item.quantity}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-zinc-400">
                                ₹{item.unitPrice}
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-white font-mono">
                                ₹{item.totalRevenue}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Section 2: Completed Orders Breakdown */}
                <div className="space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-cyan-400" />
                    Orders Included in this Settlement ({analysis.matchedOrders.length})
                  </h4>

                  {analysis.matchedOrders.length === 0 ? (
                    <div className="p-6 bg-zinc-900/30 rounded-2xl border border-zinc-900 text-center text-xs text-zinc-500">
                      No orders found matching {viewingHistoryPayout.platform} in the period {pFromStr} to {pToStr}.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {analysis.matchedOrders.map((ord) => {
                        const b = getOrderCostBreakdown(ord);
                        const oDate = ord.createdAt ? formatPayoutDate(ord.createdAt) : '';
                        const oTime = ord.createdAt ? formatPayoutTime(ord.createdAt) : '';

                        return (
                          <div
                            key={ord.id}
                            className="bg-zinc-900/50 hover:bg-zinc-900/80 p-3.5 rounded-2xl border border-zinc-900 transition flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-white">{ord.orderNumber}</span>
                                <span className="text-[10px] text-zinc-500">{oDate} {oTime}</span>
                              </div>
                              <div className="text-[11px] text-zinc-400 mt-1">
                                {(ord.items || []).map(it => `${it.quantity || 1}x ${it.foodItemName}`).join(', ')}
                              </div>
                            </div>

                            <div className="text-right flex items-center gap-4">
                              <div>
                                <span className="text-[10px] text-zinc-500 uppercase block">Total Sales</span>
                                <span className="font-bold text-white font-mono">₹{ord.totalAmount}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-emerald-500 uppercase block font-semibold">Net Profit</span>
                                <span className="font-bold text-emerald-400 font-mono">₹{b.netProfit}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-zinc-900 flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewingHistoryPayout(null)}
                  className="px-6 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-xl text-xs transition border border-zinc-800 cursor-pointer"
                >
                  Close Breakdown
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* 5. FILTER MODAL (ALL FILTERS MOVED HERE)                                  */}
      {/* ========================================================================= */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-900 rounded-3xl p-6 md:p-7 shadow-2xl space-y-5">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-inner">
                  <Filter className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    Filter Records
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Filter payouts and order profits by channel & date
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition border border-zinc-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Controls */}
            <div className="space-y-4 text-xs">
              
              {/* 1. Platform Filter */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                  Select Channel / Platform
                </label>
                <div className="relative">
                  <select
                    value={tempPlatform}
                    onChange={(e) => setTempPlatform(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-850 hover:border-yellow-400/40 text-white font-bold text-xs rounded-2xl px-4 py-3 pr-10 focus:outline-none focus:border-yellow-400 transition cursor-pointer appearance-none"
                  >
                    <option value="ALL">All Platforms</option>
                    {availablePlatforms.map(p => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
                </div>
              </div>

              {/* 2. Date Presets */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                  Quick Date Presets
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleSetPresetToday}
                    className={`py-2.5 rounded-xl font-bold text-xs border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      tempFromDate === todayStr && tempToDate === todayStr
                        ? 'bg-yellow-400 text-black border-yellow-400 shadow-sm'
                        : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-850'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Today Only
                  </button>

                  <button
                    type="button"
                    onClick={handleSetPresetAllTime}
                    className={`py-2.5 rounded-xl font-bold text-xs border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      !tempFromDate && !tempToDate
                        ? 'bg-yellow-400 text-black border-yellow-400 shadow-sm'
                        : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-850'
                    }`}
                  >
                    All Historical
                  </button>
                </div>
              </div>

              {/* 3. Custom Date Range Pickers */}
              <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-900 space-y-3">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                  Custom Date Range
                </span>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] text-zinc-500 uppercase font-semibold block mb-1">
                      From Date
                    </span>
                    <input
                      type="date"
                      value={tempFromDate}
                      onChange={(e) => setTempFromDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-yellow-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-zinc-500 uppercase font-semibold block mb-1">
                      To Date
                    </span>
                    <input
                      type="date"
                      value={tempToDate}
                      onChange={(e) => setTempToDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-yellow-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleApplyFilterModal}
                  className="flex-1 py-3 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-2xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-yellow-400/20 active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[3]" />
                  <span>Apply Filters</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetFilterModal}
                  className="py-3 px-4 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-bold rounded-2xl text-xs border border-zinc-900 transition cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. ADD / EDIT PAYOUT MODAL (WITH INTELLIGENT AUTO-DETECTION HELPER)       */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-900 rounded-3xl p-6 md:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-inner">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    {editingPayout ? 'Edit Payout Record' : 'Record New Payout'}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Enter platform settlement details
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition border border-zinc-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitPayout} className="space-y-4 text-xs">
              
              {/* 1. Platform Dropdown */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  1. Select Platform <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <select
                    value={formPlatform}
                    onChange={(e) => setFormPlatform(e.target.value)}
                    required
                    className="w-full bg-zinc-900 border border-zinc-850 hover:border-yellow-400/40 text-white font-bold text-sm rounded-2xl px-4 py-3 pr-10 focus:outline-none focus:border-yellow-400 transition cursor-pointer appearance-none"
                  >
                    {availablePlatforms.map(platform => (
                      <option key={platform} value={platform}>
                        {platform}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
                </div>
              </div>

              {/* 2. Settlement Period (From Date & To Date) with Quick Presets */}
              <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-900 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-200 block uppercase tracking-wider">
                    2. Settlement Period (Orders Window) <span className="text-rose-400">*</span>
                  </span>
                  <span className="text-[10px] text-zinc-400 font-semibold bg-zinc-850 px-2 py-0.5 rounded-lg border border-zinc-800">
                    Auto-calculates orders & investment
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-semibold block mb-1">
                      From Date
                    </span>
                    <input
                      type="date"
                      value={formPeriodFrom}
                      onChange={(e) => handleFormPeriodFromChange(e.target.value)}
                      required
                      className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs font-semibold rounded-xl px-3 py-2.5 focus:outline-none focus:border-yellow-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-semibold block mb-1">
                      To Date
                    </span>
                    <input
                      type="date"
                      value={formPeriodTo}
                      min={formPeriodFrom || undefined}
                      onChange={(e) => setFormPeriodTo(e.target.value)}
                      required
                      className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs font-semibold rounded-xl px-3 py-2.5 focus:outline-none focus:border-yellow-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Quick Date Range Presets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase mr-1">Quick:</span>
                  <button
                    type="button"
                    onClick={() => handleSetModalPreset('today')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      formPeriodFrom === todayStr && formPeriodTo === todayStr
                        ? 'bg-yellow-400 text-black border-yellow-400'
                        : 'bg-zinc-900 text-zinc-300 hover:text-white border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetModalPreset('yesterday')}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-lg text-[11px] font-bold border border-zinc-800 transition cursor-pointer"
                  >
                    Yesterday
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetModalPreset('week')}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-lg text-[11px] font-bold border border-zinc-800 transition cursor-pointer"
                  >
                    Last 7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetModalPreset('month')}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-lg text-[11px] font-bold border border-zinc-800 transition cursor-pointer"
                  >
                    This Month
                  </button>
                </div>
              </div>

              {/* LIVE ORDERS & INVESTMENT BREAKDOWN CARD */}
              {modalOrdersAnalysis && (
                <div className="bg-zinc-900/80 border border-zinc-800 p-4 rounded-2xl space-y-3 animate-fade-in shadow-inner">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                    <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-yellow-400" />
                      Orders for {formPlatform} ({formatPayoutDate(formPeriodFrom)} - {formatPayoutDate(formPeriodTo)})
                    </span>
                    <span className="text-[11px] font-bold text-yellow-400 bg-yellow-400/10 px-2.5 py-0.5 rounded-full border border-yellow-400/30">
                      {modalOrdersAnalysis.orderCount} Order{modalOrdersAnalysis.orderCount !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {modalOrdersAnalysis.orderCount === 0 ? (
                    <div className="p-3 bg-zinc-950/60 rounded-xl text-center text-xs text-zinc-400 border border-dashed border-zinc-850">
                      No completed orders found for <strong className="text-white">{formPlatform}</strong> in this date range.
                    </div>
                  ) : (
                    <>
                      {/* 4-Stat Metric Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                        <div className="bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-850">
                          <span className="text-[10px] text-zinc-400 uppercase font-semibold block">Gross Sales</span>
                          <span className="font-extrabold text-white font-mono text-xs mt-0.5 block">
                            ₹{modalOrdersAnalysis.totalGrossSales}
                          </span>
                        </div>

                        <div className="bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-850">
                          <span className="text-[10px] text-rose-400 uppercase font-semibold block">
                            Commission ({modalOrdersAnalysis.commPercent}%)
                          </span>
                          <span className="font-extrabold text-rose-300 font-mono text-xs mt-0.5 block">
                            -₹{modalOrdersAnalysis.totalCommission}
                          </span>
                        </div>

                        <div className="bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-850">
                          <span className="text-[10px] text-amber-400 uppercase font-semibold block">Total Investment</span>
                          <span className="font-extrabold text-amber-300 font-mono text-xs mt-0.5 block">
                            ₹{modalOrdersAnalysis.totalBaseInvestment}
                          </span>
                        </div>

                        <div className="bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-850">
                          <span className="text-[10px] text-cyan-400 uppercase font-semibold block">Expected Payout</span>
                          <span className="font-extrabold text-cyan-300 font-mono text-xs mt-0.5 block">
                            ₹{modalOrdersAnalysis.expectedNetPayout}
                          </span>
                        </div>
                      </div>

                      {/* Detailed Investment Breakdown Tags */}
                      <div className="p-2.5 bg-zinc-950/40 rounded-xl border border-zinc-850/80 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between text-zinc-400">
                          <span>Investment Cost Breakdown:</span>
                          <span className="font-bold text-zinc-200">
                            ₹{modalOrdersAnalysis.totalBaseInvestment}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span className="px-2 py-0.5 bg-zinc-900 text-zinc-300 rounded border border-zinc-800 text-[10px]">
                            🥕 Ingredients: <strong className="text-white font-mono">₹{modalOrdersAnalysis.totalIngCost}</strong>
                          </span>
                          <span className="px-2 py-0.5 bg-zinc-900 text-zinc-300 rounded border border-zinc-800 text-[10px]">
                            📦 Packaging: <strong className="text-white font-mono">₹{modalOrdersAnalysis.totalPkgCost}</strong>
                          </span>
                          {modalOrdersAnalysis.totalCondCost > 0 && (
                            <span className="px-2 py-0.5 bg-zinc-900 text-zinc-300 rounded border border-zinc-800 text-[10px]">
                              ⚡ Markup: <strong className="text-white font-mono">₹{modalOrdersAnalysis.totalCondCost}</strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 px-1">
                        <span className="text-zinc-400 text-xs font-semibold">
                          Expected Profit (if fully paid):
                        </span>
                        <span className="text-sm font-extrabold text-emerald-400 font-mono">
                          ₹{modalOrdersAnalysis.totalExpectedProfit}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* 3. Amount Input (With Quick Fill Button) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    3. Enter Payout Amount Received (₹) <span className="text-rose-400">*</span>
                  </label>
                  {modalOrdersAnalysis && modalOrdersAnalysis.expectedNetPayout > 0 && (
                    <button
                      type="button"
                      onClick={() => setFormAmount(modalOrdersAnalysis.expectedNetPayout.toString())}
                      className="text-[11px] font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1 cursor-pointer transition"
                    >
                      <Sparkles className="w-3 h-3" />
                      Use Expected (₹{modalOrdersAnalysis.expectedNetPayout})
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-yellow-400 font-bold text-base">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="any"
                    placeholder={modalOrdersAnalysis && modalOrdersAnalysis.expectedNetPayout > 0 ? `e.g. ${modalOrdersAnalysis.expectedNetPayout}` : 'e.g. 177.82'}
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    required
                    min="0.01"
                    className="w-full bg-zinc-900 border border-zinc-850 hover:border-yellow-400/40 text-white font-mono font-bold text-base rounded-2xl pl-9 pr-4 py-3 focus:outline-none focus:border-yellow-400 transition"
                  />
                </div>
              </div>

              {/* DYNAMIC PROFIT / LOSS / EXACT SETTLEMENT ANALYSIS CARD */}
              {modalProfitLossAnalysis && (
                <div className={`p-4 rounded-2xl border transition-all animate-fade-in space-y-2.5 ${
                  modalProfitLossAnalysis.status === 'exact'
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                    : modalProfitLossAnalysis.status === 'profit'
                    ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-300'
                    : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold flex items-center gap-1.5 uppercase tracking-wide">
                      {modalProfitLossAnalysis.status === 'exact' ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          Exact Settlement Matched
                        </>
                      ) : modalProfitLossAnalysis.status === 'profit' ? (
                        <>
                          <TrendingUp className="w-4 h-4 text-emerald-400" />
                          You Got More Profit (+₹{modalProfitLossAnalysis.diffFromExpected.toFixed(2)})
                        </>
                      ) : (
                        <>
                          <TrendingDown className="w-4 h-4 text-rose-400" />
                          You Are in Loss / Shortfall (-₹{Math.abs(modalProfitLossAnalysis.diffFromExpected).toFixed(2)})
                        </>
                      )}
                    </span>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                      modalProfitLossAnalysis.status === 'exact'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : modalProfitLossAnalysis.status === 'profit'
                        ? 'bg-emerald-500/30 text-emerald-200'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}>
                      {modalProfitLossAnalysis.status === 'exact' ? '100% MATCH' : modalProfitLossAnalysis.status === 'profit' ? 'SURPLUS' : 'DEFICIT'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                    <div className="bg-black/30 p-2 rounded-xl border border-white/5">
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold block">Received Payout</span>
                      <span className="font-extrabold text-white font-mono text-sm">
                        ₹{modalProfitLossAnalysis.enteredAmt}
                      </span>
                    </div>

                    <div className="bg-black/30 p-2 rounded-xl border border-white/5">
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold block">Realized Net Profit</span>
                      <span className={`font-extrabold font-mono text-sm ${
                        modalProfitLossAnalysis.realizedProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        ₹{modalProfitLossAnalysis.realizedProfit}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-zinc-300">
                    {modalProfitLossAnalysis.status === 'exact' && (
                      <>Platform payout of <strong className="text-white">₹{modalProfitLossAnalysis.enteredAmt}</strong> matches the expected net payout.</>
                    )}
                    {modalProfitLossAnalysis.status === 'profit' && (
                      <>Platform paid <strong className="text-white">₹{modalProfitLossAnalysis.enteredAmt}</strong>, which is <strong className="text-emerald-400">+₹{modalProfitLossAnalysis.diffFromExpected.toFixed(2)}</strong> higher than expected net payout (₹{modalProfitLossAnalysis.expectedNetPayout}).</>
                    )}
                    {modalProfitLossAnalysis.status === 'loss' && (
                      <>Platform paid <strong className="text-white">₹{modalProfitLossAnalysis.enteredAmt}</strong>, which is <strong className="text-rose-400">₹{Math.abs(modalProfitLossAnalysis.diffFromExpected).toFixed(2)}</strong> less than expected net payout (₹{modalProfitLossAnalysis.expectedNetPayout}).</>
                    )}
                  </p>

                  {modalProfitLossAnalysis.isCriticalLoss && (
                    <div className="flex items-center gap-2 p-2 bg-rose-950/80 border border-rose-800 rounded-xl text-[11px] text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                      <span>Warning: Received payout does not cover the total investment cost (₹{modalProfitLossAnalysis.totalBaseInvestment})!</span>
                    </div>
                  )}
                </div>
              )}

              {/* 4. Custom Payout Date & Time Checkbox */}
              <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-900 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCustomDate}
                    onChange={(e) => setIsCustomDate(e.target.checked)}
                    className="w-4 h-4 rounded text-yellow-400 bg-zinc-900 border-zinc-700 focus:ring-0 cursor-pointer accent-yellow-400"
                  />
                  <span className="text-xs font-bold text-zinc-200">
                    Custom Date of Payout Received
                  </span>
                </label>

                {isCustomDate ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800 animate-fade-in">
                    <div>
                      <span className="text-[11px] font-semibold text-zinc-400 uppercase block mb-1">
                        Payout Date
                      </span>
                      <input
                        type="date"
                        value={formCustomDate}
                        onChange={(e) => setFormCustomDate(e.target.value)}
                        required={isCustomDate}
                        className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs font-semibold rounded-xl px-3 py-2.5 focus:outline-none focus:border-yellow-400 cursor-pointer"
                      />
                    </div>

                    <div>
                      <span className="text-[11px] font-semibold text-zinc-400 uppercase block mb-1">
                        Payout Time
                      </span>
                      <input
                        type="time"
                        value={formCustomTime}
                        onChange={(e) => setFormCustomTime(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 text-white text-xs font-semibold rounded-xl px-3 py-2.5 focus:outline-none focus:border-yellow-400 cursor-pointer"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500 italic">
                    Current date & time will be recorded as when the payout was received.
                  </p>
                )}
              </div>

              {/* 5. Notes / Reference (Optional) */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Notes / UTR Reference (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. UTR12345678, Weekly Settlement, etc."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-white text-xs rounded-2xl px-4 py-3 focus:outline-none focus:border-yellow-400 transition"
                />
              </div>

              {/* 6. Action Buttons (Save / Cancel) */}
              <div className="pt-3 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-2xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-yellow-400/20 active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span>Saving...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 stroke-[3]" />
                      <span>{editingPayout ? 'Update Payout Record' : 'Save Payout & Settle Orders'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-bold rounded-2xl text-xs border border-zinc-900 transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};

export default Payouts;
