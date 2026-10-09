import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  Package,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  X,
  Users
} from 'lucide-react';
import {
  fetchAllIncomingInventory,
  fetchAllPackagingPurchases,
  fetchStaffSalaryPaymentsAll
} from '../apiConfig';

interface DailyExpensesProps {
  triggerToast?: (message: string) => void;
}

export interface ExpenseRecord {
  id: string;
  sourceType: 'inventory' | 'packaging' | 'salary';
  name: string;
  quantity: string;
  rawQuantity: number;
  unit: string;
  price: number;
  timestamp: string;
  dateStr: string;
  timeStr: string;
  dateTimeStr: string;
  year: number;
  month: number; // 0-indexed (0 = January)
  category?: string;
}

export interface AggregatedExpense {
  key: string;
  sourceType: 'inventory' | 'packaging' | 'salary';
  name: string;
  category: string;
  totalQuantity: string;
  totalPrice: number;
  transactionCount: number;
  lastDateStr: string;
  lastDateTimeStr: string;
  lastTimestamp: string;
  transactions: ExpenseRecord[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

const DailyExpenses: React.FC<DailyExpensesProps> = ({ triggerToast }) => {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);

  // Filters
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'inventory' | 'packaging' | 'salary'>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 20;

  // Set of expanded item keys for viewing transaction breakdowns
  const [expandedItemKeys, setExpandedItemKeys] = useState<Set<string>>(new Set());

  const toggleExpand = (key: string) => {
    setExpandedItemKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Format currency in INR
  const formatINR = (val: number) => {
    return '₹' + val.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  // Current date markers for Today, Month, Year stats
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // Load all incoming inventory, packaging purchases, and staff salary payout records
  const loadExpenses = async () => {
    try {
      setIsLoading(true);
      const [incomingRes, packagingRes, salaryRes] = await Promise.all([
        fetchAllIncomingInventory().catch(() => []),
        fetchAllPackagingPurchases().catch(() => []),
        fetchStaffSalaryPaymentsAll().catch(() => [])
      ]);

      const normalizedList: ExpenseRecord[] = [];

      const parseDateAndTime = (rawDate: string, currentYear: number) => {
        if (!rawDate) {
          return { dateStr: '', timeStr: '', dateTimeStr: '', year: currentYear, month: 0 };
        }
        const d = new Date(rawDate);
        if (!isNaN(d.getTime())) {
          const y = d.getFullYear();
          const m = d.getMonth();
          const month = String(m + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          const dateStr = `${y}-${month}-${day}`;

          const hasTime = String(rawDate).includes('T') || String(rawDate).includes(':');
          if (hasTime) {
            const timeStr = d.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true
            });
            return {
              dateStr,
              timeStr,
              dateTimeStr: `${dateStr}, ${timeStr}`,
              year: y,
              month: m
            };
          }
          return { dateStr, timeStr: '', dateTimeStr: dateStr, year: y, month: m };
        } else {
          const dateStr = String(rawDate).split('T')[0] || '';
          const y = parseInt(dateStr.split('-')[0]) || currentYear;
          const m = (parseInt(dateStr.split('-')[1]) || 1) - 1;
          return { dateStr, timeStr: '', dateTimeStr: dateStr, year: y, month: m };
        }
      };

      // 1. Normalize Incoming Inventory
      (Array.isArray(incomingRes) ? incomingRes : []).forEach((item: any) => {
        const rawDate = item.timestamp || item.createdAt || '';
        const { dateStr, timeStr, dateTimeStr, year: y, month: m } = parseDateAndTime(rawDate, currentYear);

        const qtyVal = typeof item.unitSize === 'number' ? item.unitSize : parseFloat(item.unitSize) || 0;
        const unit = item.unitType || 'Unit';
        const price = typeof item.amount === 'number' ? item.amount : parseFloat(item.amount) || 0;

        normalizedList.push({
          id: `inv_${item.id}`,
          sourceType: 'inventory',
          name: item.itemName || 'Inventory Item',
          quantity: `${qtyVal} ${unit}`.trim(),
          rawQuantity: qtyVal,
          unit,
          price: Math.round(price * 100) / 100,
          timestamp: rawDate,
          dateStr,
          timeStr,
          dateTimeStr,
          year: y,
          month: m,
          category: item.categoryName || 'Raw Material'
        });
      });

      // 2. Normalize Packaging Purchases
      (Array.isArray(packagingRes) ? packagingRes : []).forEach((pkg: any) => {
        const rawDate = pkg.timestamp || pkg.createdAt || '';
        const { dateStr, timeStr, dateTimeStr, year: y, month: m } = parseDateAndTime(rawDate, currentYear);

        const qtyVal = typeof pkg.unitSize === 'number' ? pkg.unitSize : parseFloat(pkg.unitSize) || 0;
        const unit = pkg.unitType || 'Piece';
        const price = typeof pkg.totalPrice === 'number' ? pkg.totalPrice : parseFloat(pkg.totalPrice) || 0;

        normalizedList.push({
          id: `pkg_${pkg.id}`,
          sourceType: 'packaging',
          name: pkg.packagingItemName || 'Packaging Item',
          quantity: `${qtyVal} ${unit}`.trim(),
          rawQuantity: qtyVal,
          unit,
          price: Math.round(price * 100) / 100,
          timestamp: rawDate,
          dateStr,
          timeStr,
          dateTimeStr,
          year: y,
          month: m,
          category: 'Packaging'
        });
      });

      // 3. Normalize Staff Salary Payments
      (Array.isArray(salaryRes) ? salaryRes : []).forEach((sal: any) => {
        const rawDate = sal.paymentDate || sal.createdAt || '';
        const { dateStr, timeStr, dateTimeStr, year: y, month: m } = parseDateAndTime(rawDate, currentYear);
        const price = typeof sal.amount === 'number' ? sal.amount : parseFloat(sal.amount) || 0;

        normalizedList.push({
          id: `sal_${sal.id}`,
          sourceType: 'salary',
          name: sal.staffName ? `${sal.staffName} (Salary)` : 'Staff Salary',
          quantity: sal.paymentMonth || 'Monthly Salary',
          rawQuantity: 1,
          unit: 'Payment',
          price: Math.round(price * 100) / 100,
          timestamp: rawDate,
          dateStr,
          timeStr,
          dateTimeStr,
          year: y,
          month: m,
          category: 'Staff Salary'
        });
      });

      // Sort chronological descending (most recent first)
      normalizedList.sort((a, b) => {
        const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return timeB - timeA;
      });

      setExpenses(normalizedList);
    } catch (err) {
      console.error('Failed to fetch daily expenses:', err);
      if (triggerToast) triggerToast('Failed to load daily expenses');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, []);

  // Dynamically extract unique years present in the database records
  const availableYears = useMemo(() => {
    const ySet = new Set<number>();
    expenses.forEach((e) => {
      if (e.year && !isNaN(e.year)) {
        ySet.add(e.year);
      }
    });
    return Array.from(ySet).sort((a, b) => b - a);
  }, [expenses]);

  // Dynamically extract unique months present in the database records
  const availableMonths = useMemo(() => {
    const mSet = new Set<number>();
    expenses.forEach((e) => {
      if (selectedYear === 'ALL' || String(e.year) === selectedYear) {
        if (e.month !== undefined && !isNaN(e.month) && e.month >= 0 && e.month <= 11) {
          mSet.add(e.month);
        }
      }
    });
    return Array.from(mSet).sort((a, b) => a - b);
  }, [expenses, selectedYear]);

  // Reset selected month to ALL if it is no longer available in the newly selected year
  useEffect(() => {
    if (selectedMonth !== 'ALL') {
      const mNum = parseInt(selectedMonth);
      if (!availableMonths.includes(mNum)) {
        setSelectedMonth('ALL');
      }
    }
  }, [selectedYear, availableMonths, selectedMonth]);

  // Filtered expenses based on Year, Month, Type, From/To Date Range, and Search Query
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      // Year Filter
      if (selectedYear !== 'ALL' && String(e.year) !== selectedYear) {
        return false;
      }
      // Month Filter
      if (selectedMonth !== 'ALL' && String(e.month) !== selectedMonth) {
        return false;
      }
      // Material Type Filter
      if (typeFilter !== 'ALL' && e.sourceType !== typeFilter) {
        return false;
      }
      // From Date Filter
      if (fromDate && e.dateStr < fromDate) {
        return false;
      }
      // To Date Filter
      if (toDate && e.dateStr > toDate) {
        return false;
      }
      // Search Filter
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchesName = e.name.toLowerCase().includes(q);
        const matchesCat = (e.category || '').toLowerCase().includes(q);
        const matchesQty = e.quantity.toLowerCase().includes(q);
        if (!matchesName && !matchesCat && !matchesQty) {
          return false;
        }
      }
      return true;
    });
  }, [expenses, selectedYear, selectedMonth, typeFilter, fromDate, toDate, searchTerm]);

  // Group filtered expenses by unique item name and source type
  const groupedExpenses: AggregatedExpense[] = useMemo(() => {
    const map = new Map<string, {
      key: string;
      sourceType: 'inventory' | 'packaging' | 'salary';
      name: string;
      category: string;
      rawQuantities: { qty: number; unit: string }[];
      totalPrice: number;
      transactionCount: number;
      lastDateStr: string;
      lastDateTimeStr: string;
      lastTimestamp: string;
      transactions: ExpenseRecord[];
    }>();

    filteredExpenses.forEach((exp) => {
      const normalizedName = exp.name.trim().toLowerCase();
      const groupKey = `${exp.sourceType}_${normalizedName}`;

      const existing = map.get(groupKey);
      if (existing) {
        existing.rawQuantities.push({ qty: exp.rawQuantity, unit: exp.unit });
        existing.totalPrice += exp.price;
        existing.transactionCount += 1;
        existing.transactions.push(exp);

        const expTime = exp.timestamp ? new Date(exp.timestamp).getTime() : 0;
        const currTime = existing.lastTimestamp ? new Date(existing.lastTimestamp).getTime() : 0;
        if (expTime > currTime || !existing.lastDateStr) {
          existing.lastTimestamp = exp.timestamp;
          existing.lastDateStr = exp.dateStr;
          existing.lastDateTimeStr = exp.dateTimeStr;
        }
      } else {
        map.set(groupKey, {
          key: groupKey,
          sourceType: exp.sourceType,
          name: exp.name.trim(),
          category: exp.category || (exp.sourceType === 'salary' ? 'Staff Salary' : exp.sourceType === 'packaging' ? 'Packaging' : 'Raw Material'),
          rawQuantities: [{ qty: exp.rawQuantity, unit: exp.unit }],
          totalPrice: exp.price,
          transactionCount: 1,
          lastDateStr: exp.dateStr || '',
          lastDateTimeStr: exp.dateTimeStr || exp.dateStr || '',
          lastTimestamp: exp.timestamp || '',
          transactions: [exp]
        });
      }
    });

    const result: AggregatedExpense[] = [];
    map.forEach((item) => {
      const massList: number[] = [];
      const volumeList: number[] = [];
      const countMap = new Map<string, number>();
      const otherList: string[] = [];

      item.rawQuantities.forEach(({ qty, unit }) => {
        const u = (unit || '').toLowerCase().trim();
        if (u === 'kg' || u === 'kilogram' || u === 'kgs') {
          massList.push(qty * 1000);
        } else if (u === 'gm' || u === 'gram' || u === 'grams' || u === 'g') {
          massList.push(qty);
        } else if (u === 'litre' || u === 'liter' || u === 'l' || u === 'litres' || u === 'liters') {
          volumeList.push(qty * 1000);
        } else if (u === 'ml' || u === 'millilitre' || u === 'milliliter') {
          volumeList.push(qty);
        } else if (u === 'piece' || u === 'peice' || u === 'pc' || u === 'pcs' || u === 'packet' || u === 'pkt' || u === 'box' || u === 'count') {
          const normUnit = (u === 'peice' || u === 'pc' || u === 'pcs') ? 'Piece' : unit;
          countMap.set(normUnit, (countMap.get(normUnit) || 0) + qty);
        } else {
          otherList.push(`${qty} ${unit}`.trim());
        }
      });

      const qtyParts: string[] = [];

      if (massList.length > 0) {
        const totalGrams = massList.reduce((a, b) => a + b, 0);
        if (totalGrams >= 1000) {
          const kg = Math.round((totalGrams / 1000) * 1000) / 1000;
          qtyParts.push(`${kg} Kg`);
        } else {
          const gm = Math.round(totalGrams * 10) / 10;
          qtyParts.push(`${gm} Gm`);
        }
      }

      if (volumeList.length > 0) {
        const totalMl = volumeList.reduce((a, b) => a + b, 0);
        if (totalMl >= 1000) {
          const l = Math.round((totalMl / 1000) * 1000) / 1000;
          qtyParts.push(`${l} Litre`);
        } else {
          const ml = Math.round(totalMl * 10) / 10;
          qtyParts.push(`${ml} ml`);
        }
      }

      countMap.forEach((qty, cUnit) => {
        qtyParts.push(`${Math.round(qty * 100) / 100} ${cUnit}`);
      });

      if (otherList.length > 0) {
        qtyParts.push(...otherList);
      }

      const totalQuantity = qtyParts.join(', ') || '0';

      // Sort transactions inside each item by date descending
      item.transactions.sort((a, b) => {
        const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return timeB - timeA;
      });

      result.push({
        key: item.key,
        sourceType: item.sourceType,
        name: item.name,
        category: item.category,
        totalQuantity,
        totalPrice: Math.round(item.totalPrice * 100) / 100,
        transactionCount: item.transactionCount,
        lastDateStr: item.lastDateStr,
        lastDateTimeStr: item.lastDateTimeStr,
        lastTimestamp: item.lastTimestamp,
        transactions: item.transactions
      });
    });

    // Sort aggregated items by most recent purchase date descending, then total price descending
    result.sort((a, b) => {
      const timeA = a.lastTimestamp ? new Date(a.lastTimestamp).getTime() : 0;
      const timeB = b.lastTimestamp ? new Date(b.lastTimestamp).getTime() : 0;
      if (timeB !== timeA) {
        return timeB - timeA;
      }
      return b.totalPrice - a.totalPrice;
    });

    return result;
  }, [filteredExpenses]);

  // Reset pagination to page 1 on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedYear, selectedMonth, typeFilter, fromDate, toDate, searchTerm]);

  // Check if any filter or date range is active
  const isFilterApplied = useMemo(() => {
    return (
      selectedYear !== 'ALL' ||
      selectedMonth !== 'ALL' ||
      typeFilter !== 'ALL' ||
      Boolean(fromDate) ||
      Boolean(toDate) ||
      Boolean(searchTerm.trim())
    );
  }, [selectedYear, selectedMonth, typeFilter, fromDate, toDate, searchTerm]);

  // Summary label describing active filter for selected period
  const filterSummaryText = useMemo(() => {
    const parts: string[] = [];
    if (fromDate && toDate) {
      parts.push(`${fromDate} to ${toDate}`);
    } else if (fromDate) {
      parts.push(`From ${fromDate}`);
    } else if (toDate) {
      parts.push(`Until ${toDate}`);
    }

    if (selectedYear !== 'ALL') {
      parts.push(`Year ${selectedYear}`);
    }
    if (selectedMonth !== 'ALL') {
      parts.push(MONTH_NAMES[parseInt(selectedMonth)] || '');
    }
    if (typeFilter !== 'ALL') {
      parts.push(typeFilter === 'inventory' ? 'Inventory only' : typeFilter === 'packaging' ? 'Packaging only' : 'Staff Salary only');
    }
    if (searchTerm.trim()) {
      parts.push(`"${searchTerm.trim()}"`);
    }

    if (parts.length === 0) {
      return `All items (${groupedExpenses.length} items • ${expenses.length} records)`;
    }
    return `${parts.join(' • ')} (${groupedExpenses.length} items • ${filteredExpenses.length} records)`;
  }, [fromDate, toDate, selectedYear, selectedMonth, typeFilter, searchTerm, expenses.length, filteredExpenses.length, groupedExpenses.length]);

  // Unified Top Stats Calculations
  const stats = useMemo(() => {
    let total = 0;
    let today = 0;
    let thisMonth = 0;
    let thisYear = 0;
    let periodTotal = 0;

    // Fixed contextual metrics across all expenses
    expenses.forEach((e) => {
      total += e.price;
      if (e.dateStr === todayStr) {
        today += e.price;
      }
      if (e.year === currentYear && e.month === currentMonth) {
        thisMonth += e.price;
      }
      if (e.year === currentYear) {
        thisYear += e.price;
      }
    });

    // Filtered Period dynamic total
    filteredExpenses.forEach((e) => {
      periodTotal += e.price;
    });

    return {
      total: Math.round(total * 100) / 100,
      today: Math.round(today * 100) / 100,
      thisMonth: Math.round(thisMonth * 100) / 100,
      thisYear: Math.round(thisYear * 100) / 100,
      periodTotal: Math.round(periodTotal * 100) / 100,
      filteredCount: groupedExpenses.length,
      rawCount: filteredExpenses.length
    };
  }, [expenses, filteredExpenses, groupedExpenses.length, todayStr, currentYear, currentMonth]);

  // Paginated Expenses
  const totalPages = Math.max(1, Math.ceil(groupedExpenses.length / pageSize));
  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return groupedExpenses.slice(start, start + pageSize);
  }, [groupedExpenses, currentPage, pageSize]);

  return (
    <div className="space-y-6 pb-16 animate-fade-in select-none font-['Poppins',sans-serif]">
      
      {/* =========================================================================
          SINGLE CONSOLIDATED STATS CARD (TOP)
          Contains: Total Expenses, Today's Expenses, This Month, This Year, Selected Period
          ========================================================================= */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          
          {/* 1. Total Expenses */}
          <div className="p-4 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-semibold tracking-wider block">
              Total Expenses
            </span>
            <span className="text-xl md:text-2xl font-black text-white tracking-tight block">
              {formatINR(stats.total)}
            </span>
            <span className="text-[11px] text-zinc-500 block">
              All-time ({expenses.length} records)
            </span>
          </div>

          {/* 2. Today's Expenses */}
          <div className="p-4 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-semibold tracking-wider block">
              Today's Expenses
            </span>
            <span className="text-xl md:text-2xl font-black text-white tracking-tight block">
              {formatINR(stats.today)}
            </span>
            <span className="text-[11px] text-zinc-500 block">
              Today ({todayStr})
            </span>
          </div>

          {/* 3. This Month Expenses */}
          <div className="p-4 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-semibold tracking-wider block">
              This Month
            </span>
            <span className="text-xl md:text-2xl font-black text-yellow-400 tracking-tight block">
              {formatINR(stats.thisMonth)}
            </span>
            <span className="text-[11px] text-zinc-500 block">
              {MONTH_NAMES[currentMonth]} {currentYear}
            </span>
          </div>

          {/* 4. This Year Expenses */}
          <div className="p-4 bg-zinc-900/60 border border-zinc-800/80 rounded-2xl space-y-1">
            <span className="text-xs text-zinc-400 uppercase font-semibold tracking-wider block">
              This Year
            </span>
            <span className="text-xl md:text-2xl font-black text-white tracking-tight block">
              {formatINR(stats.thisYear)}
            </span>
            <span className="text-[11px] text-zinc-500 block">
              Calendar Year {currentYear}
            </span>
          </div>

          {/* 5. Selected Period Expenses (Dynamically highlighted when filters/date range are applied) */}
          <div className={`p-4 rounded-2xl space-y-1 border transition-all col-span-2 md:col-span-3 lg:col-span-1 ${
            isFilterApplied
              ? 'bg-yellow-400/10 border-yellow-400/40 shadow-lg shadow-yellow-400/5'
              : 'bg-zinc-900/60 border-zinc-800/80'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs uppercase font-bold tracking-wider block ${
                isFilterApplied ? 'text-yellow-400' : 'text-zinc-400'
              }`}>
                Selected Period
              </span>
              {isFilterApplied && (
                <span className="px-2 py-0.5 rounded-md bg-yellow-400 text-black text-[10px] font-black uppercase">
                  Filtered
                </span>
              )}
            </div>
            <span className={`text-xl md:text-2xl font-black tracking-tight block ${
              isFilterApplied ? 'text-yellow-400' : 'text-zinc-200'
            }`}>
              {formatINR(stats.periodTotal)}
            </span>
            <span className="text-[11px] text-zinc-400 block truncate">
              {filterSummaryText}
            </span>
          </div>

        </div>
      </div>

      {/* =========================================================================
          CONTROLS BAR: DYNAMIC YEAR & MONTH + INVENTORIES/PACKAGING + FROM & TO DATE PICKER + SEARCH
          ========================================================================= */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-4">
        
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          
          {/* Left: Dynamic DB Dropdowns + Filters + From & To Date Picker */}
          <div className="flex flex-wrap items-center gap-3">
            
            {/* 1. Dynamic Year Dropdown */}
            <div className="flex items-center gap-2 bg-zinc-900/90 px-3 py-2 rounded-2xl border border-zinc-800">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wide">Year:</span>
              <div className="relative">
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="bg-transparent text-white text-xs md:text-sm font-bold pr-6 focus:outline-none cursor-pointer appearance-none"
                >
                  <option value="ALL" className="bg-zinc-950 text-white">All Years</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={String(yr)} className="bg-zinc-950 text-white">
                      {yr}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" />
              </div>
            </div>

            {/* 2. Dynamic Month Dropdown */}
            <div className="flex items-center gap-2 bg-zinc-900/90 px-3 py-2 rounded-2xl border border-zinc-800">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wide">Month:</span>
              <div className="relative">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="bg-transparent text-white text-xs md:text-sm font-bold pr-6 focus:outline-none cursor-pointer appearance-none"
                >
                  <option value="ALL" className="bg-zinc-950 text-white">All Months</option>
                  {availableMonths.map((mIdx) => (
                    <option key={mIdx} value={String(mIdx)} className="bg-zinc-950 text-white">
                      {MONTH_NAMES[mIdx]}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" />
              </div>
            </div>

            {/* 3. Material / Source Type Filter */}
            <div className="flex items-center bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setTypeFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  typeFilter === 'ALL' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                All Sources
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('inventory')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  typeFilter === 'inventory' ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-yellow-400'
                }`}
              >
                <Package className="w-3 h-3" />
                <span>Inventory</span>
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('packaging')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  typeFilter === 'packaging' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Boxes className="w-3 h-3" />
                <span>Packaging</span>
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('salary')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  typeFilter === 'salary' ? 'bg-emerald-400 text-black' : 'text-zinc-400 hover:text-emerald-400'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>Staff Salary</span>
              </button>
            </div>

            {/* 4. FROM AND TO DATE PICKER (Right after inventories and packaging filters) */}
            <div className="flex items-center gap-2 bg-zinc-900/90 px-3 py-1.5 rounded-2xl border border-zinc-800">
              <Calendar className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">From:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer"
                />
              </div>

              <span className="text-zinc-600 font-bold">•</span>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">To:</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer"
                />
              </div>

              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition cursor-pointer ml-1"
                  title="Clear date range"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

          </div>

          {/* Right: Search Box */}
          <div className="relative w-full xl:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search item, packaging or category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl pl-10 pr-4 py-2 text-xs md:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-400 transition"
            />
          </div>

        </div>

        {/* =========================================================================
            ACTIONLESS DAILY EXPENSES TABLE
            Columns: SL NO | NAME OF THE ITEM OR PACKAGING | QUANTITY | PRICE
            (Strictly NO actions column)
            ========================================================================= */}
        <div className="overflow-hidden rounded-2xl border border-zinc-900 bg-zinc-950/60 shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-900 bg-zinc-900/60 text-zinc-400 text-xs uppercase tracking-wider font-extrabold">
                  <th className="py-4 px-5 w-20 text-center">SL NO</th>
                  <th className="py-4 px-5">NAME OF THE ITEM OR PACKAGING</th>
                  <th className="py-4 px-5 w-48">QUANTITY</th>
                  <th className="py-4 px-5 w-48 text-right">PRICE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900/80 text-xs md:text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="py-20 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <RefreshCw className="w-6 h-6 text-yellow-400 animate-spin" />
                        <span className="font-semibold text-zinc-300">Loading daily expenses records...</span>
                      </div>
                    </td>
                  </tr>
                ) : paginatedExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-20 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span className="font-bold text-white text-base">No expenses recorded for this period</span>
                        <span className="text-xs text-zinc-500">Try changing your date range or filters</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedExpenses.map((expense, index) => {
                    const slNo = (currentPage - 1) * pageSize + index + 1;
                    const isPkg = expense.sourceType === 'packaging';
                    const isSal = expense.sourceType === 'salary';
                    const isExpanded = expandedItemKeys.has(expense.key);

                    return (
                      <React.Fragment key={expense.key}>
                        <tr
                          onClick={() => expense.transactionCount > 1 && toggleExpand(expense.key)}
                          className={`hover:bg-zinc-900/40 transition-colors group ${
                            expense.transactionCount > 1 ? 'cursor-pointer' : ''
                          }`}
                        >
                          {/* 1. SL NO */}
                          <td className="py-3.5 px-5 text-center text-zinc-400 font-bold">
                            {slNo}
                          </td>

                          {/* 2. NAME OF THE ITEM OR PACKAGING */}
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                                  isSal
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : isPkg
                                    ? 'bg-zinc-900 text-zinc-300 border-zinc-800'
                                    : 'bg-yellow-400/10 text-yellow-400 border-yellow-400/20'
                                }`}
                              >
                                {isSal ? (
                                  <Users className="w-4 h-4" />
                                ) : isPkg ? (
                                  <Boxes className="w-4 h-4" />
                                ) : (
                                  <Package className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white group-hover:text-yellow-400 transition-colors block truncate">
                                    {expense.name}
                                  </span>
                                  {expense.transactionCount > 1 && (
                                    <span
                                      className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 font-mono font-medium shrink-0 flex items-center gap-1 hover:border-yellow-400/40 transition"
                                      title="Click to view all transactions"
                                    >
                                      <span>{expense.transactionCount} purchases</span>
                                      <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180 text-yellow-400' : ''}`} />
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5">
                                  <span>{expense.category}</span>
                                  {(expense.lastDateTimeStr || expense.lastDateStr) && (
                                    <>
                                      <span>•</span>
                                      <span>
                                        {expense.transactionCount > 1
                                          ? `Last: ${expense.lastDateTimeStr || expense.lastDateStr}`
                                          : (expense.lastDateTimeStr || expense.lastDateStr)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 3. QUANTITY */}
                          <td className="py-3.5 px-5 text-zinc-300 font-semibold">
                            <span className="px-2.5 py-1 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs font-bold inline-block">
                              {expense.totalQuantity}
                            </span>
                          </td>

                          {/* 4. PRICE */}
                          <td className="py-3.5 px-5 text-right font-black text-yellow-400 text-sm md:text-base">
                            {formatINR(expense.totalPrice)}
                          </td>
                        </tr>

                        {/* Optional Expandable Breakdown for multi-transaction items */}
                        {isExpanded && (
                          <tr className="bg-zinc-950/90 border-b border-zinc-900/90">
                            <td colSpan={4} className="p-0">
                              <div className="py-3 px-6 md:px-12 bg-zinc-900/30 border-y border-zinc-900 space-y-2 animate-fade-in">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                                  <span className="text-yellow-400">
                                    {expense.name} Purchases ({expense.transactionCount} transactions):
                                  </span>
                                  <span className="text-zinc-500 font-normal">Click row to collapse</span>
                                </div>
                                <div className="grid grid-cols-1 divide-y divide-zinc-900/60 max-h-56 overflow-y-auto">
                                  {expense.transactions.map((tx, txIdx) => (
                                    <div key={tx.id || txIdx} className="py-2 flex items-center justify-between text-xs hover:bg-zinc-900/30 px-2 rounded transition">
                                      <div className="flex items-center gap-3 text-zinc-400">
                                        <span className="font-mono text-zinc-500 text-[11px] w-6">#{txIdx + 1}</span>
                                        <span className="font-semibold text-zinc-200 font-mono text-[11px]">
                                          {tx.dateTimeStr || tx.dateStr}
                                        </span>
                                        <span className="text-zinc-500 text-[11px]">{tx.category}</span>
                                      </div>
                                      <div className="flex items-center gap-6">
                                        <span className="font-mono text-zinc-300 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800/80 text-[11px]">
                                          {tx.quantity}
                                        </span>
                                        <span className="font-bold text-yellow-400 font-mono w-24 text-right">
                                          {formatINR(tx.price)}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer with Pagination Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-4 border-t border-zinc-900 bg-zinc-900/40 text-xs text-zinc-400">
            <div>
              <span>Showing </span>
              <span className="font-bold text-white">
                {groupedExpenses.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}
              </span>
              <span> to </span>
              <span className="font-bold text-white">
                {Math.min(currentPage * pageSize, groupedExpenses.length)}
              </span>
              <span> of </span>
              <span className="font-bold text-white">{groupedExpenses.length}</span>
              <span> unique items</span>
              {filteredExpenses.length !== groupedExpenses.length && (
                <span className="text-zinc-500 ml-1">
                  ({filteredExpenses.length} records consolidated)
                </span>
              )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <span className="px-3 py-1 font-bold text-white bg-zinc-900 rounded-lg border border-zinc-800">
                  {currentPage} / {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
};

export default DailyExpenses;
