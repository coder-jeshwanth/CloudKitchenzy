import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShoppingBag,
  Plus,
  Search,
  Trash2,
  Minus,
  ArrowLeft,
  Store,
  Bike,
  Clock,
  MoreHorizontal,
  X,
  Eye,
  Utensils,
  TrendingUp,
  ChevronDown,
  Printer,
  Calendar,
  Loader2,
  Pencil,
  ChevronRight,
  SlidersHorizontal,
  Package
} from 'lucide-react';
import {
  fetchOrdersAll,
  createOrder,
  deleteOrder,
  fetchMenuCategories,
  fetchAllFoodItems,
  fetchDeliveryApps,
  fetchPackagingAll,
  fetchCategoriesAndItems,
  fetchAllIncomingInventory,
  fetchRecipes
} from '../apiConfig';
import {
  calculatePlatformProfit,
  calculateVolumeCost,
  calculateStandardUnitRate
} from './Menu';
import { EditOrderDateTimeModal } from './EditOrderDateTimeModal';

export interface PackagingCoverItem {
  id: number;
  name: string;
  unitSize: number;
  unitType: string;
  pricePerPiece: number;
  totalPrice: number;
  currentStock: number;
  imageUrl?: string;
  isActive: boolean;
  isCover?: boolean;
}

export interface SelectedCoverCartItem {
  id: number;
  name: string;
  pricePerPiece: number;
  quantity: number;
  imageUrl?: string;
  unitType?: string;
  currentStock?: number;
}

interface ChannelPrice {
  channelName: string;
  price: number;
  commissionPercentage?: number;
  profitAmount?: number;
}

interface InventoryOption {
  id: number;
  name: string;
  category?: string;
  unit: string;
  costPerUnit: number;
}

interface PackagingOption {
  id: number;
  name: string;
  unitType?: string;
  pricePerPiece: number;
}

interface RecipeOption {
  id: number;
  name: string;
  unit?: string;
  cost: number;
}

interface FoodItemVariant {
  id?: number;
  name: string;
  variantName?: string;
  prices?: { [key: string]: number | string };
  channelPrices?: ChannelPrice[];
  packagingCost?: number;
  packagingItemId?: number;
  ingredients?: any[];
  packagings?: any[];
  linkedRecipes?: any[];
}

interface FoodItem {
  id: number;
  name: string;
  description?: string;
  foodType: 'veg' | 'non-veg' | 'egg';
  imageUrl?: string;
  categoryIds?: number[];
  categories?: { id: number; name: string }[];
  isVariant?: boolean;
  price?: number | string;
  channelPrices?: ChannelPrice[];
  variants?: FoodItemVariant[];
  linkedIngredients?: any[];
  linkedPackagings?: any[];
  linkedRecipes?: any[];
  conditions?: { name: string; percentage: number }[];
}

interface MenuCategory {
  id: number;
  name: string;
}

interface DeliveryApp {
  id: number;
  name: string;
  commission: number;
  logoUrl?: string;
  imageUrl?: string;
}

interface CartItem {
  cartId: string;
  foodItemId: number;
  foodItemName: string;
  variantId?: number;
  variantName?: string;
  imageUrl?: string;
  foodType: 'veg' | 'non-veg' | 'egg';
  unitPrice: number;
  unitProfit: number;
  quantity: number;
  totalPrice: number;
  totalProfit: number;
}

interface OrderItemDto {
  id?: number;
  foodItemId: number;
  foodItemName: string;
  variantId?: number;
  variantName?: string;
  imageUrl?: string;
  foodType?: string;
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
  notes?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  deliveryCharge?: number;
  restaurantDeliveryCharge?: number;
  createdAt: string;
  updatedAt?: string;
  coverPackagingId?: number;
  coverPackagingName?: string;
  coverPackagingPrice?: number;
  coverItems?: {
    packagingId: number;
    packagingName: string;
    price: number;
    quantity: number;
  }[];
  items: OrderItemDto[];
}

interface OrdersProps {
  triggerToast?: (message: string) => void;
  theme?: 'dark' | 'light';
  animKey?: number;
}

export const Orders: React.FC<OrdersProps> = ({ triggerToast, theme = 'dark', animKey = 0 }) => {
  const isLight = theme === 'light';
  // State: Orders List & Views
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(true);
  const [isCreatingOrder, setIsCreatingOrder] = useState<boolean>(false);
  
  // Filters: Channel Dropdown Filter
  const [selectedChannelFilter, setSelectedChannelFilter] = useState<string>('ALL');

  // Date Range Filter States
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [fromDate, setFromDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [toDate, setToDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  const [appliedFromDate, setAppliedFromDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [appliedToDate, setAppliedToDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  // State: POS / Order Creation Menu Data
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [deliveryApps, setDeliveryApps] = useState<DeliveryApp[]>([]);
  const [isLoadingMenu, setIsLoadingMenu] = useState<boolean>(false);
  const [inventoryOptions, setInventoryOptions] = useState<InventoryOption[]>([]);
  const [packagingOptions, setPackagingOptions] = useState<PackagingOption[]>([]);
  const [recipeOptions, setRecipeOptions] = useState<RecipeOption[]>([]);

  // State: POS Selection & Filters
  const [selectedCategory, setSelectedCategory] = useState<number | 'ALL'>('ALL');
  const [menuSearchQuery, setMenuSearchQuery] = useState<string>('');
  const [isMobileSearchFocused, setIsMobileSearchFocused] = useState<boolean>(false);
  const isInteractingWithSuggestions = useRef<boolean>(false);
  const [selectedOrderMode, setSelectedOrderMode] = useState<string>('Offline');

  // State: Cart / Bill Overview
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [deliveryCharge, setDeliveryCharge] = useState<string>('');
  const [restaurantDeliveryCharge, setRestaurantDeliveryCharge] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState<boolean>(false);
  const [mobileCardMetric, setMobileCardMetric] = useState<Record<string, 'profit' | 'revenue' | 'payout'>>({});
  const [isMobileCartOpen, setIsMobileCartOpen] = useState<boolean>(false);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState<boolean>(false);
  const [mobileOrderView, setMobileOrderView] = useState<'create' | 'history'>('history');
  const [foodTypeFilter, setFoodTypeFilter] = useState<'ALL' | 'veg' | 'non-veg' | 'egg'>('ALL');
  const [priceSortOrder, setPriceSortOrder] = useState<'none' | 'low-high' | 'high-low'>('none');

  // State: Packaging Covers for Order
  const [packagingCovers, setPackagingCovers] = useState<PackagingCoverItem[]>([]);
  const [isLoadingCovers, setIsLoadingCovers] = useState<boolean>(false);
  const [isCoverChecked, setIsCoverChecked] = useState<boolean>(false);
  const [selectedCovers, setSelectedCovers] = useState<SelectedCoverCartItem[]>([]);
  const [isCoverModalOpen, setIsCoverModalOpen] = useState<boolean>(false);
  const [coverSearchTerm, setCoverSearchTerm] = useState<string>('');

  // State: Modals & Collapsible Sections
  const [detailModalItem, setDetailModalItem] = useState<FoodItem | null>(null);
  const [variantModalItem, setVariantModalItem] = useState<FoodItem | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<FoodItemVariant | null>(null);
  const [variantQuantity, setVariantQuantity] = useState<number>(1);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [orderToEditDateTime, setOrderToEditDateTime] = useState<Order | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState<boolean>(false);
  const [expandedOrderItems, setExpandedOrderItems] = useState<Set<number>>(new Set());

  const toggleExpandOrderItem = (idx: number) => {
    setExpandedOrderItems((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const notify = (msg: string) => {
    if (triggerToast) {
      triggerToast(msg);
    }
  };

  // Mobile History Navigation & Modal Stack Helpers (prevents Android back gesture / button from closing the application)
  const openMobileCreateOrder = () => {
    window.history.pushState({ hungryYardView: 'mobile-create' }, '');
    setMobileOrderView('create');
  };

  const closeMobileCreateOrder = () => {
    if (window.history.state?.hungryYardView === 'mobile-create') {
      window.history.back();
    } else {
      setMobileOrderView('history');
    }
  };

  const openReceiptOrder = (order: Order) => {
    window.history.pushState({ hungryYardModal: 'receipt' }, '');
    setExpandedOrderItems(new Set());
    setReceiptOrder(order);
  };

  const closeReceiptOrder = () => {
    if (window.history.state?.hungryYardModal === 'receipt') {
      window.history.back();
    } else {
      setReceiptOrder(null);
    }
  };

  const openMobileCart = () => {
    window.history.pushState({ hungryYardModal: 'cart' }, '');
    setIsMobileCartOpen(true);
  };

  const closeMobileCart = () => {
    if (window.history.state?.hungryYardModal === 'cart') {
      window.history.back();
    } else {
      setIsMobileCartOpen(false);
    }
  };

  const openMobileFilter = () => {
    window.history.pushState({ hungryYardModal: 'filter' }, '');
    setIsMobileFilterOpen(true);
  };

  const closeMobileFilter = () => {
    if (window.history.state?.hungryYardModal === 'filter') {
      window.history.back();
    } else {
      setIsMobileFilterOpen(false);
    }
  };

  const openEditDateTime = (order: Order) => {
    window.history.pushState({ hungryYardModal: 'edit-datetime' }, '');
    setOrderToEditDateTime(order);
  };

  const closeEditDateTime = () => {
    if (window.history.state?.hungryYardModal === 'edit-datetime') {
      window.history.back();
    } else {
      setOrderToEditDateTime(null);
    }
  };

  const openDeleteOrder = (order: Order) => {
    window.history.pushState({ hungryYardModal: 'delete' }, '');
    setOrderToDelete(order);
  };

  const closeDeleteOrder = () => {
    if (window.history.state?.hungryYardModal === 'delete') {
      window.history.back();
    } else {
      setOrderToDelete(null);
    }
  };

  // Popstate Listener: Intercepts Android hardware / browser back button so it navigates internally
  useEffect(() => {
    const handlePopState = () => {
      if (receiptOrder) {
        setReceiptOrder(null);
        return;
      }
      if (orderToEditDateTime) {
        setOrderToEditDateTime(null);
        return;
      }
      if (orderToDelete) {
        setOrderToDelete(null);
        return;
      }
      if (isMobileCartOpen) {
        setIsMobileCartOpen(false);
        return;
      }
      if (isMobileFilterOpen) {
        setIsMobileFilterOpen(false);
        return;
      }
      if (isMobileSearchFocused) {
        setIsMobileSearchFocused(false);
        const inputEl = document.getElementById('mobile-food-search');
        if (inputEl) inputEl.blur();
        return;
      }
      if (menuSearchQuery) {
        setMenuSearchQuery('');
        return;
      }
      if (mobileOrderView === 'create') {
        setMobileOrderView('history');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [
    receiptOrder,
    orderToEditDateTime,
    orderToDelete,
    isMobileCartOpen,
    isMobileFilterOpen,
    isMobileSearchFocused,
    menuSearchQuery,
    mobileOrderView
  ]);

  // Reset scroll to top whenever switching between create order and order history views
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
  }, [mobileOrderView]);

  // Automatically close search suggestions preview when mobile virtual keyboard is closed or user touches/scrolls outside
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let initialViewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;

    const handleViewportResize = () => {
      if (!window.visualViewport) return;
      const currentHeight = window.visualViewport.height;
      // If viewport height expanded significantly (> 100px), mobile virtual keyboard was closed
      if (currentHeight - initialViewportHeight > 100) {
        if (!isInteractingWithSuggestions.current) {
          setIsMobileSearchFocused(false);
          const inputEl = document.getElementById('mobile-food-search');
          if (inputEl) inputEl.blur();
        }
      }
      initialViewportHeight = currentHeight;
    };

    const handleOutsideInteraction = (e: Event) => {
      if (isInteractingWithSuggestions.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('#mobile-bottom-search-container')) {
        return;
      }
      if (isMobileSearchFocused) {
        setIsMobileSearchFocused(false);
        const inputEl = document.getElementById('mobile-food-search');
        if (inputEl) inputEl.blur();
      }
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewportResize);
    }
    window.addEventListener('touchstart', handleOutsideInteraction, { passive: true });
    window.addEventListener('scroll', handleOutsideInteraction, { passive: true });

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleViewportResize);
      }
      window.removeEventListener('touchstart', handleOutsideInteraction);
      window.removeEventListener('scroll', handleOutsideInteraction);
    };
  }, [isMobileSearchFocused]);

  useEffect(() => {
    loadOrders(appliedFromDate, appliedToDate);
    loadDeliveryApps();
    loadMenuData();
  }, []);

  const loadOrders = async (fDate?: string, tDate?: string) => {
    try {
      setIsLoadingOrders(true);
      const from = fDate !== undefined ? fDate : appliedFromDate;
      const to = tDate !== undefined ? tDate : appliedToDate;
      const data = await fetchOrdersAll(from, to);
      const list = Array.isArray(data) ? data : [];
      list.sort((a: Order, b: Order) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        const validA = isNaN(timeA) ? 0 : timeA;
        const validB = isNaN(timeB) ? 0 : timeB;
        if (validA !== validB) return validB - validA;
        return (b.id || 0) - (a.id || 0);
      });
      setOrders(list);
    } catch (err: any) {
      console.error('Failed to load orders', err);
    } finally {
      setIsLoadingOrders(false);
    }
  };

  const handleApplyDateFilter = () => {
    setAppliedFromDate(fromDate);
    setAppliedToDate(toDate);
    loadOrders(fromDate, toDate);
  };

  const handleResetToToday = () => {
    setFromDate(todayStr);
    setToDate(todayStr);
    setAppliedFromDate(todayStr);
    setAppliedToDate(todayStr);
    loadOrders(todayStr, todayStr);
  };

  const loadDeliveryApps = async () => {
    try {
      const appData = await fetchDeliveryApps().catch(() => []);
      const apps: DeliveryApp[] = (Array.isArray(appData) ? appData : []).map((a: any) => ({
        ...a,
        imageUrl: a.imageUrl || a.logoUrl || ''
      }));
      setDeliveryApps(apps);
      if (apps.length > 0) {
        setSelectedOrderMode(prev => {
          if (!prev || !apps.some(a => a.name.toLowerCase() === prev.toLowerCase())) {
            return apps[0].name;
          }
          return prev;
        });
      }
    } catch (err) {
      console.error('Failed to load delivery apps', err);
    }
  };

  const loadMenuData = async () => {
    try {
      setIsLoadingMenu(true);
      const [
        catData,
        itemData,
        appData,
        pkgData,
        invCatsData,
        incomingData,
        recipesData
      ] = await Promise.all([
        fetchMenuCategories().catch(() => []),
        fetchAllFoodItems().catch(() => []),
        fetchDeliveryApps().catch(() => []),
        fetchPackagingAll().catch(() => []),
        fetchCategoriesAndItems().catch(() => []),
        fetchAllIncomingInventory().catch(() => []),
        fetchRecipes().catch(() => [])
      ]);

      // Set Categories
      setCategories(Array.isArray(catData) ? catData : []);

      // Set Packaging Covers & Options
      const pkgs = Array.isArray(pkgData) ? pkgData : [];
      setPackagingCovers(pkgs);
      const mappedPkgOptions: PackagingOption[] = pkgs.map((p: any) => ({
        id: p.id,
        name: p.name,
        unitType: p.unitType || 'Piece',
        pricePerPiece: Number(p.pricePerPiece) || 0
      }));
      setPackagingOptions(mappedPkgOptions);

      // Set Delivery Apps
      const apps: DeliveryApp[] = (Array.isArray(appData) ? appData : []).map((a: any) => ({
        ...a,
        imageUrl: a.imageUrl || a.logoUrl || ''
      }));
      setDeliveryApps(apps);
      if (apps.length > 0) {
        setSelectedOrderMode(prev => {
          if (!prev || !apps.some(a => a.name.toLowerCase() === prev.toLowerCase())) {
            return apps[0].name;
          }
          return prev;
        });
      }

      // Map Inventory Options with latest incoming standard rate
      const flatInvOptions: InventoryOption[] = [];
      const incomingList = Array.isArray(incomingData) ? incomingData : [];
      (Array.isArray(invCatsData) ? invCatsData : []).forEach((cat: any) => {
        if (cat.items && Array.isArray(cat.items)) {
          cat.items.forEach((item: any) => {
            const txs = incomingList.filter((tx: any) => tx.itemId === item.id);
            let costPerUnit = 40;
            let unitType = 'Kg';

            if (txs.length > 0) {
              const sorted = [...txs].sort((a: any, b: any) => b.id - a.id);
              const latest = sorted[0];
              const rateInfo = calculateStandardUnitRate(latest.unitSize, latest.unitType, latest.amount);
              costPerUnit = rateInfo.rate > 0 ? rateInfo.rate : (latest.amount / (latest.unitSize || 1));
              unitType = rateInfo.stdUnit || latest.unitType || 'Kg';
            }

            flatInvOptions.push({
              id: item.id,
              name: item.name,
              category: cat.name,
              unit: unitType,
              costPerUnit: costPerUnit
            });
          });
        }
      });
      setInventoryOptions(flatInvOptions);

      // Map Recipes Options
      const mappedRecipeOptions: RecipeOption[] = (Array.isArray(recipesData) ? recipesData : []).map((r: any) => ({
        id: r.id,
        name: r.name,
        unit: r.unit || 'kg',
        cost: Number(r.cost) || 0
      }));
      setRecipeOptions(mappedRecipeOptions);

      // Normalize Food Items
      const normalizedItems: FoodItem[] = (Array.isArray(itemData) ? itemData : []).map((item: any) => {
        const isVar = Boolean(item.isVariant && item.variants && item.variants.length > 0);
        const mappedVariants: FoodItemVariant[] = (item.variants || []).map((v: any) => {
          const vPrices: { [key: string]: number | string } = {};
          (v.channelPrices || []).forEach((cp: any) => {
            if (cp.channelName) {
              vPrices[cp.channelName] = cp.price;
              if (cp.channelName.toLowerCase() === 'offline') {
                vPrices['Offline'] = cp.price;
              }
            }
          });
          const vName = v.variantName || v.name || 'Variant';
          const varPkgs = v.packagings && v.packagings.length > 0
            ? v.packagings
            : (v.packagingItem ? [{ packagingItemId: v.packagingItem.id, packagingItemName: v.packagingItem.name, quantity: 1, cost: v.packagingCost || 0 }] : []);

          return {
            id: v.id,
            name: vName,
            variantName: vName,
            prices: vPrices,
            channelPrices: v.channelPrices || [],
            packagingCost: v.packagingCost,
            packagingItemId: v.packagingItemId || (v.packagingItem ? v.packagingItem.id : undefined),
            ingredients: v.ingredients || [],
            packagings: varPkgs,
            linkedRecipes: v.linkedRecipes || v.recipes || []
          };
        });

        return {
          ...item,
          name: item.name,
          foodType: item.foodType || 'veg',
          isVariant: isVar,
          variants: mappedVariants,
          channelPrices: item.channelPrices || [],
          linkedIngredients: item.linkedIngredients || [],
          linkedPackagings: item.linkedPackagings || [],
          linkedRecipes: item.linkedRecipes || [],
          conditions: item.conditions || []
        };
      });

      setFoodItems(normalizedItems);
    } catch (err: any) {
      console.error('Failed to load menu data', err);
    } finally {
      setIsLoadingMenu(false);
    }
  };

  const loadPackagingCovers = async () => {
    try {
      setIsLoadingCovers(true);
      const pkgData = await fetchPackagingAll().catch(() => []);
      setPackagingCovers(Array.isArray(pkgData) ? pkgData : []);
    } catch (err) {
      console.error('Failed to load packaging covers', err);
    } finally {
      setIsLoadingCovers(false);
    }
  };

  const availableCovers = useMemo(() => {
    return packagingCovers.filter(p => p.isCover === true && p.isActive !== false);
  }, [packagingCovers]);

  useEffect(() => {
    if (availableCovers.length === 0 && (isCoverChecked || selectedCovers.length > 0)) {
      setIsCoverChecked(false);
      setSelectedCovers([]);
    }
  }, [availableCovers, isCoverChecked, selectedCovers.length]);

  const filteredCovers = useMemo(() => {
    if (!coverSearchTerm.trim()) return availableCovers;
    return availableCovers.filter(p =>
      p.name.toLowerCase().includes(coverSearchTerm.toLowerCase())
    );
  }, [availableCovers, coverSearchTerm]);

  const handleToggleCoverCheckbox = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setIsCoverChecked(checked);
    if (checked) {
      setIsCoverModalOpen(true);
      if (packagingCovers.length === 0) {
        loadPackagingCovers();
      }
    } else {
      setSelectedCovers([]);
    }
  };

  const handleOpenCoverModal = () => {
    setIsCoverModalOpen(true);
    if (packagingCovers.length === 0) {
      loadPackagingCovers();
    }
  };

  const closeCoverModal = () => {
    setIsCoverModalOpen(false);
    setCoverSearchTerm('');
    if (selectedCovers.length === 0) {
      setIsCoverChecked(false);
    }
  };

  const handleAddCover = (cover: PackagingCoverItem) => {
    setSelectedCovers(prev => {
      const existing = prev.find(c => c.id === cover.id);
      if (existing) {
        return prev.map(c => c.id === cover.id ? { ...c, quantity: c.quantity + 1 } : c);
      }
      return [
        ...prev,
        {
          id: cover.id,
          name: cover.name,
          pricePerPiece: cover.pricePerPiece || 0,
          quantity: 1,
          imageUrl: cover.imageUrl,
          unitType: cover.unitType,
          currentStock: cover.currentStock
        }
      ];
    });
    setIsCoverChecked(true);
    notify(`Added cover: ${cover.name}`);
  };

  const handleUpdateCoverQuantity = (coverId: number, delta: number) => {
    setSelectedCovers(prev => {
      const updated = prev
        .map(c => {
          if (c.id === coverId) {
            const nextQty = c.quantity + delta;
            return nextQty > 0 ? { ...c, quantity: nextQty } : null;
          }
          return c;
        })
        .filter(Boolean) as SelectedCoverCartItem[];

      if (updated.length === 0) {
        setIsCoverChecked(false);
      }
      return updated;
    });
  };

  const handleRemoveCoverById = (coverId: number) => {
    setSelectedCovers(prev => {
      const updated = prev.filter(c => c.id !== coverId);
      if (updated.length === 0) {
        setIsCoverChecked(false);
      }
      return updated;
    });
  };

  const handleClearAllCovers = () => {
    setSelectedCovers([]);
    setIsCoverChecked(false);
    setCoverSearchTerm('');
  };

  // Helper: Calculate item price based on selected order mode
  const getItemPriceForMode = (item: FoodItem, mode: string, variant?: FoodItemVariant): number => {
    const modeKey = mode.toLowerCase();

    if (variant) {
      // 1. Check variant.channelPrices first
      if (variant.channelPrices && variant.channelPrices.length > 0) {
        const cp = variant.channelPrices.find(p => p.channelName.toLowerCase() === modeKey);
        if (cp && cp.price > 0) return cp.price;
        const offCp = variant.channelPrices.find(p => p.channelName.toLowerCase() === 'offline');
        if (offCp && offCp.price > 0) return offCp.price;
      }

      // 2. Check variant.prices map
      const variantPrices = variant.prices || {};
      for (const [k, v] of Object.entries(variantPrices)) {
        if (k.toLowerCase() === modeKey) {
          const num = typeof v === 'number' ? v : parseFloat(v as string);
          if (!isNaN(num) && num > 0) return num;
        }
      }
      const offVal = variantPrices['Offline'] || variantPrices['offline'];
      const numOff = typeof offVal === 'number' ? offVal : parseFloat(offVal as string);
      if (!isNaN(numOff) && numOff > 0) return numOff;

      // 3. Fallback to any positive price in variantPrices
      for (const v of Object.values(variantPrices)) {
        const num = typeof v === 'number' ? v : parseFloat(v as string);
        if (!isNaN(num) && num > 0) return num;
      }

      return 0;
    }

    if (item.isVariant && item.variants && item.variants.length > 0) {
      const prices = item.variants.map(v => getItemPriceForMode(item, mode, v)).filter(p => p > 0);
      return prices.length > 0 ? Math.min(...prices) : 0;
    }

    const channel = (item.channelPrices || []).find(cp => cp.channelName.toLowerCase() === modeKey);
    if (channel && channel.price > 0) {
      return channel.price;
    }
    const offChannel = (item.channelPrices || []).find(cp => cp.channelName.toLowerCase() === 'offline');
    if (offChannel && offChannel.price > 0) {
      return offChannel.price;
    }
    const baseP = typeof item.price === 'number' ? item.price : parseFloat(item.price as string);
    return !isNaN(baseP) && baseP > 0 ? baseP : 0;
  };

  // Helper: Calculate current profit for item or variant under specific mode
  const getItemProfitForMode = (item: FoodItem, mode: string, variant?: FoodItemVariant): number => {
    const modeKey = (mode || selectedOrderMode || 'offline').toLowerCase().trim();
    const isOffline = modeKey === 'offline';

    // If item is variant and no specific variant is given, use lowest price variant
    if (!variant && item.isVariant && item.variants && item.variants.length > 0) {
      const sorted = [...item.variants].sort((a, b) => getItemPriceForMode(item, mode, a) - getItemPriceForMode(item, mode, b));
      return getItemProfitForMode(item, mode, sorted[0]);
    }

    const price = getItemPriceForMode(item, mode, variant);
    if (price <= 0) return 0;

    const app = deliveryApps.find(a => a.name.toLowerCase().trim() === modeKey);
    const comm = isOffline ? 0 : (app ? Number(app.commission) || 0 : 20);

    // Dynamic Current Cost Calculation from ingredients, packaging, and recipes
    let baseRawCost = 0;

    if (variant) {
      // Variant Ingredients
      let vIngCost = 0;
      (variant.ingredients || []).forEach((ing: any) => {
        const invId = Number(ing.inventoryItemId || ing.id || ing.inventory_item_id);
        const opt = inventoryOptions.find(o => o.id === invId);
        if (opt) {
          const vol = ing.unitSize !== undefined && ing.unitSize !== null ? ing.unitSize : (ing.volume ?? 0);
          const unit = ing.unitType || ing.unit || 'Kg';
          vIngCost += calculateVolumeCost(vol, unit, opt.costPerUnit, opt.unit);
        } else {
          vIngCost += Number(ing.amount) || 0;
        }
      });

      // Variant Packaging
      let vPkgCost = 0;
      const varPkgs = (variant.packagings && variant.packagings.length > 0)
        ? variant.packagings
        : (variant.packagingCost ? [{ cost: variant.packagingCost }] : []);

      varPkgs.forEach((pkg: any) => {
        const pkgId = Number(pkg.packagingItemId || pkg.id || pkg.packaging_item_id);
        const opt = packagingOptions.find(o => o.id === pkgId);
        const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1);
        const rate = opt ? (Number(opt.pricePerPiece) || 0) : (Number(pkg.pricePerPiece || pkg.cost) || 0);
        vPkgCost += qty * rate;
      });
      if (vPkgCost === 0 && variant.packagingCost) {
        vPkgCost = Number(variant.packagingCost) || 0;
      }

      // Variant Recipes
      let vRecCost = 0;
      (variant.linkedRecipes || (variant as any).recipes || []).forEach((r: any) => {
        const rId = Number(r.recipeId || r.id);
        const rec = recipeOptions.find(o => o.id === rId);
        const rate = rec ? (Number(rec.cost) || 0) : (Number(r.cost) || 0);
        const units = typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits as any) || 1.0);
        vRecCost += units * rate;
      });

      baseRawCost = vIngCost + vPkgCost + vRecCost;
    } else {
      // Non-variant Ingredients
      let ingCost = 0;
      (item.linkedIngredients || []).forEach((ing: any) => {
        const invId = Number(ing.inventoryItemId || ing.id || ing.inventory_item_id);
        const opt = inventoryOptions.find(o => o.id === invId);
        if (opt) {
          const vol = ing.unitSize !== undefined && ing.unitSize !== null ? ing.unitSize : (ing.volume ?? 0);
          const unit = ing.unitType || ing.unit || 'Kg';
          ingCost += calculateVolumeCost(vol, unit, opt.costPerUnit, opt.unit);
        } else {
          ingCost += Number(ing.amount) || 0;
        }
      });

      // Non-variant Packaging
      let pkgCost = 0;
      (item.linkedPackagings || []).forEach((pkg: any) => {
        const pkgId = Number(pkg.packagingItemId || pkg.id || pkg.packaging_item_id);
        const opt = packagingOptions.find(o => o.id === pkgId);
        const qty = typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity as any) || 1);
        const rate = opt ? (Number(opt.pricePerPiece) || 0) : (Number(pkg.pricePerPiece || pkg.cost) || 0);
        pkgCost += qty * rate;
      });

      // Non-variant Recipes
      let recCost = 0;
      (item.linkedRecipes || []).forEach((r: any) => {
        const rId = Number(r.recipeId || r.id);
        const rec = recipeOptions.find(o => o.id === rId);
        const rate = rec ? (Number(rec.cost) || 0) : (Number(r.cost) || 0);
        const units = typeof r.recipeUnits === 'number' ? r.recipeUnits : (parseFloat(r.recipeUnits as any) || 1.0);
        recCost += units * rate;
      });

      baseRawCost = ingCost + pkgCost + recCost;
    }

    const totalMarkupPercent = (item.conditions || []).reduce((acc: number, c: any) => acc + (Number(c.percentage) || 0), 0);
    const targetBaseCost = Math.round(baseRawCost * (1 + totalMarkupPercent / 100));

    // If dynamic target base cost is calculated, compute current live profit matching Menu
    if (targetBaseCost > 0) {
      return calculatePlatformProfit(price, targetBaseCost, comm);
    }

    // Fallback: Check if channelPrices has stored profitAmount
    if (variant && variant.channelPrices && variant.channelPrices.length > 0) {
      const cp = variant.channelPrices.find(p => p.channelName.toLowerCase() === modeKey);
      if (cp && typeof cp.profitAmount === 'number' && cp.profitAmount > 0) {
        return cp.profitAmount;
      }
      const offCp = variant.channelPrices.find(p => p.channelName.toLowerCase() === 'offline');
      if (offCp && typeof offCp.profitAmount === 'number' && offCp.profitAmount > 0) {
        return offCp.profitAmount;
      }
    } else if (item.channelPrices && item.channelPrices.length > 0) {
      const cp = item.channelPrices.find(p => p.channelName.toLowerCase() === modeKey);
      if (cp && typeof cp.profitAmount === 'number' && cp.profitAmount > 0) {
        return cp.profitAmount;
      }
      const offCp = item.channelPrices.find(p => p.channelName.toLowerCase() === 'offline');
      if (offCp && typeof offCp.profitAmount === 'number' && offCp.profitAmount > 0) {
        return offCp.profitAmount;
      }
    }

    // Default fallback to net payout
    const cut = price * (comm / 100);
    return Math.round((price - cut) * 100) / 100;
  };

  // When selectedOrderMode changes, recalculate cart items prices and profits
  useEffect(() => {
    if (cartItems.length === 0) return;
    const updated = cartItems.map(cItem => {
      const item = foodItems.find(f => f.id === cItem.foodItemId);
      if (!item) return cItem;
      let newPrice = cItem.unitPrice;
      let newProfit = cItem.unitProfit;

      if (cItem.variantName && item.variants) {
        const v = item.variants.find(varItem => varItem.name === cItem.variantName);
        if (v) {
          newPrice = getItemPriceForMode(item, selectedOrderMode, v);
          newProfit = getItemProfitForMode(item, selectedOrderMode, v);
        }
      } else {
        newPrice = getItemPriceForMode(item, selectedOrderMode);
        newProfit = getItemProfitForMode(item, selectedOrderMode);
      }
      return {
        ...cItem,
        unitPrice: newPrice,
        unitProfit: newProfit,
        totalPrice: Math.round(newPrice * cItem.quantity * 100) / 100,
        totalProfit: Math.round(newProfit * cItem.quantity * 100) / 100
      };
    });
    setCartItems(updated);
  }, [selectedOrderMode, foodItems, inventoryOptions, packagingOptions, recipeOptions]);

  // Cart operations
  const handleAddToCart = (item: FoodItem) => {
    if (item.isVariant && item.variants && item.variants.length > 0) {
      setVariantModalItem(item);
      setSelectedVariant(item.variants[0]);
      setVariantQuantity(1);
      return;
    }

    const price = getItemPriceForMode(item, selectedOrderMode);
    const profit = getItemProfitForMode(item, selectedOrderMode);
    const cartId = 'item-' + item.id;
    const existingIndex = cartItems.findIndex(c => c.cartId === cartId);

    if (existingIndex >= 0) {
      const updated = [...cartItems];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].totalPrice = Math.round(updated[existingIndex].quantity * updated[existingIndex].unitPrice * 100) / 100;
      updated[existingIndex].totalProfit = Math.round(updated[existingIndex].quantity * updated[existingIndex].unitProfit * 100) / 100;
      setCartItems(updated);
    } else {
      const newItem: CartItem = {
        cartId,
        foodItemId: item.id,
        foodItemName: item.name,
        imageUrl: item.imageUrl,
        foodType: item.foodType || 'veg',
        unitPrice: price,
        unitProfit: profit,
        quantity: 1,
        totalPrice: price,
        totalProfit: profit
      };
      setCartItems([...cartItems, newItem]);
    }
  };

  const handleAddVariantToCart = () => {
    if (!variantModalItem || !selectedVariant) return;
    const price = getItemPriceForMode(variantModalItem, selectedOrderMode, selectedVariant);
    const profit = getItemProfitForMode(variantModalItem, selectedOrderMode, selectedVariant);
    const varName = selectedVariant.name || (selectedVariant as any).variantName || 'Variant';
    const cartId = 'variant-' + variantModalItem.id + '-' + (selectedVariant.id || varName);
    const existingIndex = cartItems.findIndex(c => c.cartId === cartId);

    if (existingIndex >= 0) {
      const updated = [...cartItems];
      updated[existingIndex].quantity += variantQuantity;
      updated[existingIndex].totalPrice = Math.round(updated[existingIndex].quantity * updated[existingIndex].unitPrice * 100) / 100;
      updated[existingIndex].totalProfit = Math.round(updated[existingIndex].quantity * updated[existingIndex].unitProfit * 100) / 100;
      setCartItems(updated);
    } else {
      const newItem: CartItem = {
        cartId,
        foodItemId: variantModalItem.id,
        foodItemName: variantModalItem.name,
        variantId: selectedVariant.id,
        variantName: varName,
        imageUrl: variantModalItem.imageUrl,
        foodType: variantModalItem.foodType || 'veg',
        unitPrice: price,
        unitProfit: profit,
        quantity: variantQuantity,
        totalPrice: Math.round(price * variantQuantity * 100) / 100,
        totalProfit: Math.round(profit * variantQuantity * 100) / 100
      };
      setCartItems([...cartItems, newItem]);
    }

    setVariantModalItem(null);
    setSelectedVariant(null);
    setVariantQuantity(1);
  };

  const handleUpdateCartQuantity = (cartId: string, delta: number) => {
    const updated = cartItems
      .map(item => {
        if (item.cartId === cartId) {
          const newQty = item.quantity + delta;
          return newQty > 0
            ? {
                ...item,
                quantity: newQty,
                totalPrice: Math.round(newQty * item.unitPrice * 100) / 100,
                totalProfit: Math.round(newQty * item.unitProfit * 100) / 100
              }
            : null;
        }
        return item;
      })
      .filter(Boolean) as CartItem[];
    setCartItems(updated);
  };

  const handleRemoveFromCart = (cartId: string) => {
    setCartItems(cartItems.filter(c => c.cartId !== cartId));
  };

  // Numeric delivery charges
  const numericDeliveryCharge = useMemo(() => {
    if (selectedOrderMode.toLowerCase() !== 'offline') return 0;
    const val = parseFloat(deliveryCharge);
    return !isNaN(val) && val > 0 ? Math.round(val * 100) / 100 : 0;
  }, [deliveryCharge, selectedOrderMode]);

  const numericRestaurantDeliveryCharge = useMemo(() => {
    if (selectedOrderMode.toLowerCase() !== 'offline') return 0;
    const val = parseFloat(restaurantDeliveryCharge);
    return !isNaN(val) && val > 0 ? Math.round(val * 100) / 100 : 0;
  }, [restaurantDeliveryCharge, selectedOrderMode]);

  // Computed Subtotal & Grand Total (NO GST)
  const subtotal = useMemo(() => {
    return Math.round(cartItems.reduce((sum, item) => sum + item.totalPrice, 0) * 100) / 100;
  }, [cartItems]);

  const grandTotal = useMemo(() => {
    return Math.round((subtotal + numericDeliveryCharge) * 100) / 100;
  }, [subtotal, numericDeliveryCharge]);

  // Total cost for all selected covers
  const totalCoverCost = useMemo(() => {
    return Math.round(selectedCovers.reduce((sum, c) => sum + ((c.pricePerPiece || 0) * c.quantity), 0) * 100) / 100;
  }, [selectedCovers]);

  // Computed Total Profit: Item profits minus restaurant delivery share minus cover packaging price
  const totalCartProfit = useMemo(() => {
    const rawProfit = cartItems.reduce((sum, item) => sum + item.totalProfit, 0);
    const net = rawProfit - numericRestaurantDeliveryCharge - totalCoverCost;
    return Math.round(net * 100) / 100;
  }, [cartItems, numericRestaurantDeliveryCharge, totalCoverCost]);

  const totalCartQuantity = useMemo(() => {
    return cartItems.reduce((sum, item) => sum + item.quantity, 0);
  }, [cartItems]);

  // Submit / Proceed with Order
  const handleProceedOrder = async () => {
    if (cartItems.length === 0) {
      notify('Please add at least one item to proceed.');
      return;
    }

    try {
      setIsSubmittingOrder(true);
      const isOffline = selectedOrderMode.toLowerCase() === 'offline';

      // Capture exact browser local date and time at the moment proceed is clicked
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const hh = String(now.getHours()).padStart(2, '0');
      const min = String(now.getMinutes()).padStart(2, '0');
      const sec = String(now.getSeconds()).padStart(2, '0');
      const browserDateTime = `${yyyy}-${mm}-${dd}T${hh}:${min}:${sec}`;

      const payload = {
        orderMode: selectedOrderMode,
        createdAt: browserDateTime,
        customerName: isOffline && customerName.trim() ? customerName.trim() : undefined,
        customerPhone: isOffline && customerPhone.trim() ? customerPhone.trim() : undefined,
        customerAddress: isOffline && customerAddress.trim() ? customerAddress.trim() : undefined,
        deliveryCharge: numericDeliveryCharge,
        restaurantDeliveryCharge: numericRestaurantDeliveryCharge,
        notes: orderNotes.trim() || undefined,
        subtotal: subtotal,
        tax: 0,
        discount: 0,
        totalAmount: grandTotal,
        totalProfit: totalCartProfit,
        coverPackagingId: selectedCovers.length > 0 ? selectedCovers[0].id : undefined,
        coverPackagingName: selectedCovers.length > 0
          ? selectedCovers.map(c => `${c.name}${c.quantity > 1 ? ` x${c.quantity}` : ''}`).join(', ')
          : undefined,
        coverPackagingPrice: totalCoverCost > 0 ? totalCoverCost : undefined,
        coverItems: selectedCovers.map(c => ({
          packagingId: c.id,
          packagingName: c.name,
          price: c.pricePerPiece || 0,
          quantity: c.quantity
        })),
        items: cartItems.map(c => ({
          foodItemId: c.foodItemId,
          foodItemName: c.foodItemName,
          variantId: c.variantId || null,
          variantName: c.variantName || null,
          imageUrl: c.imageUrl || null,
          foodType: c.foodType || 'veg',
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          totalPrice: c.totalPrice,
          profitAmount: c.totalProfit
        }))
      };

      await createOrder(payload);
      notify('Order created successfully!');

      setCartItems([]);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setDeliveryCharge('');
      setRestaurantDeliveryCharge('');
      setOrderNotes('');
      setIsCoverChecked(false);
      setSelectedCovers([]);
      setIsMobileCartOpen(false);
      setIsCreatingOrder(false);
      setMobileOrderView('history');
      if (window.history.state?.hungryYardView || window.history.state?.hungryYardModal) {
        window.history.replaceState(null, '');
      }

      await loadOrders();
      await loadPackagingCovers();
      window.dispatchEvent(new CustomEvent('packaging-stock-updated'));
    } catch (err: any) {
      console.error('Failed to create order', err);
      notify(err.message || 'Failed to place order');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const confirmDeleteOrder = async () => {
    if (!orderToDelete) return;
    try {
      setIsDeletingOrder(true);
      await deleteOrder(orderToDelete.id);
      notify('Order deleted successfully');
      setOrders(orders.filter(o => o.id !== orderToDelete.id));
      if (receiptOrder && receiptOrder.id === orderToDelete.id) {
        setReceiptOrder(null);
      }
      setOrderToDelete(null);
      await loadPackagingCovers();
      window.dispatchEvent(new CustomEvent('packaging-stock-updated'));
    } catch (err: any) {
      notify(err.message || 'Failed to delete order');
    } finally {
      setIsDeletingOrder(false);
    }
  };

  const format12HourTime = (d: Date) => {
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${ampm}`;
  };

  const formatOrderTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const now = new Date();
      const timeStr = format12HourTime(d);

      const isSameDay =
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();

      if (!isSameDay) {
        const datePart = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        return `${datePart} • ${timeStr}`;
      }

      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);

      if (diffMins >= 0 && diffMins < 1) return `${timeStr} • Just now`;
      if (diffMins >= 1 && diffMins < 60) return `${timeStr} • ${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours >= 1 && diffHours < 24) return `${timeStr} • ${diffHours}h ago`;
      return timeStr;
    } catch {
      return dateStr;
    }
  };

  // Helper: Detailed Cost, Ingredients, Packaging, Commission & Profit Breakdown
  const getOrderCostBreakdown = (order: Order) => {
    let totalIngCost = 0;
    let totalPkgCost = 0;
    let totalCondCost = 0;

    const app = deliveryApps.find(a => a.name.toLowerCase() === order.orderMode.toLowerCase());
    const commissionPercent = app ? Number(app.commission) || 0 : 0;

    const itemsDetail = (order.items || []).map(it => {
      const food = foodItems.find(f => f.id === it.foodItemId || f.name.toLowerCase() === it.foodItemName.toLowerCase());
      const isVar = Boolean(it.variantId || it.variantName);
      const variant = isVar && food?.variants
        ? food.variants.find(v => (it.variantId && v.id === it.variantId) || (it.variantName && v.name.toLowerCase() === it.variantName.toLowerCase()))
        : null;

      // 1. Ingredients with volume
      const rawIngs = variant?.ingredients || food?.linkedIngredients || [];
      const ingredients = rawIngs.map((ing: any) => {
        const name = ing.itemName || ing.name || 'Ingredient';
        const singleVol = typeof ing.unitSize === 'number' ? ing.unitSize : (parseFloat(ing.volume || ing.unitSize) || 0);
        const totalVol = singleVol > 0 ? (singleVol * it.quantity) : it.quantity;
        const unit = ing.unitType || ing.unit || '';
        const cost = (typeof ing.amount === 'number' ? ing.amount : (parseFloat(ing.amount || ing.cost) || 0)) * it.quantity;
        return {
          name,
          volume: `${Math.round(totalVol * 100) / 100} ${unit}`.trim(),
          cost: Math.round(cost * 100) / 100
        };
      });

      // 2. Packagings list
      const rawPkgs = (variant as any)?.packagings || food?.linkedPackagings || [];
      const packagings = rawPkgs.map((pkg: any) => {
        const name = pkg.packagingItemName || pkg.name || 'Packaging';
        const qty = (typeof pkg.quantity === 'number' ? pkg.quantity : (parseFloat(pkg.quantity) || 1)) * it.quantity;
        const cost = (typeof pkg.cost === 'number' ? pkg.cost : (parseFloat(pkg.cost) || 0)) * it.quantity;
        return {
          name,
          quantity: `${Math.round(qty * 100) / 100} ${pkg.unitType || 'Piece'}`.trim(),
          cost: Math.round(cost * 100) / 100
        };
      });

      const itemIngCost = ingredients.reduce((sum: number, i: any) => sum + i.cost, 0);
      const itemPkgCost = packagings.reduce((sum: number, p: any) => sum + p.cost, 0);

      // Markup / Condition
      const condPercent = (food?.conditions || []).reduce((sum: number, c: any) => sum + (Number(c.percentage) || 0), 0);
      const itemCondCost = Math.round((itemIngCost + itemPkgCost) * (condPercent / 100) * 100) / 100;

      totalIngCost += itemIngCost;
      totalPkgCost += itemPkgCost;
      totalCondCost += itemCondCost;

      return {
        itemDto: it,
        ingredients,
        packagings,
        itemIngCost: Math.round(itemIngCost * 100) / 100,
        itemPkgCost: Math.round(itemPkgCost * 100) / 100,
        itemCondCost: Math.round(itemCondCost * 100) / 100
      };
    });

    const totalBaseCost = Math.round((totalIngCost + totalPkgCost + totalCondCost) * 100) / 100;
    const commissionAmount = Math.round(order.totalAmount * (commissionPercent / 100) * 100) / 100;
    const netPayout = Math.round((order.totalAmount - commissionAmount) * 100) / 100;

    const calculatedProfit = Math.round((netPayout - totalBaseCost - (order.restaurantDeliveryCharge || 0)) * 100) / 100;
    const netProfit = (typeof order.totalProfit === 'number')
      ? order.totalProfit
      : calculatedProfit;

    return {
      itemsDetail,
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

  // Helper: Accurate Food Item Keyword Match
  const checkFoodItemMatchesKeywords = (item: FoodItem, query: string): boolean => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return true;
    const keywords = trimmed.split(/\s+/).filter(Boolean);
    if (keywords.length === 0) return true;

    const itemName = (item.name || '').toLowerCase();
    const variantNames = (item.variants || []).map(v => (v.name || '').toLowerCase()).join(' ');
    const searchTarget = `${itemName} ${variantNames}`;

    return keywords.every(kw => searchTarget.includes(kw));
  };

  const getFoodItemRelevanceScore = (item: FoodItem, query: string): number => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return 0;
    const itemName = (item.name || '').toLowerCase();
    if (itemName === trimmed) return 100;
    if (itemName.startsWith(trimmed)) return 80;
    const keywords = trimmed.split(/\s+/).filter(Boolean);
    if (keywords.every(kw => itemName.includes(kw))) {
      if (keywords.some(kw => itemName.startsWith(kw))) return 60;
      return 40;
    }
    return 20;
  };

  const filteredFoodItems = useMemo(() => {
    const hasSearch = Boolean(menuSearchQuery.trim());
    let list = foodItems.filter(item => {
      // If user searched keywords, display accurate items across menu without category barrier
      const matchesCategory =
        hasSearch ||
        selectedCategory === 'ALL' ||
        (item.categoryIds && item.categoryIds.includes(selectedCategory)) ||
        (item.categories && item.categories.some(c => c.id === selectedCategory));

      const matchesSearch = !hasSearch || checkFoodItemMatchesKeywords(item, menuSearchQuery);

      const matchesType =
        foodTypeFilter === 'ALL' ||
        (item.foodType && item.foodType.toLowerCase() === foodTypeFilter.toLowerCase());

      return matchesCategory && matchesSearch && matchesType;
    });

    if (hasSearch) {
      list = [...list].sort((a, b) => {
        const scoreA = getFoodItemRelevanceScore(a, menuSearchQuery);
        const scoreB = getFoodItemRelevanceScore(b, menuSearchQuery);
        if (scoreA !== scoreB) return scoreB - scoreA;
        return a.name.localeCompare(b.name);
      });
    } else if (priceSortOrder === 'low-high') {
      list = [...list].sort((a, b) => {
        const pA = getItemPriceForMode(a, selectedOrderMode);
        const pB = getItemPriceForMode(b, selectedOrderMode);
        return pA - pB;
      });
    } else if (priceSortOrder === 'high-low') {
      list = [...list].sort((a, b) => {
        const pA = getItemPriceForMode(a, selectedOrderMode);
        const pB = getItemPriceForMode(b, selectedOrderMode);
        return pB - pA;
      });
    }

    return list;
  }, [foodItems, selectedCategory, menuSearchQuery, foodTypeFilter, priceSortOrder, selectedOrderMode]);

  // Live Matching Food Items for Mobile Search (searches across entire menu for live suggestions with accurate keywords)
  const searchMatchingItems = useMemo(() => {
    const q = menuSearchQuery.trim();
    if (!q) return [];
    const list = foodItems.filter(item => {
      const matchesSearch = checkFoodItemMatchesKeywords(item, q);
      const matchesType =
        foodTypeFilter === 'ALL' ||
        (item.foodType && item.foodType.toLowerCase() === foodTypeFilter.toLowerCase());
      return matchesSearch && matchesType;
    });

    return [...list].sort((a, b) => {
      const scoreA = getFoodItemRelevanceScore(a, q);
      const scoreB = getFoodItemRelevanceScore(b, q);
      if (scoreA !== scoreB) return scoreB - scoreA;
      return a.name.localeCompare(b.name);
    });
  }, [foodItems, menuSearchQuery, foodTypeFilter]);

  // Filtered Orders List: Channel / Platform Filter & Latest Orders First
  const filteredOrders = useMemo(() => {
    return orders
      .filter(o => {
        const matchesChannel =
          selectedChannelFilter === 'ALL' ||
          o.orderMode.toLowerCase() === selectedChannelFilter.toLowerCase();

        return matchesChannel;
      })
      .sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        const validA = isNaN(timeA) ? 0 : timeA;
        const validB = isNaN(timeB) ? 0 : timeB;
        if (validA !== validB) return validB - validA;
        return (b.id || 0) - (a.id || 0);
      });
  }, [orders, selectedChannelFilter]);

  // Platform styling helper:
  // Displays the platform round circular image followed by the platform name in white text.
  const getModeBadge = (mode: string) => {
    const matchedApp = deliveryApps.find(a => a.name.toLowerCase() === mode.toLowerCase());
    const imgUrl = matchedApp?.imageUrl || (matchedApp as any)?.logoUrl;

    if (imgUrl) {
      return (
        <div className="inline-flex items-center gap-2.5" title={mode}>
          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700/80 hover:border-yellow-400/80 bg-zinc-900 shadow-md flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 text-yellow-400 text-[10px] font-black uppercase">
            <span>{mode ? mode.slice(0, 2) : 'PL'}</span>
            <img
              src={imgUrl}
              alt={mode}
              className="absolute inset-0 w-full h-full object-cover rounded-full"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
          <span className="text-sm font-bold text-white tracking-wide">{mode}</span>
        </div>
      );
    }

    const m = mode.toLowerCase();
    if (m === 'offline' || m === 'dine in' || m === 'takeaway') {
      return (
        <div className="inline-flex items-center gap-2.5" title={mode}>
          <div className="w-8 h-8 rounded-full bg-zinc-850 border border-zinc-700/80 flex items-center justify-center shrink-0 text-zinc-300">
            <Store className="w-4 h-4 text-zinc-400" />
          </div>
          <span className="text-sm font-bold text-white tracking-wide">
            {m === 'offline' ? 'Offline Store' : mode}
          </span>
        </div>
      );
    }

    return (
      <div className="inline-flex items-center gap-2.5" title={mode}>
        <div className="w-8 h-8 rounded-full bg-zinc-850 border border-zinc-700/80 flex items-center justify-center shrink-0 text-zinc-300">
          <Bike className="w-4 h-4 text-zinc-400" />
        </div>
        <span className="text-sm font-bold text-white tracking-wide">{mode}</span>
      </div>
    );
  };

  // Helper to reliably resolve the real food item image
  const getOrderItemImage = (it: OrderItemDto) => {
    // 1. Find matching food item in master menu items by ID or Name
    const matchedFood = foodItems.find(f => 
      (it.foodItemId && f.id === it.foodItemId) || 
      (f.name && it.foodItemName && f.name.trim().toLowerCase() === it.foodItemName.trim().toLowerCase())
    );

    // 2. Prioritize master food item image if it is an uploaded image (not unsplash)
    if (matchedFood?.imageUrl && !matchedFood.imageUrl.includes('unsplash.com') && matchedFood.imageUrl.trim() !== '') {
      return matchedFood.imageUrl;
    }

    // 3. Next prioritize order item image if it is an uploaded image
    if (it.imageUrl && !it.imageUrl.includes('unsplash.com') && it.imageUrl.trim() !== '') {
      return it.imageUrl;
    }

    // 4. If matchedFood has any imageUrl, use it
    if (matchedFood?.imageUrl && matchedFood.imageUrl.trim() !== '') {
      return matchedFood.imageUrl;
    }

    // 5. Fallback to order item imageUrl or empty string
    return it.imageUrl || '';
  };

  // Dynamic list of platform channels loaded from backend
  const platformSummaryList = useMemo(() => {
    const map = new Map<string, { id: number | string; name: string; mode: string; imageUrl?: string }>();
    if (deliveryApps && deliveryApps.length > 0) {
      deliveryApps.forEach(app => {
        map.set(app.name.toLowerCase(), {
          id: app.id,
          name: app.name,
          mode: app.name,
          imageUrl: app.imageUrl || (app as any).logoUrl || ''
        });
      });
    }
    if (!map.has('offline')) {
      map.set('offline', {
        id: 'offline',
        name: 'Offline',
        mode: 'Offline',
        imageUrl: '/logo.png'
      });
    }
    orders.forEach(o => {
      const k = o.orderMode.toLowerCase();
      if (!map.has(k)) {
        map.set(k, {
          id: k,
          name: o.orderMode,
          mode: o.orderMode,
          imageUrl: ''
        });
      }
    });
    return Array.from(map.values());
  }, [deliveryApps, orders]);

  const renderPlatformIcon = (name: string, imageUrl?: string, sizeClass: string = 'w-6 h-6') => {
    if (imageUrl && imageUrl.trim() !== '') {
      return (
        <img
          src={imageUrl}
          alt={name}
          className={`${sizeClass} rounded-lg object-contain bg-black/20 p-0.5 shrink-0`}
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      );
    }

    const n = (name || '').toLowerCase();
    if (n.includes('zomato')) {
      return (
        <div className={`${sizeClass} rounded-lg bg-[#E23744] flex items-center justify-center text-white font-black text-[8px] select-none tracking-tighter shrink-0`}>
          zomato
        </div>
      );
    }
    if (n.includes('swiggy')) {
      return (
        <div className={`${sizeClass} rounded-lg bg-[#FC8019] flex items-center justify-center text-white shadow-sm select-none shrink-0`}>
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
          </svg>
        </div>
      );
    }
    if (n.includes('ownly')) {
      return (
        <div className={`${sizeClass} rounded-lg bg-[#E91E63] flex items-center justify-center text-white font-bold text-[8px] select-none shrink-0`}>
          Ownly
        </div>
      );
    }
    if (n.includes('offline') || n.includes('dine') || n.includes('takeaway')) {
      return (
        <div className={`${sizeClass} rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-yellow-400 select-none shrink-0`}>
          <Store className="w-3.5 h-3.5" />
        </div>
      );
    }
    return (
      <div className={`${sizeClass} rounded-lg bg-yellow-400/20 border border-yellow-400/40 flex items-center justify-center text-yellow-400 font-bold text-[10px] select-none shrink-0`}>
        {(name || 'P').charAt(0).toUpperCase()}
      </div>
    );
  };

  // Mobile platform card tap handler: 1st tap Profit, 2nd tap Revenue, 3rd tap Payout, 4th tap Unfiltered ('ALL')
  const handleMobileCardClick = (appName: string) => {
    const isSelected = selectedChannelFilter.toLowerCase() === appName.toLowerCase();
    const currentMetric = mobileCardMetric[appName] || 'profit';

    if (!isSelected) {
      // 1st click: Filter by this platform and show Total Profit
      setSelectedChannelFilter(appName);
      setMobileCardMetric(prev => ({
        ...prev,
        [appName]: 'profit'
      }));
    } else if (currentMetric === 'profit') {
      // 2nd click: Keep filtered, show Total Revenue
      setMobileCardMetric(prev => ({
        ...prev,
        [appName]: 'revenue'
      }));
    } else if (currentMetric === 'revenue') {
      // 3rd click: Keep filtered, show Total Payout
      setMobileCardMetric(prev => ({
        ...prev,
        [appName]: 'payout'
      }));
    } else {
      // 4th click (was payout): Unfiltered ('ALL') and reset metric to profit
      setSelectedChannelFilter('ALL');
      setMobileCardMetric(prev => ({
        ...prev,
        [appName]: 'profit'
      }));
    }
  };


  const renderDesktopPOS = () => (
    <div className="flex flex-col h-[calc(100vh-100px)] space-y-4 animate-fade-in">
        {/* Top Action Bar */}
        <div className="flex items-center gap-2.5 bg-zinc-950 p-2.5 sm:p-4 rounded-2xl border border-zinc-900 shadow-sm">
          <button
            onClick={() => setIsCreatingOrder(false)}
            className="p-2 sm:px-3 sm:py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-300 hover:text-white transition focus:outline-none cursor-pointer flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Orders</span>
            <span className="sm:hidden">Back</span>
          </button>

          <h2 className="hidden lg:flex text-lg font-bold text-white tracking-wide items-center gap-2 shrink-0">
            <ShoppingBag className="w-5 h-5 text-yellow-400 shrink-0" />
            <span>Create New Order</span>
          </h2>

          <div className="flex-1 min-w-0 flex items-center justify-end">
            <form
              role="search"
              onSubmit={(e) => e.preventDefault()}
              autoComplete="off"
              className="relative w-full lg:w-72"
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-500 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                name="food-search-query"
                id="desktop-food-search"
                role="searchbox"
                aria-label="Search food items"
                placeholder="Search food items..."
                value={menuSearchQuery}
                onChange={(e) => setMenuSearchQuery(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-form-type="other"
                data-lpignore="true"
                data-1p-ignore="true"
                className="w-full bg-zinc-900/80 border border-zinc-800 text-white rounded-xl pl-8 sm:pl-9 pr-7 py-2 text-xs focus:outline-none focus:border-yellow-400/50"
              />
              {menuSearchQuery && (
                <button
                  type="button"
                  onClick={() => setMenuSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>
          </div>
        </div>

        {/* 2-Column POS Layout (Desktop View) */}
        <div className="hidden lg:grid grid-cols-12 gap-5 flex-1 min-h-0 overflow-hidden">
          
          {/* ================= LEFT SIDE: CATEGORY BUBBLES + FOOD ITEM CARDS (RECTANGULAR BOXES) ================= */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col bg-zinc-950/60 border border-zinc-900 rounded-2xl p-4 min-h-0 overflow-hidden shadow-sm">
            
            {/* Category Bubbles Row */}
            <div className={`flex items-center gap-2 overflow-x-auto pb-3 mb-3 border-b no-scrollbar select-none ${
              isLight ? 'border-zinc-200' : 'border-zinc-900/80'
            }`}>
              <button
                onClick={() => setSelectedCategory('ALL')}
                className={'px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ' + (
                  selectedCategory === 'ALL'
                    ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20 scale-105'
                    : isLight
                      ? 'bg-zinc-100 text-zinc-700 hover:text-black hover:bg-zinc-200 border border-zinc-200'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800/80'
                )}
              >
                <span>All Items</span>
                <span className={'text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ' + (
                  selectedCategory === 'ALL'
                    ? 'bg-black/15 text-black'
                    : isLight
                      ? 'bg-white text-zinc-800 border border-zinc-300 shadow-xs'
                      : 'bg-zinc-800 text-zinc-400'
                )}>
                  {foodItems.length}
                </span>
              </button>

              {categories.map((cat) => {
                const count = foodItems.filter(
                  item =>
                    (item.categoryIds && item.categoryIds.includes(cat.id)) ||
                    (item.categories && item.categories.some(c => c.id === cat.id))
                ).length;
                const isSelected = selectedCategory === cat.id;

                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={'px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ' + (
                      isSelected
                        ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20 scale-105'
                        : isLight
                          ? 'bg-zinc-100 text-zinc-700 hover:text-black hover:bg-zinc-200 border border-zinc-200'
                          : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800/80'
                    )}
                  >
                    <span>{cat.name}</span>
                    <span className={'text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ' + (
                      isSelected
                        ? 'bg-black/15 text-black'
                        : isLight
                          ? 'bg-white text-zinc-800 border border-zinc-300 shadow-xs'
                          : 'bg-zinc-800 text-zinc-400'
                    )}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Food Items Rectangular Cards Grid */}
            <div className="flex-1 overflow-y-auto pr-1">
              {isLoadingMenu ? (
                <div className="flex items-center justify-center py-20 text-zinc-500 text-sm">
                  Loading menu items...
                </div>
              ) : filteredFoodItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
                  <Utensils className="w-10 h-10 mb-2 stroke-1" />
                  <p className="text-sm font-semibold">No food items found in this category.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                  {filteredFoodItems.map((item) => {
                    const hasVar = Boolean(item.isVariant && item.variants && item.variants.length > 0);
                    const price = getItemPriceForMode(item, selectedOrderMode);
                    const profit = getItemProfitForMode(item, selectedOrderMode);
                    const cartQuantityTotal = cartItems
                      .filter(c => c.foodItemId === item.id)
                      .reduce((sum, c) => sum + c.quantity, 0);

                    return (
                      <div
                        key={item.id}
                        onClick={() => handleAddToCart(item)}
                        className={'relative flex flex-col justify-between p-3 rounded-2xl transition-all duration-200 cursor-pointer group select-none shadow-sm hover:shadow-lg ' + (
                          cartQuantityTotal > 0
                            ? 'bg-zinc-900 border-2 border-yellow-400 shadow-yellow-400/10'
                            : 'bg-zinc-900/40 hover:bg-zinc-900/80 border border-zinc-800/80 hover:border-yellow-400/50'
                        )}
                      >
                        {/* Top: Image & Badge */}
                        <div className="relative w-full h-28 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800/60 mb-2.5">
                          <img
                            src={item.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500'}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                            }}
                          />
                          
                          {/* Veg / Non-veg dot indicator */}
                          <div className="absolute top-2 left-2 bg-zinc-950/90 rounded p-1 shadow">
                            {(item.foodType === 'veg' || !item.foodType) && (
                              <div className="w-3 h-3 border border-emerald-600 flex items-center justify-center rounded-sm bg-emerald-950/20">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              </div>
                            )}
                            {(item.foodType === 'non-veg' || item.foodType === 'nonVeg' as any || item.foodType === 'nonveg' as any) && (
                              <div className="w-3 h-3 border border-rose-600 flex items-center justify-center rounded-sm bg-rose-950/20">
                                <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              </div>
                            )}
                            {(item.foodType === 'egg' || item.foodType === 'EGG' as any) && (
                              <div className="w-3 h-3 border border-amber-500 flex items-center justify-center rounded-sm bg-amber-950/20">
                                <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                              </div>
                            )}
                          </div>

                          {/* In Cart Indicator Badge */}
                          {cartQuantityTotal > 0 && (
                            <div className="absolute top-2 right-2 bg-yellow-400 text-black font-black text-xs px-2 py-0.5 rounded-full shadow-md">
                              {cartQuantityTotal} in bill
                            </div>
                          )}
                        </div>

                        {/* Middle: Title & 2-line Description with 3 dots */}
                        <div className="space-y-1 text-left flex-1 min-w-0">
                          <h4 className="text-sm font-bold text-white group-hover:text-yellow-400 transition truncate">
                            {item.name}
                          </h4>

                          <div className="flex items-start justify-between gap-1 text-xs text-zinc-400">
                            <p className="line-clamp-2 leading-tight text-[11px] text-zinc-400 flex-1">
                              {item.description || 'Freshly prepared specialty.'}
                            </p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailModalItem(item);
                              }}
                              className="p-1 hover:bg-zinc-800 rounded text-zinc-400 hover:text-yellow-400 transition flex-shrink-0 cursor-pointer focus:outline-none"
                              title="View details"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Bottom Row: Price + Profit Badge */}
                        <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-zinc-900">
                          <div>
                            <span className="text-sm font-extrabold text-yellow-400">
                              {hasVar ? 'from ₹' + price : '₹' + price}
                            </span>
                          </div>

                          {profit > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded-md" title="Estimated Profit per item">
                              <TrendingUp className="w-3 h-3 text-emerald-400" />
                              ₹{profit} profit
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>

          {/* ================= RIGHT SIDE: BILL OVERVIEW (NO GST, PROFIT DISPLAYED) ================= */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col bg-zinc-950 border border-zinc-900 rounded-2xl p-4 min-h-0 overflow-hidden shadow-xl">
            
            {/* Header: Option Modes (1+ Mode Selector with Brand Colors) */}
            <div className="space-y-2 pb-3 border-b border-zinc-900">
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                Order Mode / Channel
              </label>
              
              <div className="flex flex-wrap gap-2">
                {deliveryApps.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelectedOrderMode('Offline')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer bg-zinc-200 text-black shadow-md"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Offline</span>
                  </button>
                ) : (
                  deliveryApps.map(app => {
                    const m = app.name.toLowerCase();
                    const isSelected = selectedOrderMode.toLowerCase() === m;

                    let activeClass = 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20';
                    if (m === 'zomato') activeClass = 'bg-[#E23744] text-white shadow-md shadow-red-500/20';
                    else if (m === 'swiggy') activeClass = 'bg-[#FC8019] text-white shadow-md shadow-orange-500/20';
                    else if (m === 'ownly') activeClass = 'bg-[#E91E63] text-white shadow-md shadow-pink-500/20';
                    else if (m === 'offline' || m === 'dine in' || m === 'takeaway') activeClass = 'bg-zinc-200 text-black shadow-md shadow-zinc-400/20';

                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => setSelectedOrderMode(app.name)}
                        className={'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ' + (
                          isSelected
                            ? activeClass
                            : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                        )}
                      >
                        {app.imageUrl ? (
                          <img src={app.imageUrl} alt={app.name} className="w-4 h-4 rounded-full object-cover shrink-0" />
                        ) : (
                          m === 'offline' || m === 'dine in' || m === 'takeaway' ? (
                            <Store className="w-3.5 h-3.5" />
                          ) : (
                            <Bike className="w-3.5 h-3.5" />
                          )
                        )}
                        <span>{app.name}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Customer Details Inputs (Compact) - ONLY FOR OFFLINE */}
            {selectedOrderMode.toLowerCase() === 'offline' && (
              <div className="space-y-2 py-3 border-b border-zinc-900 animate-fade-in">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <input
                      type="text"
                      placeholder="Customer Name (optional)"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full bg-zinc-900/90 border border-zinc-800/90 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400/50"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Phone / Table (optional)"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full bg-zinc-900/90 border border-zinc-800/90 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400/50"
                    />
                  </div>
                </div>

                {/* Extra Offline Fields: Address & Delivery Charges */}
                <div className="space-y-2 pt-1">
                  <div>
                    <input
                      type="text"
                      placeholder="Customer Address (optional)"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      className="w-full bg-zinc-900/90 border border-zinc-800/90 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400/50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                        <span>Delivery (₹)</span>
                        <span className="text-[9px] text-yellow-400 font-semibold">+ To Bill</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0.00"
                        value={deliveryCharge}
                        onChange={(e) => setDeliveryCharge(e.target.value)}
                        className="w-full bg-zinc-900/90 border border-zinc-800/90 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400/50 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                        <span>From Restaurant (₹)</span>
                        <span className="text-[9px] text-rose-400 font-semibold">- Profit</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0.00"
                        value={restaurantDeliveryCharge}
                        onChange={(e) => setRestaurantDeliveryCharge(e.target.value)}
                        className="w-full bg-zinc-900/90 border border-zinc-800/90 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400/50 font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1 min-h-0">
              {cartItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-12 text-zinc-500">
                  <ShoppingBag className="w-12 h-12 mb-2 stroke-1 opacity-50" />
                  <p className="text-xs font-semibold">Your bill cart is empty.</p>
                  <p className="text-[11px] text-zinc-600 mt-1">Click on any food item card on the left to bill.</p>
                </div>
              ) : (
                cartItems.map((c) => (
                  <div
                    key={c.cartId}
                    className="flex items-center justify-between p-2.5 bg-zinc-900/40 border border-zinc-900 rounded-xl gap-2.5"
                  >
                    <img
                      src={c.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500'}
                      alt={c.foodItemName}
                      className="w-10 h-10 rounded-lg object-cover bg-zinc-950 border border-zinc-800 flex-shrink-0"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                      }}
                    />

                    <div className="flex-1 min-w-0">
                      <h5 className="text-xs font-bold text-white truncate">
                        {c.foodItemName}
                      </h5>
                      {c.variantName && (
                        <span className="inline-block text-[10px] text-yellow-400 font-semibold bg-yellow-400/10 px-1.5 py-0.2 rounded border border-yellow-400/20">
                          {c.variantName}
                        </span>
                      )}
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[11px] text-zinc-400 font-medium">
                          ₹{c.unitPrice} each
                        </span>
                        {c.unitProfit > 0 && (
                          <span className="text-[10px] text-emerald-400 font-semibold">
                            (₹{c.unitProfit} profit)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateCartQuantity(c.cartId, -1)}
                        className="p-1 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold text-white px-1 min-w-[14px] text-center">
                        {c.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateCartQuantity(c.cartId, 1)}
                        className="p-1 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-right min-w-[50px]">
                      <span className="text-xs font-extrabold text-white block">
                        ₹{c.totalPrice}
                      </span>
                      {c.totalProfit > 0 && (
                        <span className="text-[10px] font-bold text-zinc-400 block">
                          +₹{c.totalProfit} profit
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveFromCart(c.cartId)}
                      className="p-1 text-zinc-500 hover:text-white transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}

              {/* Selected Packaging Covers Section under Billed Items */}
              {selectedCovers.length > 0 && (
                <div className="pt-2 border-t border-zinc-900/80 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5" />
                      Packaging Covers ({selectedCovers.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenCoverModal}
                      className="text-[10.5px] font-bold text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
                    >
                      + Add More
                    </button>
                  </div>

                  {selectedCovers.map((sc) => (
                    <div
                      key={`cover-${sc.id}`}
                      className="flex items-center justify-between p-2.5 bg-cyan-950/20 border border-cyan-500/30 rounded-xl gap-2.5 animate-fade-in"
                    >
                      {/* Cover Image */}
                      <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-cyan-500/30 overflow-hidden flex items-center justify-center shrink-0">
                        {sc.imageUrl ? (
                          <img
                            src={sc.imageUrl}
                            alt={sc.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-cyan-400" />
                        )}
                      </div>

                      {/* Cover Info */}
                      <div className="flex-1 min-w-0">
                        <h5 className="text-xs font-bold text-white truncate">{sc.name}</h5>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateCoverQuantity(sc.id, -1)}
                          className="p-1 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                          title="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold text-white px-1 min-w-[14px] text-center font-mono">
                          {sc.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateCoverQuantity(sc.id, 1)}
                          className="p-1 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                          title="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Total Cost Display */}
                      <div className="text-right min-w-[50px]">
                        <span className="text-xs font-extrabold text-cyan-400 font-mono block">
                          ₹{((sc.pricePerPiece || 0) * sc.quantity).toFixed(2)}
                        </span>
                        <span className="text-[9px] text-zinc-500 block">deducted</span>
                      </div>

                      {/* Delete / Remove Cover */}
                      <button
                        type="button"
                        onClick={() => handleRemoveCoverById(sc.id)}
                        className="p-1 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                        title="Remove Cover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bill Summary & Profit Card (NO GST) */}
            <div className="pt-3 border-t border-zinc-900 space-y-2.5 bg-zinc-950">
              <div className="flex justify-between items-center p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs">
                <span className="font-bold text-zinc-300 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-yellow-400" />
                  Estimated Order Profit:
                </span>
                <span className="text-sm font-black text-white font-mono">
                  ₹{totalCartProfit}
                </span>
              </div>

              {numericDeliveryCharge > 0 && (
                <div className="flex justify-between items-center text-xs text-zinc-300">
                  <span className="text-zinc-400">Customer Delivery Charges:</span>
                  <span className="font-mono text-yellow-400 font-bold">+₹{numericDeliveryCharge}</span>
                </div>
              )}

              {numericRestaurantDeliveryCharge > 0 && (
                <div className="flex justify-between items-center text-xs text-zinc-400">
                  <span>From Restaurant Side (Delivery):</span>
                  <span className="font-mono font-bold">-₹{numericRestaurantDeliveryCharge}</span>
                </div>
              )}

              {totalCoverCost > 0 && (
                <div className="flex justify-between items-center text-xs text-cyan-400">
                  <span className="flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    Packaging Covers ({selectedCovers.reduce((s, c) => s + c.quantity, 0)} pcs):
                  </span>
                  <span className="font-mono font-bold">-₹{totalCoverCost.toFixed(2)} (profit)</span>
                </div>
              )}

              <div className="flex justify-between items-center text-sm font-extrabold text-white pt-1">
                <span>Grand Total:</span>
                <span className="text-xl text-yellow-400 font-extrabold font-mono">₹{grandTotal}</span>
              </div>

              {/* Add Cover Selection Checkbox */}
              {availableCovers.length > 0 && (
                <div className={`p-2.5 rounded-xl border ${
                  isLight ? 'bg-zinc-50 border-zinc-200 shadow-xs' : 'bg-zinc-900/80 border-zinc-800'
                }`}>
                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedCovers.length > 0}
                        onChange={handleToggleCoverCheckbox}
                        className={`w-4 h-4 rounded cursor-pointer transition ${
                          isLight
                            ? 'bg-white border-2 border-zinc-400 text-black accent-black focus:ring-zinc-400'
                            : 'w-4 h-4 rounded text-cyan-400 bg-zinc-800 border-zinc-700 focus:ring-cyan-400/40 cursor-pointer accent-cyan-400'
                        }`}
                      />
                      <span className={`text-xs font-bold flex items-center gap-1.5 ${
                        isLight ? 'text-black' : 'text-zinc-200'
                      }`}>
                        <Package className={`w-3.5 h-3.5 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`} />
                        <span>Add Cover</span>
                        {selectedCovers.length > 0 && (
                          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold font-mono ${
                            isLight
                              ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                              : 'bg-cyan-500/20 text-cyan-300'
                          }`}>
                            {selectedCovers.reduce((s, c) => s + c.quantity, 0)}
                          </span>
                        )}
                      </span>
                    </div>
                    {selectedCovers.length > 0 ? (
                      <button
                        type="button"
                        onClick={handleOpenCoverModal}
                        className={`text-[11px] font-extrabold underline cursor-pointer ${
                          isLight ? 'text-black hover:text-zinc-700' : 'text-cyan-400 hover:text-cyan-300'
                        }`}
                      >
                        + Manage Covers
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleOpenCoverModal}
                        className={`text-[11px] font-extrabold underline cursor-pointer ${
                          isLight ? 'text-black hover:text-zinc-700' : 'text-amber-400 hover:text-amber-300'
                        }`}
                      >
                        Select Cover &rarr;
                      </button>
                    )}
                  </label>
                </div>
              )}

              <button
                type="button"
                disabled={cartItems.length === 0 || isSubmittingOrder}
                onClick={handleProceedOrder}
                className="w-full py-3 bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-extrabold rounded-xl text-sm transition shadow-lg shadow-yellow-400/20 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99]"
              >
                {isSubmittingOrder ? (
                  <span>Placing Order...</span>
                ) : (
                  <span>Proceed & Place Order</span>
                )}
              </button>
            </div>

          </div>

        </div>
      </div>
  );

  const renderDesktopDashboard = () => (
    <>
      {!isLoadingOrders && orders.length === 0 ? (
        <div className="relative border border-dashed border-zinc-800/80 rounded-2xl p-16 flex flex-col items-center justify-center text-center bg-zinc-950/20 min-h-[450px]">
          <div className="w-20 h-20 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-center text-yellow-400 mb-5 shadow-2xl">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">
            No Orders Yet
          </h3>
          <p className="text-xs text-zinc-400 max-w-sm leading-relaxed mb-6">
            There are currently no active or previous orders. Click the button below to start creating your first order.
          </p>
          <button
            onClick={() => setIsCreatingOrder(true)}
            className="px-6 py-3.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-xl text-sm transition shadow-lg shadow-yellow-400/30 flex items-center gap-2 cursor-pointer hover:scale-105 active:scale-95"
          >
            <Plus className="w-5 h-5 stroke-[3]" />
            Add Order
          </button>
        </div>
      ) : (
        /* Orders Containers Grid */
        <div className="space-y-5">
          {/* Dynamic Platform Summary Cards */}
          {deliveryApps.length > 0 && (
            <>
              {/* Desktop Platform Summary Cards (Intact) */}
              <div className="hidden lg:grid lg:grid-cols-4 gap-3.5">
                {deliveryApps.map((app, appIdx) => {
                  const platformOrders = orders.filter(
                    (o) => o.orderMode.toLowerCase() === app.name.toLowerCase()
                  );
                  const orderCount = platformOrders.length;
                  const totalSales = platformOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
                  const totalPayout = platformOrders.reduce((sum, o) => {
                    const b = getOrderCostBreakdown(o);
                    return sum + b.netPayout;
                  }, 0);
                  const totalProfit = platformOrders.reduce((sum, o) => {
                    const b = getOrderCostBreakdown(o);
                    return sum + b.netProfit;
                  }, 0);
                  const isSelected = selectedChannelFilter.toLowerCase() === app.name.toLowerCase();

                  return (
                    <div
                      key={`${app.id || app.name}-${animKey}`}
                      style={{ animationDelay: `${appIdx * 70}ms` }}
                      onClick={() => setSelectedChannelFilter(isSelected ? 'ALL' : app.name)}
                      className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer shadow-sm flex flex-col justify-between space-y-3 animate-orders-cascade ${
                        isSelected
                          ? 'bg-zinc-900/90 border-yellow-400 shadow-md shadow-yellow-400/10 scale-[1.02]'
                          : 'bg-zinc-950/80 hover:bg-zinc-900/60 border-zinc-900 hover:border-zinc-700/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>{getModeBadge(app.name)}</div>
                        <span className="text-xs font-bold text-zinc-400 bg-zinc-900 px-2.5 py-1 rounded-xl border border-zinc-800">
                          {orderCount} {orderCount === 1 ? 'Order' : 'Orders'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-zinc-900/80 text-left">
                        <div>
                          <span className="text-[10px] text-zinc-400 uppercase block font-semibold tracking-wider truncate">Total Sales</span>
                          <span className={`text-sm sm:text-base font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block stats-total-sales`}>₹{Math.round(totalSales * 100) / 100}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-zinc-400 uppercase block font-semibold tracking-wider truncate">Total Payout</span>
                          <span className={`text-sm sm:text-base font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block stats-total-payout`}>₹{Math.round(totalPayout * 100) / 100}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-zinc-400 uppercase block font-semibold tracking-wider truncate">Total Profit</span>
                          <span className={`text-sm sm:text-base font-black ${isLight ? 'text-emerald-700' : 'text-white'} font-mono tracking-tight block stats-total-profit`}>
                            ₹{Math.round(totalProfit * 100) / 100}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile / Tablet Platform Summary Cards (Horizontal scroll, platform image + name + profit/sales/payout toggle on tap) */}
              <div className="flex lg:hidden overflow-x-auto gap-3 pb-2 no-scrollbar select-none">
                {deliveryApps.map((app, appIdx) => {
                  const platformOrders = orders.filter(
                    (o) => o.orderMode.toLowerCase() === app.name.toLowerCase()
                  );
                  const orderCount = platformOrders.length;
                  const totalSales = platformOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
                  const totalPayout = platformOrders.reduce((sum, o) => {
                    const b = getOrderCostBreakdown(o);
                    return sum + b.netPayout;
                  }, 0);
                  const totalProfit = platformOrders.reduce((sum, o) => {
                    const b = getOrderCostBreakdown(o);
                    return sum + b.netProfit;
                  }, 0);
                  const isSelected = selectedChannelFilter.toLowerCase() === app.name.toLowerCase();
                  const currentMetric = mobileCardMetric[app.name] || 'profit';

                  return (
                    <div
                      key={`tab-platform-${app.id}-${animKey}`}
                      style={{ animationDelay: `${appIdx * 70}ms` }}
                      onClick={() => handleMobileCardClick(app.name)}
                      className={`min-w-[175px] max-w-[210px] flex-shrink-0 p-3 rounded-2xl border transition-all duration-200 cursor-pointer shadow-sm flex flex-col justify-between space-y-2.5 active:scale-95 animate-orders-cascade ${
                        isSelected
                          ? 'bg-zinc-900 border-yellow-400 shadow-md shadow-yellow-400/10'
                          : 'bg-zinc-950 border-zinc-900 hover:border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {app.imageUrl ? (
                            <img
                              src={app.imageUrl}
                              alt={app.name}
                              className="w-7 h-7 rounded-lg object-contain bg-zinc-900 border border-zinc-800 p-0.5 flex-shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-lg bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center flex-shrink-0">
                              <Bike className="w-4 h-4 text-yellow-400" />
                            </div>
                          )}
                          <span className="text-xs font-bold text-white truncate">{app.name}</span>
                        </div>
                        <span className="text-[10px] font-bold text-zinc-400 bg-zinc-900/90 px-1.5 py-0.5 rounded-lg border border-zinc-800 flex-shrink-0">
                          {orderCount}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-zinc-900/80">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400 block">
                            {currentMetric === 'profit' ? 'Total Profit' : currentMetric === 'revenue' ? 'Total Revenue' : 'Total Payout'}
                          </span>
                          {isSelected && (
                            <span className="text-[9px] text-zinc-500 font-medium">
                              {currentMetric === 'profit' ? '1/3' : currentMetric === 'revenue' ? '2/3' : '3/3'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5">
                          {currentMetric === 'profit' && (
                            <span className={`text-base font-black ${isLight ? 'text-emerald-700' : 'text-white'} font-mono tracking-tight block stats-total-profit`}>
                              ₹{Math.round(totalProfit * 100) / 100}
                            </span>
                          )}
                          {currentMetric === 'revenue' && (
                            <span className={`text-base font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block stats-total-sales`}>
                              ₹{Math.round(totalSales * 100) / 100}
                            </span>
                          )}
                          {currentMetric === 'payout' && (
                            <span className={`text-base font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block stats-total-payout`}>
                              ₹{Math.round(totalPayout * 100) / 100}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Top Filter Bar: Channel Dropdown + Date Range Picker + Apply Button + Add Order Button (Desktop Only) */}
          <div 
            key={`desktop-filter-bar-${animKey}`}
            style={{ animationDelay: `${deliveryApps.length * 70}ms` }}
            className="hidden lg:flex flex-wrap items-center gap-3 bg-zinc-950/80 p-3.5 rounded-2xl border border-zinc-900 shadow-sm animate-orders-cascade"
          >
            {/* Channel / Platform Dropdown */}
            <div className="relative">
              <select
                value={selectedChannelFilter}
                onChange={(e) => setSelectedChannelFilter(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 hover:border-yellow-400/40 text-white font-bold text-xs rounded-xl pl-3.5 pr-8 py-2.5 focus:outline-none focus:border-yellow-400 cursor-pointer shadow-sm transition appearance-none"
              >
                <option value="ALL">All Platforms ({filteredOrders.length} Orders)</option>
                {deliveryApps.map(app => (
                  <option key={app.id} value={app.name}>{app.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 w-3.5 h-3.5" />
            </div>

            {/* Date Range Picker */}
            <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" />
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase font-bold text-zinc-500">From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="bg-transparent text-white font-semibold text-xs focus:outline-none cursor-pointer"
                />
              </div>
              <span className="text-zinc-600 font-bold px-0.5">→</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase font-bold text-zinc-500">To</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="bg-transparent text-white font-semibold text-xs focus:outline-none cursor-pointer"
                />
              </div>
            </div>

            {/* Apply Date Filter Button */}
            <button
              type="button"
              onClick={handleApplyDateFilter}
              className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-yellow-400/50 text-zinc-200 hover:text-white font-semibold rounded-xl text-xs transition shadow-sm active:scale-95 cursor-pointer"
            >
              Apply
            </button>

            {/* Reset to Today Button (if applied date differs from today) */}
            {(appliedFromDate !== todayStr || appliedToDate !== todayStr || fromDate !== todayStr || toDate !== todayStr) && (
              <button
                type="button"
                onClick={handleResetToToday}
                className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Today
              </button>
            )}

            {/* Divider */}
            <div className="h-6 w-px bg-zinc-800 mx-1 hidden sm:block" />

            {/* Add Order Button — desktop only (mobile uses floating round button) */}
            <button
              onClick={() => setIsCreatingOrder(true)}
              className="hidden lg:flex px-5 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-xl text-xs transition items-center gap-1.5 shadow-md shadow-yellow-400/20 hover:scale-105 active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              Add Order
            </button>
          </div>

          {/* Orders Container List (Click Card to View Details) */}
          {isLoadingOrders ? (
            <div className="py-20 text-center text-zinc-500 text-sm">
              Loading orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-16 text-center text-zinc-500 text-sm bg-zinc-950/40 border border-dashed border-zinc-900 rounded-2xl">
              No orders found for the selected date range.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredOrders.map((order, orderIdx) => {
                const breakdown = getOrderCostBreakdown(order);

                return (
                  <div
                    key={`${order.id}-${animKey}`}
                    style={{ animationDelay: `${(deliveryApps.length + 1 + Math.min(orderIdx, 15)) * 65}ms` }}
                    onClick={() => {
                      openReceiptOrder(order);
                    }}
                    className="bg-zinc-950/95 hover:bg-zinc-950 border border-zinc-900 hover:border-yellow-400/50 rounded-2xl p-4 sm:p-5 space-y-3.5 sm:space-y-4 shadow-md transition-all duration-200 hover:shadow-xl flex flex-col justify-between cursor-pointer group active:scale-[0.99] animate-orders-cascade"
                    title="Click card to view complete order details"
                  >
                    {/* Top Row: Platform Badge + Captured Time */}
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-900">
                      <div>
                        {getModeBadge(order.orderMode)}
                      </div>
                      
                      {/* Captured Time Display */}
                      <div className="flex items-center gap-1.5 text-xs text-zinc-200 font-semibold bg-zinc-900/90 px-3 py-1.5 rounded-xl border border-zinc-800 shadow-inner">
                        <Clock className="w-4 h-4 text-yellow-400" />
                        <span>{formatOrderTime(order.createdAt)}</span>
                      </div>
                    </div>

                    {/* Customer Info (Clean Text without Icons) - ONLY FOR OFFLINE */}
                    {order.orderMode.toLowerCase() === 'offline' && (order.customerName || order.customerPhone || order.customerAddress) && (
                      <div className="text-xs text-zinc-300 bg-zinc-900/50 px-3.5 py-2.5 rounded-xl border border-zinc-900 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white truncate max-w-[160px]">
                            {order.customerName || 'Customer'}
                          </span>
                          {order.customerPhone && (
                            <span className="text-zinc-400 font-mono text-xs">
                              {order.customerPhone}
                            </span>
                          )}
                        </div>
                        {order.customerAddress && (
                          <div className="text-[11px] text-zinc-400 leading-tight">
                            <span className="text-zinc-500 font-semibold">Address: </span>
                            <span>{order.customerAddress}</span>
                          </div>
                        )}
                        {((order.deliveryCharge && order.deliveryCharge > 0) || (order.restaurantDeliveryCharge && order.restaurantDeliveryCharge > 0)) && (
                          <div className="flex items-center gap-2 pt-0.5 text-[10px]">
                            {order.deliveryCharge && order.deliveryCharge > 0 ? (
                              <span className="text-zinc-300 font-medium bg-zinc-800/80 px-2 py-0.5 rounded border border-zinc-700/60">
                                +₹{order.deliveryCharge} Delivery
                              </span>
                            ) : null}
                            {order.restaurantDeliveryCharge && order.restaurantDeliveryCharge > 0 ? (
                              <span className="text-zinc-400 font-medium bg-zinc-800/80 px-2 py-0.5 rounded border border-zinc-700/60">
                                -₹{order.restaurantDeliveryCharge} Restaurant
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Ordered Items List: Clean Image Thumbnail, Quantity, Name, and Selling Price */}
                    <div className="space-y-2 py-0.5 flex-1">
                      <span className="text-xs font-bold text-zinc-400 tracking-wide block">
                        Ordered Items ({order.items?.length || 0})
                      </span>
                      <div className="space-y-2">
                        {order.items?.slice(0, 3).map((it, idx) => {
                          const itemImg = getOrderItemImage(it);

                          return (
                            <div
                              key={idx}
                              className="flex items-center gap-3 p-2.5 bg-zinc-900/40 group-hover:bg-zinc-900/70 rounded-xl border border-zinc-900 transition"
                            >
                              {/* Food Item Image Thumbnail */}
                              <div className="w-11 h-11 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 shrink-0 relative flex items-center justify-center">
                                <img
                                  src={itemImg}
                                  alt={it.foodItemName}
                                  className="w-full h-full object-cover rounded-xl"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                                  }}
                                />
                              </div>

                              {/* Item Details: Quantity, Name, and Variant */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-baseline gap-1.5">
                                  <span className="font-black text-yellow-400 text-sm shrink-0">{it.quantity}x</span>
                                  <span className="text-zinc-100 font-bold text-sm truncate block">
                                    {it.foodItemName}
                                  </span>
                                </div>
                                {it.variantName && (
                                  <span className="text-zinc-400 text-xs font-normal block truncate mt-0.5">
                                    ({it.variantName})
                                  </span>
                                )}
                              </div>

                              {/* Item Price */}
                              <span className="font-extrabold text-white font-mono text-sm shrink-0">
                                ₹{it.totalPrice}
                              </span>
                            </div>
                          );
                        })}
                        {(order.items?.length || 0) > 3 && (
                          <div className="text-xs text-zinc-500 font-semibold px-3 py-1.5 bg-zinc-900/30 rounded-xl border border-zinc-900 border-dashed text-center">
                            +{(order.items?.length || 0) - 3} more item{(order.items?.length || 0) - 3 > 1 ? 's' : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer: Total Bill + Payout + Your Profit in EXACT SAME FONT SIZE */}
                    <div className="pt-3.5 border-t border-zinc-900 space-y-3.5">
                      <div className="grid grid-cols-3 gap-2 items-center">
                        <div>
                          <span className="text-[11px] text-zinc-400 uppercase block font-semibold tracking-wider">Total Bill</span>
                          <span className={`text-xl font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block order-total-bill`}>
                            ₹{order.totalAmount}
                          </span>
                        </div>

                        <div className="text-center">
                          <span className="text-[11px] text-zinc-400 uppercase block font-semibold tracking-wider">Payout</span>
                          <span className={`text-xl font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block order-payout`}>
                            ₹{breakdown.netPayout}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] text-zinc-400 uppercase block font-semibold tracking-wider">Your Profit</span>
                          <span className={`text-xl font-black ${isLight ? 'text-emerald-700' : 'text-white'} font-mono tracking-tight block order-profit`}>
                            ₹{breakdown.netProfit}
                          </span>
                        </div>
                      </div>

                      {/* Balanced Action Row — View Details gets flex-1, delete triggers delete confirmation modal */}
                      <div className="flex items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openReceiptOrder(order);
                          }}
                          className="flex-1 py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-yellow-400/40 text-zinc-200 hover:text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                        >
                          <Eye className="w-4 h-4 text-yellow-400" />
                          View Details
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditDateTime(order);
                          }}
                          className="w-10 h-10 flex items-center justify-center bg-zinc-900 hover:bg-yellow-400/10 hover:border-yellow-400/40 text-zinc-400 hover:text-yellow-400 rounded-xl transition cursor-pointer border border-zinc-800 hover:border-zinc-700 shrink-0"
                          title="Edit Date & Time"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDeleteOrder(order);
                          }}
                          className="w-10 h-10 flex items-center justify-center bg-zinc-900 hover:bg-rose-950/40 hover:border-rose-500/40 text-zinc-400 hover:text-rose-400 rounded-xl transition cursor-pointer border border-zinc-800 hover:border-zinc-700 shrink-0"
                          title="Delete Order"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );


  const renderMobilePOS = () => (
    <div className="flex flex-col w-full min-h-screen px-3 pt-2 pb-36 space-y-3 bg-black">
      {/* 1. Horizontal Category Scrolling Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-1 no-scrollbar select-none w-full">
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1 ${
            selectedCategory === 'ALL'
              ? 'bg-yellow-400 text-black font-bold shadow-sm shadow-yellow-400/20'
              : isLight
                ? 'bg-zinc-100 text-zinc-700 hover:text-black border border-zinc-200'
                : 'bg-[#141416] text-zinc-400 hover:text-white border border-zinc-800/80'
          }`}
        >
          <span>All</span>
        </button>

        {categories.map((cat) => {
          const count = foodItems.filter(
            item =>
              (item.categoryIds && item.categoryIds.includes(cat.id)) ||
              (item.categories && item.categories.some(c => c.id === cat.id))
          ).length;
          const isSelected = selectedCategory === cat.id;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-yellow-400 text-black font-bold shadow-sm shadow-yellow-400/20'
                  : isLight
                    ? 'bg-zinc-100 text-zinc-700 hover:text-black border border-zinc-200'
                    : 'bg-[#141416] text-zinc-400 hover:text-white border border-zinc-800/80'
              }`}
            >
              <span>{cat.name}</span>
              <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-bold ${
                isSelected
                  ? 'bg-black/15 text-black'
                  : isLight
                    ? 'bg-white text-zinc-800 border border-zinc-300 shadow-xs'
                    : 'bg-[#222226] text-zinc-400'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2. Food Item Cards (Vertical List) */}
      <div className="space-y-2.5">
        {isLoadingMenu ? (
          <div className="flex flex-col items-center justify-center py-16 text-zinc-500 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-yellow-400" />
            <span className="text-xs font-medium">Loading menu items...</span>
          </div>
        ) : filteredFoodItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-zinc-500 text-center px-4">
            <Utensils className="w-8 h-8 mb-2 stroke-1 opacity-50" />
            <p className="text-xs font-medium">No food items found.</p>
          </div>
        ) : (
          filteredFoodItems.map((item) => {
            const price = getItemPriceForMode(item, selectedOrderMode);
            const profit = getItemProfitForMode(item, selectedOrderMode);
            const cartQuantityTotal = cartItems
              .filter(c => c.foodItemId === item.id)
              .reduce((sum, c) => sum + c.quantity, 0);

            return (
              <div
                key={item.id}
                className={`flex items-center justify-between p-2.5 rounded-2xl bg-[#121214] transition-all select-none gap-3 ${
                  cartQuantityTotal > 0
                    ? 'border border-yellow-400 shadow-sm shadow-yellow-400/10'
                    : 'border border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                {/* Food Image */}
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800/60 shrink-0">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-600 bg-zinc-900">
                      <Utensils className="w-5 h-5" />
                    </div>
                  )}
                </div>

                {/* Info: Title, Price, Profit */}
                <div className="flex-1 min-w-0 pr-1">
                  <h4 className="text-white font-medium text-xs sm:text-sm leading-snug truncate">
                    {item.name}
                  </h4>
                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="text-yellow-400 font-bold text-sm sm:text-base font-mono">
                      ₹{price}
                    </span>
                    {profit > 0 && (
                      <span className="text-emerald-400 font-medium text-[11px] font-mono">
                        (₹{profit} profit)
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Action: Plus button or Stepper */}
                <div className="shrink-0">
                  {cartQuantityTotal > 0 ? (
                    <div className="bg-yellow-400 text-black font-bold rounded-xl px-2 py-1 flex items-center gap-2 shadow-sm">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const target = cartItems.find(c => c.foodItemId === item.id);
                          if (target) handleUpdateCartQuantity(target.cartId, -1);
                        }}
                        className="p-0.5 hover:bg-black/10 active:scale-90 rounded transition cursor-pointer"
                        title="Decrease"
                      >
                        <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <span className="font-extrabold text-xs min-w-[14px] text-center select-none font-mono">
                        {cartQuantityTotal}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const target = cartItems.find(c => c.foodItemId === item.id);
                          if (target) {
                            handleUpdateCartQuantity(target.cartId, 1);
                          } else {
                            handleAddToCart(item);
                          }
                        }}
                        className="p-0.5 hover:bg-black/10 active:scale-90 rounded transition cursor-pointer"
                        title="Increase"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAddToCart(item)}
                      className="w-9 h-9 rounded-xl bg-yellow-400 hover:bg-yellow-300 active:scale-90 text-black flex items-center justify-center font-bold shadow-md shadow-yellow-400/20 transition-transform cursor-pointer"
                      title="Add to Bill"
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 3. Bottom Sticky Bar: Search & Filter (and Cart Summary if active) */}
      <div id="mobile-bottom-search-container" className="fixed bottom-0 left-0 right-0 z-40 bg-black/95 backdrop-blur-md border-t border-zinc-900/80 px-3.5 pt-2 pb-3 space-y-2 shadow-2xl">
        {/* Live Search Suggestions (on top of search section only while typing / focused) */}
        {menuSearchQuery.trim() && isMobileSearchFocused && (
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              isInteractingWithSuggestions.current = true;
            }}
            onMouseUp={() => {
              setTimeout(() => {
                isInteractingWithSuggestions.current = false;
              }, 150);
            }}
            onTouchStart={() => {
              isInteractingWithSuggestions.current = true;
            }}
            onTouchEnd={() => {
              setTimeout(() => {
                isInteractingWithSuggestions.current = false;
              }, 150);
            }}
            className="max-h-60 overflow-y-auto no-scrollbar bg-[#141417] border border-zinc-800 rounded-2xl p-2.5 shadow-2xl space-y-1.5 animate-in fade-in slide-in-from-bottom-2"
          >
            <div className="flex items-center justify-between px-1.5 py-1 border-b border-zinc-800/80">
              <span className="text-[11px] font-bold text-zinc-400">
                Matching items ({searchMatchingItems.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setMenuSearchQuery('');
                  setIsMobileSearchFocused(false);
                }}
                className="text-[11px] font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1 cursor-pointer"
              >
                Clear
              </button>
            </div>
            {searchMatchingItems.length === 0 ? (
              <div className="py-4 text-center text-xs text-zinc-500">
                No items match "{menuSearchQuery}"
              </div>
            ) : (
              searchMatchingItems.map((item) => {
                const price = getItemPriceForMode(item, selectedOrderMode);
                const profit = getItemProfitForMode(item, selectedOrderMode);
                const cartQuantityTotal = cartItems
                  .filter(c => c.foodItemId === item.id)
                  .reduce((sum, c) => sum + c.quantity, 0);

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/80 border border-zinc-800/70 hover:border-zinc-700 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0 flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <Utensils className="w-4 h-4 text-zinc-600" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-yellow-400 font-bold text-xs font-mono">₹{price}</span>
                          {profit > 0 && (
                            <span className="text-emerald-400 text-[10px] font-mono">(₹{profit} profit)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {cartQuantityTotal > 0 ? (
                        <div className="bg-yellow-400 text-black font-bold rounded-lg px-2 py-0.5 flex items-center gap-1.5 shadow-sm text-xs">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const target = cartItems.find(c => c.foodItemId === item.id);
                              if (target) handleUpdateCartQuantity(target.cartId, -1);
                            }}
                            className="p-0.5 hover:bg-black/10 active:scale-90 rounded transition cursor-pointer"
                          >
                            <Minus className="w-3 h-3 stroke-[2.5]" />
                          </button>
                          <span className="font-extrabold text-xs min-w-[12px] text-center font-mono">
                            {cartQuantityTotal}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const target = cartItems.find(c => c.foodItemId === item.id);
                              if (target) {
                                handleUpdateCartQuantity(target.cartId, 1);
                              } else {
                                handleAddToCart(item);
                              }
                            }}
                            className="p-0.5 hover:bg-black/10 active:scale-90 rounded transition cursor-pointer"
                          >
                            <Plus className="w-3 h-3 stroke-[2.5]" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddToCart(item)}
                          className="w-8 h-8 rounded-lg bg-yellow-400 hover:bg-yellow-300 active:scale-90 text-black flex items-center justify-center font-bold shadow transition cursor-pointer"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="flex items-center gap-2">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setIsMobileSearchFocused(false);
              const input = document.getElementById('mobile-food-search');
              if (input) input.blur();
            }}
            autoComplete="off"
            className="relative flex-1"
          >
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              name="food-search-query-mobile"
              id="mobile-food-search"
              role="searchbox"
              aria-label="Search food items"
              placeholder="Search food items..."
              value={menuSearchQuery}
              onFocus={() => setIsMobileSearchFocused(true)}
              onBlur={() => {
                if (isInteractingWithSuggestions.current) return;
                setTimeout(() => {
                  if (!isInteractingWithSuggestions.current) {
                    setIsMobileSearchFocused(false);
                  }
                }, 150);
              }}
              onChange={(e) => {
                setMenuSearchQuery(e.target.value);
                setIsMobileSearchFocused(true);
              }}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-form-type="other"
              data-lpignore="true"
              data-1p-ignore="true"
              className="w-full h-11 bg-[#121214] border border-zinc-800/90 text-white rounded-2xl pl-10 pr-9 text-xs sm:text-sm placeholder:text-zinc-500 focus:outline-none focus:border-yellow-400/60 transition-all"
            />
            {menuSearchQuery && (
              <button
                type="button"
                onClick={() => {
                  setMenuSearchQuery('');
                  setIsMobileSearchFocused(false);
                }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer p-0.5"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={openMobileFilter}
            className={`w-11 h-11 rounded-2xl bg-[#121214] border flex items-center justify-center shrink-0 cursor-pointer transition-colors active:scale-95 ${
              foodTypeFilter !== 'ALL' || priceSortOrder !== 'none'
                ? 'border-yellow-400 text-yellow-400 shadow-sm shadow-yellow-400/20'
                : 'border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700'
            }`}
            title="Filter & Options"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Cart Summary Bar */}
        {cartItems.length > 0 && !isMobileCartOpen && (
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 shrink-0">
                <ShoppingBag className="w-3.5 h-3.5 stroke-[2]" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xs sm:text-sm font-bold text-white font-mono">
                    ₹{grandTotal}
                  </span>
                  {totalCartProfit > 0 && (
                    <span className="text-[10.5px] font-semibold text-emerald-400 font-mono">
                      (₹{totalCartProfit} profit)
                    </span>
                  )}
                </div>
                <span className="text-[10.5px] text-zinc-400 font-medium">
                  {totalCartQuantity} {totalCartQuantity === 1 ? 'item' : 'items'} in bill
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={openMobileCart}
              className="px-4 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-extrabold rounded-xl text-xs flex items-center gap-1 shadow-md shadow-yellow-400/20 active:scale-95 transition-transform cursor-pointer shrink-0"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>
    </div>
  );



  const renderMobileHistory = () => (
    <div className="space-y-4 px-3.5 pt-3 pb-24 bg-black min-h-screen">
      {/* 1. Mobile Platform Summary Cards in Horizontal Scroll (Profit -> Revenue -> Payout -> Unfiltered) */}
      {platformSummaryList.length > 0 && (
        <div className="flex overflow-x-auto gap-3 pb-1 no-scrollbar select-none">
          {platformSummaryList.map((app, appIdx) => {
            const platformOrders = orders.filter(
              (o) => o.orderMode.toLowerCase() === app.name.toLowerCase()
            );
            const orderCount = platformOrders.length;
            const totalSales = platformOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
            const totalPayout = platformOrders.reduce((sum, o) => {
              const b = getOrderCostBreakdown(o);
              return sum + b.netPayout;
            }, 0);
            const totalProfit = platformOrders.reduce((sum, o) => {
              const b = getOrderCostBreakdown(o);
              return sum + b.netProfit;
            }, 0);
            const isSelected = selectedChannelFilter.toLowerCase() === app.name.toLowerCase();
            const currentMetric = mobileCardMetric[app.name] || 'profit';

            return (
              <div
                key={`mob-platform-${app.id || app.name}-${animKey}`}
                style={{ animationDelay: `${appIdx * 70}ms` }}
                onClick={() => handleMobileCardClick(app.name)}
                className={`min-w-[155px] flex-1 p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer shadow-sm flex flex-col justify-between space-y-3 active:scale-95 animate-orders-cascade ${
                  isSelected
                    ? 'bg-zinc-900 border-yellow-400 shadow-md shadow-yellow-400/20'
                    : 'bg-[#121214] border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {renderPlatformIcon(app.name, app.imageUrl, 'w-6 h-6')}
                    <span className="text-xs font-bold text-white truncate">{app.name}</span>
                  </div>
                  <span className="text-[10px] font-bold text-zinc-400 bg-[#1f1f23] px-2 py-0.5 rounded-lg border border-zinc-800/60 shrink-0">
                    {orderCount}
                  </span>
                </div>

                <div className="pt-2 border-t border-zinc-800/60">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400 block">
                      {currentMetric === 'profit' ? 'TOTAL PROFIT' : currentMetric === 'revenue' ? 'TOTAL REVENUE' : 'TOTAL PAYOUT'}
                    </span>
                    {isSelected && (
                      <span className="text-[9px] text-zinc-500 font-medium">
                        {currentMetric === 'profit' ? '1/3' : currentMetric === 'revenue' ? '2/3' : '3/3'}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5">
                    {currentMetric === 'profit' && (
                      <span className={`text-base sm:text-lg font-black ${isLight ? 'text-emerald-700' : 'text-white'} font-mono tracking-tight block stats-total-profit`}>
                        ₹{Math.round(totalProfit * 100) / 100}
                      </span>
                    )}
                    {currentMetric === 'revenue' && (
                      <span className={`text-base sm:text-lg font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block stats-total-sales`}>
                        ₹{Math.round(totalSales * 100) / 100}
                      </span>
                    )}
                    {currentMetric === 'payout' && (
                      <span className={`text-base sm:text-lg font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block stats-total-payout`}>
                        ₹{Math.round(totalPayout * 100) / 100}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. Platform Channel Dropdown & Filter Options Row */}
      <div 
        key={`mob-filter-row-${animKey}`}
        style={{ animationDelay: `${platformSummaryList.length * 70}ms` }}
        className="flex items-center gap-2 animate-orders-cascade"
      >
        <div className="relative flex-1">
          <select
            value={selectedChannelFilter}
            onChange={(e) => setSelectedChannelFilter(e.target.value)}
            className="w-full bg-[#121214] border border-zinc-800/80 text-white font-bold text-xs rounded-xl pl-3.5 pr-8 py-2.5 appearance-none focus:outline-none focus:border-zinc-700 cursor-pointer"
          >
            <option value="ALL">All Platforms ({filteredOrders.length})</option>
            {platformSummaryList.map(app => {
              const count = orders.filter(o => o.orderMode.toLowerCase() === app.name.toLowerCase()).length;
              return <option key={app.id || app.name} value={app.name}>{app.name} ({count})</option>;
            })}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 w-3.5 h-3.5" />
        </div>

        <button
          type="button"
          onClick={() => setIsMobileFilterOpen(true)}
          className="w-10 h-10 bg-[#121214] border border-zinc-800/80 rounded-xl flex items-center justify-center text-zinc-300 hover:text-white shrink-0 active:scale-95 transition-transform cursor-pointer"
          title="Date Range & Filters"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* 3. Orders List Cards */}
      {isLoadingOrders ? (
        <div className="py-20 text-center text-zinc-500 text-sm">
          Loading orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-16 text-center text-zinc-500 text-sm bg-zinc-950/40 border border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center p-6 space-y-3">
          <ShoppingBag className="w-10 h-10 text-zinc-600 stroke-1" />
          <p className="text-xs font-semibold text-zinc-400">No orders found.</p>
          <button
            type="button"
            onClick={openMobileCreateOrder}
            className="px-4 py-2 bg-yellow-400 text-black font-extrabold text-xs rounded-xl shadow cursor-pointer active:scale-95"
          >
            Create New Order
          </button>
        </div>
      ) : (
        <div className="space-y-3 pb-20">
          {filteredOrders.map((order, orderIdx) => {
            const breakdown = getOrderCostBreakdown(order);
            const matchedApp = platformSummaryList.find(a => a.name.toLowerCase() === order.orderMode.toLowerCase());
            const platformImg = matchedApp?.imageUrl || (order.orderMode.toLowerCase() === 'offline' ? '/logo.png' : '');

            return (
              <div
                key={`mob-order-${order.id}-${animKey}`}
                style={{ animationDelay: `${(platformSummaryList.length + 1 + Math.min(orderIdx, 15)) * 65}ms` }}
                className="bg-[#121214] border border-zinc-800/80 rounded-2xl p-4 space-y-3 shadow-md animate-orders-cascade"
              >
                {/* Top Bar: Channel Badge + Time */}
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800/70">
                  <div className="flex items-center gap-2">
                    {renderPlatformIcon(order.orderMode, platformImg, 'w-6 h-6')}
                    <span className="text-xs sm:text-sm font-bold text-white tracking-wide">{order.orderMode}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400 bg-[#18181b] px-2.5 py-1 rounded-full border border-zinc-800/60">
                    <Clock className="w-3.5 h-3.5 text-yellow-400" />
                    <span>{formatOrderTime(order.createdAt)}</span>
                  </div>
                </div>

                {/* Order Number & Financial Metrics (Total, Payout, Profit) */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs sm:text-sm font-mono font-bold text-yellow-400 block">
                      Order #{order.orderNumber}
                    </span>
                    <span className="text-xs text-zinc-400 font-medium block mt-0.5">
                      {order.items?.length || 0} {order.items?.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-2.5 text-right">
                    <div>
                      <span className="text-[9.5px] uppercase font-semibold text-zinc-400 block">Total</span>
                      <span className={`text-xs sm:text-sm font-black ${isLight ? 'text-black' : 'text-white'} font-mono block order-total-bill`}>
                        ₹{order.totalAmount}
                      </span>
                    </div>
                    <div className="border-l border-zinc-800 pl-2 sm:pl-2.5">
                      <span className="text-[9.5px] uppercase font-semibold text-zinc-400 block">Payout</span>
                      <span className={`text-xs sm:text-sm font-black ${isLight ? 'text-black' : 'text-white'} font-mono block order-payout`}>
                        ₹{breakdown.netPayout}
                      </span>
                    </div>
                    <div className="border-l border-zinc-800 pl-2 sm:pl-2.5">
                      <span className="text-[9.5px] uppercase font-semibold text-zinc-400 block">Profit</span>
                      <span className={`text-xs sm:text-sm font-black ${isLight ? 'text-emerald-700' : 'text-white'} font-mono block order-profit`}>
                        ₹{breakdown.netProfit}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Items Preview */}
                {order.items && order.items.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-zinc-800/50">
                    {order.items.slice(0, 2).map((it, idx) => {
                      const itemImg = getOrderItemImage(it);
                      return (
                        <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {itemImg ? (
                              <img
                                src={itemImg}
                                alt={it.foodItemName}
                                className="w-9 h-9 rounded-xl object-cover bg-zinc-950 border border-zinc-800/60 shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800/60 flex items-center justify-center text-zinc-500 shrink-0">
                                <Utensils className="w-4 h-4" />
                              </div>
                            )}
                            <span className="font-bold text-yellow-400 font-mono">{it.quantity}x</span>
                            <span className="truncate font-medium text-white">{it.foodItemName}</span>
                          </div>
                          <span className="font-mono text-zinc-300 font-bold shrink-0">₹{it.totalPrice}</span>
                        </div>
                      );
                    })}
                    {order.items.length > 2 && (
                      <span className="text-[11px] text-zinc-500 font-medium block text-center pt-0.5">
                        +{order.items.length - 2} more item{order.items.length - 2 > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                )}

                {/* Actions Row */}
                <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/70">
                  <button
                    type="button"
                    onClick={() => openReceiptOrder(order)}
                    className="flex-1 py-2.5 px-3 bg-[#18181b] hover:bg-zinc-800 border border-zinc-800/80 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-yellow-400" />
                    <span>View Receipt</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditDateTime(order)}
                    className="w-10 h-10 flex items-center justify-center bg-[#18181b] hover:bg-zinc-800 border border-zinc-800/80 text-zinc-400 hover:text-yellow-400 rounded-xl transition cursor-pointer active:scale-95 shrink-0"
                    title="Edit Date & Time"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openDeleteOrder(order)}
                    className="w-10 h-10 flex items-center justify-center bg-[#18181b] hover:bg-zinc-800 border border-zinc-800/80 text-zinc-400 hover:text-rose-400 rounded-xl transition cursor-pointer active:scale-95 shrink-0"
                    title="Delete Order"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Floating Action Button (FAB) at Bottom-Right */}
      <button
        type="button"
        onClick={openMobileCreateOrder}
        className="fixed bottom-6 right-6 w-14 h-14 bg-yellow-400 hover:bg-yellow-300 text-black rounded-full flex items-center justify-center shadow-2xl shadow-yellow-400/40 z-40 active:scale-90 transition-transform cursor-pointer"
        title="Create New Order"
      >
        <Plus className="w-8 h-8 stroke-[2.5]" />
      </button>
    </div>
  );


  return (
    <div className={`space-y-4 animate-fade-in ${isLight ? 'orders-light' : ''}`}>
      {/* 1. DESKTOP VIEW (hidden lg:block) */}
      <div className="hidden lg:block">
        {isCreatingOrder ? renderDesktopPOS() : renderDesktopDashboard()}
      </div>

      {/* 2. MOBILE VIEW (block lg:hidden) */}
      <div className="block lg:hidden">
        {mobileOrderView === 'create' ? renderMobilePOS() : renderMobileHistory()}
      </div>

      {/* 3. SHARED MODALS */}
      {isMobileCartOpen && (
        <div 
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/80 backdrop-blur-sm animate-fade-in"
          onClick={closeMobileCart}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[72vh] md:max-h-[68vh] bg-zinc-950 border-t border-zinc-800 rounded-t-3xl flex flex-col overflow-hidden shadow-2xl animate-slide-up"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-900 bg-zinc-950">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg border border-yellow-400 flex items-center justify-center text-yellow-400 shrink-0">
                  <ShoppingBag className="w-3.5 h-3.5 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight">Bill Overview</h3>
                  <p className="text-[10.5px] text-zinc-400">
                    {totalCartQuantity} {totalCartQuantity === 1 ? 'item' : 'items'} • Mode: <span className="text-yellow-400 font-semibold">{selectedOrderMode}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeMobileCart}
                className="w-7 h-7 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {/* Platform / Order Mode Selector */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                  PLATFORM CHANNEL:
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar select-none">
                  {platformSummaryList.map((app) => {
                    const isSelected = selectedOrderMode.toLowerCase() === app.name.toLowerCase();
                    return (
                      <button
                        key={app.id || app.name}
                        type="button"
                        onClick={() => setSelectedOrderMode(app.name)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 ${
                          isSelected
                            ? 'bg-yellow-400 text-black shadow-sm'
                            : 'bg-[#18181b] text-zinc-300 border border-zinc-800 hover:text-white'
                        }`}
                      >
                        {renderPlatformIcon(app.name, app.imageUrl, 'w-3.5 h-3.5')}
                        <span>{app.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Billed Items List */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                  BILLED ITEMS ({cartItems.length})
                </span>
                {cartItems.map((c) => (
                  <div
                    key={c.cartId}
                    className="flex items-center justify-between p-2.5 bg-[#121214] border border-zinc-800/80 rounded-2xl gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {c.imageUrl ? (
                        <img
                          src={c.imageUrl}
                          alt={c.foodItemName}
                          className="w-10 h-10 rounded-xl object-cover bg-zinc-950 border border-zinc-800/60 shrink-0"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800/60 flex items-center justify-center text-zinc-500 shrink-0">
                          <Utensils className="w-4 h-4" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <h5 className="text-xs font-semibold text-white truncate">
                          {c.foodItemName}
                        </h5>
                        {c.variantName && (
                          <span className="inline-block text-[8.5px] text-yellow-400 font-semibold bg-yellow-400/10 px-1.5 py-0.2 rounded border border-yellow-400/20">
                            {c.variantName}
                          </span>
                        )}
                        <div className="mt-0.5">
                          {c.totalProfit > 0 && (
                            <span className="text-emerald-400 font-semibold text-[10.5px] font-mono">(₹{c.totalProfit} profit)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1.5 bg-[#1a1a1d] border border-zinc-800 rounded-xl px-2 py-0.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQuantity(c.cartId, -1)}
                          className="p-0.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold text-white font-mono px-1 min-w-[12px] text-center">
                          {c.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQuantity(c.cartId, 1)}
                          className="p-0.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="text-xs font-bold text-white font-mono min-w-[40px] text-right">
                        ₹{c.totalPrice}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleRemoveFromCart(c.cartId)}
                        className="p-1 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                        title="Remove Item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Selected Packaging Covers Section under Billed Items (Mobile) */}
                {selectedCovers.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-zinc-800/80">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5" />
                        Packaging Covers ({selectedCovers.length})
                      </span>
                      <button
                        type="button"
                        onClick={handleOpenCoverModal}
                        className="text-[10.5px] font-bold text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
                      >
                        + Add More
                      </button>
                    </div>

                    {selectedCovers.map((sc) => (
                      <div
                        key={`mob-cover-${sc.id}`}
                        className="flex items-center justify-between p-2.5 bg-cyan-950/20 border border-cyan-500/30 rounded-2xl gap-2.5 animate-fade-in"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-cyan-500/30 overflow-hidden flex items-center justify-center shrink-0">
                            {sc.imageUrl ? (
                              <img src={sc.imageUrl} alt={sc.name} className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-4 h-4 text-cyan-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h5 className="text-xs font-semibold text-white truncate">{sc.name}</h5>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1.5 bg-[#1a1a1d] border border-zinc-800 rounded-xl px-2 py-0.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateCoverQuantity(sc.id, -1)}
                              className="p-0.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold text-white font-mono px-1 min-w-[12px] text-center">
                              {sc.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateCoverQuantity(sc.id, 1)}
                              className="p-0.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded transition cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="text-xs font-bold text-cyan-400 font-mono min-w-[40px] text-right">
                            ₹{((sc.pricePerPiece || 0) * sc.quantity).toFixed(2)}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemoveCoverById(sc.id)}
                            className="p-1 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                            title="Remove Cover"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Special instructions / notes (optional) */}
              <div>
                <input
                  type="text"
                  placeholder="Special instructions / notes (optional)"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="w-full bg-[#121214] border border-zinc-800/80 text-white rounded-xl px-3.5 py-2 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-yellow-400/50"
                />
              </div>

              {/* Customer Details: ONLY IF OFFLINE */}
              {selectedOrderMode.toLowerCase() === 'offline' && (
                <div className="space-y-2 p-2.5 rounded-2xl bg-zinc-900/50 border border-zinc-800/80">
                  <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider block">
                    Customer & Delivery Details
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Customer Name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:border-yellow-400"
                    />
                    <input
                      type="text"
                      placeholder="Phone / Table"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:border-yellow-400"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Customer Address"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:border-yellow-400"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[9.5px] font-bold text-zinc-400 block mb-0.5">
                        Delivery (+ Bill)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0.00"
                        value={deliveryCharge}
                        onChange={(e) => setDeliveryCharge(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:border-yellow-400 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9.5px] font-bold text-zinc-400 block mb-0.5">
                        Rest. Share (- Profit)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0.00"
                        value={restaurantDeliveryCharge}
                        onChange={(e) => setRestaurantDeliveryCharge(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:border-yellow-400 font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer & Checkout */}
            <div className="px-4 py-2.5 border-t border-zinc-900 bg-zinc-950 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-400">Total Profit:</span>
                <span className="text-xs font-bold text-emerald-400 font-mono">
                  ₹{totalCartProfit}
                </span>
              </div>

              {numericDeliveryCharge > 0 && (
                <div className="flex justify-between items-center text-xs text-zinc-400">
                  <span>Delivery Charge:</span>
                  <span className="font-mono text-yellow-400 font-bold">+₹{numericDeliveryCharge}</span>
                </div>
              )}

              {totalCoverCost > 0 && (
                <div className="flex justify-between items-center text-xs text-cyan-400">
                  <span className="flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    Packaging Covers ({selectedCovers.reduce((s, c) => s + c.quantity, 0)} pcs):
                  </span>
                  <span className="font-mono font-bold">-₹{totalCoverCost.toFixed(2)} (profit)</span>
                </div>
              )}

              <div className="flex justify-between items-center">
                <span className="text-xs sm:text-sm font-bold text-white">Grand Total:</span>
                <span className="text-lg sm:text-xl font-black text-yellow-400 font-mono">₹{grandTotal}</span>
              </div>

              {/* Add Cover Selection Checkbox (Mobile Drawer) */}
              {availableCovers.length > 0 && (
                <div className={`p-2.5 rounded-xl border ${
                  isLight ? 'bg-zinc-50 border-zinc-200 shadow-xs' : 'bg-zinc-900/80 border-zinc-800'
                }`}>
                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedCovers.length > 0}
                        onChange={handleToggleCoverCheckbox}
                        className={`w-4 h-4 rounded cursor-pointer transition ${
                          isLight
                            ? 'bg-white border-2 border-zinc-400 text-black accent-black focus:ring-zinc-400'
                            : 'w-4 h-4 rounded text-cyan-400 bg-zinc-800 border-zinc-700 focus:ring-cyan-400/40 cursor-pointer accent-cyan-400'
                        }`}
                      />
                      <span className={`text-xs font-bold flex items-center gap-1.5 ${
                        isLight ? 'text-black' : 'text-zinc-200'
                      }`}>
                        <Package className={`w-3.5 h-3.5 ${isLight ? 'text-cyan-600' : 'text-cyan-400'}`} />
                        <span>Add Cover</span>
                        {selectedCovers.length > 0 && (
                          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold font-mono ${
                            isLight
                              ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                              : 'bg-cyan-500/20 text-cyan-300'
                          }`}>
                            {selectedCovers.reduce((s, c) => s + c.quantity, 0)}
                          </span>
                        )}
                      </span>
                    </div>
                    {selectedCovers.length > 0 ? (
                      <button
                        type="button"
                        onClick={handleOpenCoverModal}
                        className={`text-[11px] font-extrabold underline cursor-pointer ${
                          isLight ? 'text-black hover:text-zinc-700' : 'text-cyan-400 hover:text-cyan-300'
                        }`}
                      >
                        + Manage Covers
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleOpenCoverModal}
                        className={`text-[11px] font-extrabold underline cursor-pointer ${
                          isLight ? 'text-black hover:text-zinc-700' : 'text-amber-400 hover:text-amber-300'
                        }`}
                      >
                        Select Cover &rarr;
                      </button>
                    )}
                  </label>
                </div>
              )}

              <button
                type="button"
                disabled={cartItems.length === 0 || isSubmittingOrder}
                onClick={handleProceedOrder}
                className="w-full py-3 px-4 bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-extrabold rounded-xl text-xs sm:text-sm transition shadow-lg shadow-yellow-400/20 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed active:scale-[0.99]"
              >
                {isSubmittingOrder ? (
                  <Loader2 className="w-5 h-5 animate-spin text-black" />
                ) : (
                  <span>Confirm & Place Order</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Mobile Filter & Options Drawer */}
      {isMobileFilterOpen && (
        <div 
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/80 backdrop-blur-sm animate-fade-in"
          onClick={closeMobileFilter}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-[#121214] border-t border-zinc-800 rounded-t-3xl p-5 space-y-5 shadow-2xl animate-slide-up max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-yellow-400" />
                <h3 className="text-base font-bold text-white">Filter & Options</h3>
              </div>
              <button
                type="button"
                onClick={closeMobileFilter}
                className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Switch to Past Orders Button */}
            <div className="p-3 bg-zinc-900/70 border border-zinc-800 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-white block">Orders History</span>
                <span className="text-xs text-zinc-400">View previously placed orders & receipts</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (mobileOrderView === 'create') {
                    closeMobileCreateOrder();
                  } else {
                    openMobileCreateOrder();
                  }
                  closeMobileFilter();
                }}
                className="px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow cursor-pointer active:scale-95"
              >
                <span>{mobileOrderView === 'create' ? 'View History' : 'Back to Order'}</span>
                <ChevronRight className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>

            {/* Food Type Filter (Veg / Non-veg) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">Food Preference</label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'veg', label: 'Veg' },
                  { id: 'non-veg', label: 'Non-Veg' },
                  { id: 'egg', label: 'Egg' },
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFoodTypeFilter(opt.id as any)}
                    className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                      foodTypeFilter === opt.id
                        ? 'bg-yellow-400 text-black border-yellow-400'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sort by Price */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">Sort by Price</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'none', label: 'Default' },
                  { id: 'low-high', label: 'Low → High' },
                  { id: 'high-low', label: 'High → Low' },
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPriceSortOrder(opt.id as any)}
                    className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                      priceSortOrder === opt.id
                        ? 'bg-yellow-400 text-black border-yellow-400'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Date Range Picker */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">History Date Range</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs"
                />
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-2.5 text-xs"
                />
              </div>
            </div>

            {/* Reset & Apply */}
            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setFoodTypeFilter('ALL');
                  setPriceSortOrder('none');
                  setMenuSearchQuery('');
                  handleResetToToday();
                  closeMobileFilter();
                }}
                className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => {
                  handleApplyDateFilter();
                  closeMobileFilter();
                }}
                className="flex-1 py-3 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-xl text-xs transition shadow-md shadow-yellow-400/20 cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
      {variantModalItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-5 shadow-2xl space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-zinc-900">
                <div>
                  <h3 className="text-base font-bold text-white">Select Variant</h3>
                  <p className="text-xs text-zinc-400">{variantModalItem.name}</p>
                </div>
                <button
                  onClick={() => setVariantModalItem(null)}
                  className="p-1 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {variantModalItem.variants?.map((v, idx) => {
                  const vPrice = getItemPriceForMode(variantModalItem, selectedOrderMode, v);
                  const vProfit = getItemProfitForMode(variantModalItem, selectedOrderMode, v);
                  const vName = v.variantName || v.name || `Option ${idx + 1}`;
                  const isSelected = selectedVariant ? (
                    (selectedVariant.id && v.id && selectedVariant.id === v.id) ||
                    (selectedVariant.name && selectedVariant.name === vName) ||
                    (selectedVariant.variantName && selectedVariant.variantName === vName)
                  ) : idx === 0;

                  return (
                    <div
                      key={v.id || idx}
                      onClick={() => setSelectedVariant(v)}
                      className={'flex items-center justify-between p-3.5 rounded-xl border transition cursor-pointer ' + (
                        isSelected
                          ? 'bg-yellow-400/10 border-yellow-400 text-white shadow-sm'
                          : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700 text-zinc-300'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className={'w-4 h-4 rounded-full border flex items-center justify-center ' + (
                          isSelected ? 'border-yellow-400 bg-yellow-400' : 'border-zinc-600'
                        )}>
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                        </div>
                        <div>
                          <span className="text-sm font-bold block text-white">{vName}</span>
                          {vProfit > 0 && (
                            <span className="text-[10px] font-semibold text-emerald-400">
                              +₹{vProfit} profit
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-yellow-400 font-mono">
                        ₹{vPrice}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-zinc-900">
                <span className="text-xs font-bold text-zinc-400">Quantity</span>
                <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setVariantQuantity(Math.max(1, variantQuantity - 1))}
                    className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-bold text-white px-2">
                    {variantQuantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setVariantQuantity(variantQuantity + 1)}
                    className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setVariantModalItem(null)}
                  className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddVariantToCart}
                  className="flex-1 py-2 bg-yellow-400 hover:bg-yellow-500 text-black text-xs font-extrabold rounded-xl shadow-md cursor-pointer"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        )}
      {detailModalItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <img
                    src={detailModalItem.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500'}
                    alt={detailModalItem.name}
                    className="w-16 h-16 rounded-xl object-cover bg-zinc-900 border border-zinc-800"
                  />
                  <div>
                    <h3 className="text-base font-bold text-white">{detailModalItem.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800 uppercase">
                        {detailModalItem.foodType}
                      </span>
                      <span className="text-xs font-bold text-yellow-400">
                        {detailModalItem.isVariant ? 'Has Variants' : 'Base Price: ₹' + getItemPriceForMode(detailModalItem, 'Offline')}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setDetailModalItem(null)}
                  className="p-1 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">
                  Description
                </label>
                <p className="text-xs text-zinc-300 leading-relaxed bg-zinc-900/40 p-3 rounded-xl border border-zinc-900">
                  {detailModalItem.description || 'No detailed description available.'}
                </p>
              </div>

              {detailModalItem.isVariant && detailModalItem.variants && detailModalItem.variants.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Variants & Prices Across Channels
                  </label>
                  <div className="border border-zinc-900 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-zinc-900 text-zinc-400 font-semibold border-b border-zinc-800">
                        <tr>
                          <th className="p-2.5">Variant</th>
                          <th className="p-2.5">Offline</th>
                          {deliveryApps.map(a => (
                            <th key={a.id} className="p-2.5">{a.name}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900 text-zinc-300">
                        {detailModalItem.variants.map((v, i) => (
                          <tr key={i} className="hover:bg-zinc-900/30">
                            <td className="p-2.5 font-bold text-white">{v.name}</td>
                            <td className="p-2.5 font-semibold text-yellow-400">
                              ₹{getItemPriceForMode(detailModalItem, 'Offline', v)}
                            </td>
                            {deliveryApps.map(a => (
                              <td key={a.id} className="p-2.5">
                                ₹{getItemPriceForMode(detailModalItem, a.name, v)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setDetailModalItem(null)}
                  className="px-5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      {/* MODAL: Professional Order Details & Full Breakdown */}
      {receiptOrder && (() => {
        const modalBreakdown = getOrderCostBreakdown(receiptOrder);

        return (
          <div 
            className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
            onClick={closeReceiptOrder}
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800/90 rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 md:p-5 shadow-2xl space-y-3 max-h-[92vh] overflow-y-auto no-scrollbar"
            >
              
              {/* Modal Top Header with Close Button at Top */}
              <div className="flex justify-between items-start pb-2.5 border-b border-zinc-900">
                <div className="space-y-0.5">
                  <h3 className="text-xs sm:text-[13px] font-extrabold text-white">
                    Order Details & Cost Breakdown
                  </h3>
                  <div className="flex items-center gap-1.5 text-[9px] text-zinc-400">
                    <span className="font-mono text-zinc-300">{receiptOrder.orderNumber}</span>
                    <span>•</span>
                    <span className="text-zinc-400">{new Date(receiptOrder.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} • {format12HourTime(new Date(receiptOrder.createdAt))}</span>
                  </div>
                </div>
                
                {/* Close Button at top */}
                <button
                  onClick={closeReceiptOrder}
                  className="p-1.5 bg-zinc-900 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-white cursor-pointer transition border border-zinc-800"
                  title="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Order Mode & Customer Information Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[9px]">
                <div className={`p-2 rounded-xl border flex items-center ${
                  receiptOrder.orderMode.toLowerCase() === 'offline' ? '' : 'sm:col-span-2'
                } ${
                  isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900/50 border-zinc-900'
                }`}>
                  {getModeBadge(receiptOrder.orderMode)}
                </div>

                {receiptOrder.orderMode.toLowerCase() === 'offline' && (
                  <div className={`p-2 rounded-xl border flex items-center justify-between ${
                    isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900/50 border-zinc-900'
                  }`}>
                    <span className={`font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>Customer:</span>
                    <span className={`font-semibold truncate max-w-[180px] text-[9.5px] ${isLight ? 'text-zinc-900' : 'text-zinc-200'}`}>
                      {receiptOrder.customerName || 'Walk-in'}
                      {receiptOrder.customerPhone ? ` (${receiptOrder.customerPhone})` : ''}
                    </span>
                  </div>
                )}

                {receiptOrder.orderMode.toLowerCase() === 'offline' && receiptOrder.customerAddress && (
                  <div className={`p-2 rounded-xl border sm:col-span-2 flex items-start justify-between gap-2 ${
                    isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900/50 border-zinc-900'
                  }`}>
                    <span className={`font-medium whitespace-nowrap ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>Address:</span>
                    <span className={`font-medium text-right flex-1 text-[9.5px] ${isLight ? 'text-zinc-900' : 'text-zinc-200'}`}>{receiptOrder.customerAddress}</span>
                  </div>
                )}
              </div>

              {/* SECTION 1: Ordered Items with Per-Item Dropdown Breakdown (Ingredients & Packaging) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-extrabold text-zinc-400 uppercase tracking-wider block">
                    Ordered Items ({receiptOrder.items?.length || 0})
                  </span>
                  <span className="text-[8px] text-zinc-500 font-medium">
                    Click any food item to view its ingredients & packaging
                  </span>
                </div>

                <div className="space-y-1.5">
                  {modalBreakdown.itemsDetail.map((detail, idx) => {
                    const it = detail.itemDto;
                    const itemImg = getOrderItemImage(it);
                    const isExpanded = expandedOrderItems.has(idx);

                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border transition-all duration-200 overflow-hidden ${
                          isExpanded
                            ? 'bg-zinc-900/70 border-zinc-700/80 shadow-md'
                            : 'bg-zinc-950/40 border-zinc-900/80 hover:border-zinc-800 hover:bg-zinc-900/40'
                        }`}
                      >
                        {/* Clickable Food Item Card Header - Acts as Dropdown */}
                        <button
                          type="button"
                          onClick={() => toggleExpandOrderItem(idx)}
                          className="w-full flex items-center gap-2 p-2 text-left transition cursor-pointer select-none"
                        >
                          {/* Food Item Image Thumbnail */}
                          <div className="w-7 h-7 rounded-lg overflow-hidden border border-zinc-800 bg-zinc-900 shrink-0 relative flex items-center justify-center">
                            <img
                              src={itemImg}
                              alt={it.foodItemName}
                              className="w-full h-full object-cover rounded-lg"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                              }}
                            />
                          </div>

                          {/* Name and Quick Meta */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-yellow-400 font-black text-[10px]">{it.quantity}x</span>
                              <span className="text-zinc-100 font-bold text-[10px] sm:text-[11px] truncate">
                                {it.foodItemName}
                              </span>
                              {it.variantName && (
                                <span className="text-zinc-400 text-[8.5px] font-normal">({it.variantName})</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[8.5px] text-zinc-400">
                              <span className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80 inline-block" />
                                {detail.ingredients.length} {detail.ingredients.length === 1 ? 'ingredient' : 'ingredients'} (₹{detail.itemIngCost})
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-400/80 inline-block" />
                                {detail.packagings.length} {detail.packagings.length === 1 ? 'packaging' : 'packagings'} (₹{detail.itemPkgCost})
                              </span>
                            </div>
                          </div>

                          {/* Price & Expand Chevron */}
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <span className="text-white font-mono font-bold text-[10px] sm:text-[11px] block">₹{it.totalPrice}</span>
                              <span className="text-[7.5px] text-zinc-500 font-medium block">
                                {isExpanded ? 'Collapse' : 'Details'}
                              </span>
                            </div>
                            <div
                              className={`w-4 h-4 rounded-md flex items-center justify-center border transition-all duration-200 ${
                                isExpanded
                                  ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400 rotate-180'
                                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                              }`}
                            >
                              <ChevronDown className="w-3 h-3" />
                            </div>
                          </div>
                        </button>

                        {/* Expanded Dropdown Content: Ingredients & Packaging for this Food Item Only */}
                        {isExpanded && (
                          <div className="px-2.5 pb-2.5 pt-1 space-y-1.5 border-t border-zinc-800/60 bg-zinc-950/60 animate-fade-in">
                            
                            {/* 1. Ingredients Breakdown for this item */}
                            <div className="space-y-1 bg-zinc-900/40 rounded-lg border border-zinc-850 p-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                  <span className="text-[9px] font-bold text-white uppercase tracking-wide">
                                    Ingredients Breakdown
                                  </span>
                                  <span className="text-[8.5px] text-zinc-400">
                                    ({detail.ingredients.length} {detail.ingredients.length === 1 ? 'item' : 'items'})
                                  </span>
                                </div>
                                <span className="text-[8.5px] font-bold text-zinc-200 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                                  Subtotal: <strong className="text-white font-mono">₹{detail.itemIngCost}</strong>
                                </span>
                              </div>

                              {detail.ingredients.length > 0 ? (
                                <div className="overflow-x-auto pt-1">
                                  <table className="w-full text-left text-[9px]">
                                    <thead>
                                      <tr className="text-zinc-400 border-b border-zinc-800 text-[8px] uppercase tracking-wider">
                                        <th className="py-0.5 px-1 font-semibold">Ingredient</th>
                                        <th className="py-0.5 px-1 font-semibold text-center">Volume Used</th>
                                        <th className="py-0.5 px-1 font-semibold text-right">Cost</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-850 text-zinc-300">
                                      {detail.ingredients.map((ing: any, iIdx: number) => (
                                        <tr key={`ing-${idx}-${iIdx}`} className="hover:bg-zinc-900/40 transition">
                                          <td className="py-0.5 px-1 font-medium text-zinc-200">
                                            {ing.name}
                                          </td>
                                          <td className="py-0.5 px-1 text-center">
                                            <span className="inline-block px-1 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono text-[8.5px]">
                                              {ing.volume}
                                            </span>
                                          </td>
                                          <td className="py-0.5 px-1 text-right font-mono font-semibold text-zinc-200">
                                            ₹{ing.cost}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <p className="text-[8.5px] text-zinc-500 italic py-0.5">
                                  No linked ingredients recorded for this food item.
                                </p>
                              )}
                            </div>

                            {/* 2. Packaging Materials for this item */}
                            <div className="space-y-1 bg-zinc-900/40 rounded-lg border border-zinc-850 p-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                                  <span className="text-[9px] font-bold text-white uppercase tracking-wide">
                                    Packaging Materials
                                  </span>
                                  <span className="text-[8.5px] text-zinc-400">
                                    ({detail.packagings.length} {detail.packagings.length === 1 ? 'item' : 'items'})
                                  </span>
                                </div>
                                <span className="text-[8.5px] font-bold text-zinc-200 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                                  Subtotal: <strong className="text-white font-mono">₹{detail.itemPkgCost}</strong>
                                </span>
                              </div>

                              {detail.packagings.length > 0 ? (
                                <div className="overflow-x-auto pt-1">
                                  <table className="w-full text-left text-[9px]">
                                    <thead>
                                      <tr className="text-zinc-400 border-b border-zinc-800 text-[8px] uppercase tracking-wider">
                                        <th className="py-0.5 px-1 font-semibold">Packaging Item</th>
                                        <th className="py-0.5 px-1 font-semibold text-center">Quantity Used</th>
                                        <th className="py-0.5 px-1 font-semibold text-right">Cost</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-850 text-zinc-300">
                                      {detail.packagings.map((pkg: any, pIdx: number) => (
                                        <tr key={`pkg-${idx}-${pIdx}`} className="hover:bg-zinc-900/40 transition">
                                          <td className="py-0.5 px-1 font-medium text-zinc-200">
                                            {pkg.name}
                                          </td>
                                          <td className="py-0.5 px-1 text-center">
                                            <span className="inline-block px-1 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono text-[8.5px]">
                                              {pkg.quantity}
                                            </span>
                                          </td>
                                          <td className="py-0.5 px-1 text-right font-mono font-semibold text-zinc-200">
                                            ₹{pkg.cost}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <p className="text-[8.5px] text-zinc-500 italic py-0.5">
                                  No packaging materials assigned to this food item.
                                </p>
                              )}
                            </div>

                            {/* 3. Base Production Cost Footer for this item */}
                            <div className="flex items-center justify-between px-2 py-1 bg-zinc-900/70 rounded-lg border border-zinc-800/80 text-[9px]">
                              <span className="text-zinc-400 font-medium">
                                Base Production Cost ({it.quantity}x {it.foodItemName}):
                              </span>
                              <span className="font-mono font-bold text-yellow-400">
                                ₹{Math.round((detail.itemIngCost + detail.itemPkgCost + detail.itemCondCost) * 100) / 100}
                              </span>
                            </div>

                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 4: Financial & Platform Commission Summary */}
              <div className="bg-zinc-900/70 rounded-xl p-2.5 border border-zinc-800/80 space-y-1 text-[9px]">
                <div className="flex justify-between text-zinc-300">
                  <span>Ingredients Total Cost:</span>
                  <span className="font-semibold font-mono text-zinc-200">₹{modalBreakdown.totalIngCost}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Packaging Total Cost:</span>
                  <span className="font-semibold font-mono text-zinc-200">₹{modalBreakdown.totalPkgCost}</span>
                </div>
                {modalBreakdown.totalCondCost > 0 && (
                  <div className="flex justify-between text-zinc-300">
                    <span>Condition / Markup Cost:</span>
                    <span className="font-semibold font-mono text-zinc-200">₹{modalBreakdown.totalCondCost}</span>
                  </div>
                )}
                <div className="flex justify-between text-white font-bold pt-1 border-t border-zinc-800">
                  <span>Total Base Production Cost:</span>
                  <span className="font-mono">₹{modalBreakdown.totalBaseCost}</span>
                </div>
                {receiptOrder.deliveryCharge && receiptOrder.deliveryCharge > 0 ? (
                  <div className="flex justify-between text-zinc-300 font-medium">
                    <span>Customer Delivery Charge:</span>
                    <span className="font-mono">+₹{receiptOrder.deliveryCharge}</span>
                  </div>
                ) : null}
                {receiptOrder.restaurantDeliveryCharge && receiptOrder.restaurantDeliveryCharge > 0 ? (
                  <div className="flex justify-between text-zinc-400 font-medium">
                    <span>From Restaurant (Delivery Subtracted):</span>
                    <span className="font-mono">-₹{receiptOrder.restaurantDeliveryCharge}</span>
                  </div>
                ) : null}
                {modalBreakdown.commissionAmount > 0 && (
                  <div className="flex justify-between text-zinc-300 font-medium">
                    <span>Platform Commission ({modalBreakdown.commissionPercent}%):</span>
                    <span className="font-mono">-₹{modalBreakdown.commissionAmount}</span>
                  </div>
                )}
              </div>

              {/* SECTION 5: Grand Total Bill, Net Payout & Net Profit Highlights */}
              <div className="grid grid-cols-3 gap-2 p-2 sm:p-2.5 bg-zinc-900/90 rounded-xl border border-zinc-800 text-center sm:text-left">
                <div>
                  <span className="text-[8.5px] text-zinc-400 uppercase tracking-wider block font-semibold">Grand Total Bill</span>
                  <span className={`text-sm sm:text-base font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block order-total-bill`}>₹{receiptOrder.totalAmount}</span>
                </div>
                <div className="text-center">
                  <span className="text-[8.5px] text-zinc-400 uppercase tracking-wider block font-semibold">Net Payout</span>
                  <span className={`text-sm sm:text-base font-black ${isLight ? 'text-black' : 'text-white'} font-mono tracking-tight block order-payout`}>₹{modalBreakdown.netPayout}</span>
                </div>
                <div className="text-right">
                  <span className="text-[8.5px] text-zinc-400 uppercase tracking-wider block font-semibold">Your Net Profit</span>
                  <span className="text-sm sm:text-base font-black text-white font-mono tracking-tight block">₹{modalBreakdown.netProfit}</span>
                </div>
              </div>

              {/* Action Buttons: Print Bill + Close */}
              <div className="pt-0.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex-1 py-1.5 bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold rounded-xl text-[10.5px] sm:text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-yellow-400/20 active:scale-95"
                >
                  <Printer className="w-3 h-3" />
                  Print Bill
                </button>

                <button
                  type="button"
                  onClick={closeReceiptOrder}
                  className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white font-extrabold rounded-xl text-[10.5px] sm:text-xs border border-zinc-800 hover:border-zinc-700 transition cursor-pointer shadow-md"
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        );
      })()}


      {/* DELETE CONFIRMATION MODAL */}
      {orderToDelete && (
        <div 
          className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
          onClick={closeDeleteOrder}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-5 animate-scale-up"
          >
            {/* Close button at top right */}
            <button
              onClick={() => {
                if (!isDeletingOrder) closeDeleteOrder();
              }}
              className="absolute top-4 right-4 p-2 bg-zinc-900 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-white cursor-pointer transition border border-zinc-800"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Warning Icon & Header */}
            <div className="flex flex-col items-center text-center pt-2">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mb-3.5 shadow-inner">
                <Trash2 className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black text-white tracking-tight">
                Delete Order?
              </h3>
              <p className="text-xs text-zinc-400 mt-1.5 max-w-xs leading-relaxed">
                Are you sure you want to delete this order? This action will permanently remove it from records and cannot be undone.
              </p>
            </div>

            {/* Order Preview Card */}
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400 font-medium">Order Number:</span>
                <span className="text-white font-mono font-bold">#{orderToDelete.orderNumber}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400 font-medium">Platform:</span>
                <span className="text-white font-bold">{orderToDelete.orderMode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400 font-medium">Total Bill:</span>
                <span className="text-yellow-400 font-mono font-extrabold text-sm">₹{orderToDelete.totalAmount}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={isDeletingOrder}
                onClick={closeDeleteOrder}
                className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white font-bold rounded-xl text-xs transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isDeletingOrder}
                onClick={confirmDeleteOrder}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-rose-600/20 disabled:opacity-50 active:scale-95"
              >
                {isDeletingOrder ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Order</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT ORDER DATE & TIME MODAL */}
      {orderToEditDateTime && (
        <EditOrderDateTimeModal
          order={orderToEditDateTime}
          isOpen={Boolean(orderToEditDateTime)}
          onClose={closeEditDateTime}
          onSuccess={(updatedOrder) => {
            setOrders((prev) =>
              prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder, createdAt: updatedOrder.createdAt } : o))
            );
            loadOrders();
          }}
          triggerToast={triggerToast}
          theme={theme}
        />
      )}

      {/* PACKAGING COVER SELECTION MODAL (ANIMATED BOTTOM SHEET) */}
      {isCoverModalOpen && (
        <div
          className="fixed inset-0 z-[100000] flex flex-col justify-end sm:justify-center items-center bg-black/80 backdrop-blur-md p-0 sm:p-4 animate-fade-in"
          onClick={closeCoverModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl bg-zinc-950 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-slide-up-bottom"
          >
            {/* Mobile swipe/drag bar handle */}
            <div className="w-12 h-1.5 bg-zinc-700/60 rounded-full mx-auto my-3 sm:hidden shrink-0" />

            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-zinc-800/80 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white tracking-tight flex items-center gap-2">
                    Select Packaging Cover
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Cover cost is deducted from order profit upon order creation.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCoverModal}
                className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition border border-zinc-800 cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Bar */}
            <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-zinc-800/50 bg-zinc-900/30">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={coverSearchTerm}
                  onChange={(e) => setCoverSearchTerm(e.target.value)}
                  placeholder="Search cover by name..."
                  className="w-full pl-9 pr-8 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-500/60 transition"
                />
                {coverSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setCoverSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Modal Body / Grid */}
            <div className="p-4 sm:p-5 overflow-y-auto max-h-[50vh] sm:max-h-[55vh] flex-1 space-y-3">
              {isLoadingCovers ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-zinc-400">
                  <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                  <span className="text-xs">Loading packaging covers...</span>
                </div>
              ) : filteredCovers.length === 0 ? (
                <div className="py-12 text-center text-zinc-400 space-y-2">
                  <Package className="w-10 h-10 text-zinc-600 mx-auto" />
                  <p className="text-sm font-semibold text-zinc-300">No Packaging Covers Found</p>
                  <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                    {coverSearchTerm
                      ? `No items matching "${coverSearchTerm}". Try a different keyword.`
                      : "Add items in the Packaging module and toggle 'Is this cover?' to have them appear here."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredCovers.map((cover) => {
                    const selItem = selectedCovers.find(sc => sc.id === cover.id);
                    const isSelected = Boolean(selItem);
                    return (
                      <div
                        key={cover.id}
                        onClick={() => {
                          if (!isSelected) {
                            handleAddCover(cover);
                          }
                        }}
                        className={`relative p-3 rounded-2xl border transition-all flex items-center gap-3 ${
                          isSelected
                            ? 'bg-cyan-500/10 border-cyan-500 ring-1 ring-cyan-500/40 shadow-lg shadow-cyan-500/10'
                            : 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900 cursor-pointer'
                        }`}
                      >
                        {/* Cover Image */}
                        <div className="w-16 h-16 rounded-xl bg-zinc-900 border border-zinc-800/80 overflow-hidden flex items-center justify-center shrink-0">
                          {cover.imageUrl ? (
                            <img
                              src={cover.imageUrl}
                              alt={cover.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className={`w-7 h-7 ${isSelected ? 'text-cyan-400' : 'text-zinc-600'}`} />
                          )}
                        </div>

                        {/* Details */}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-white text-xs sm:text-sm truncate">
                              {cover.name}
                            </span>
                            {cover.isCover && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shrink-0">
                                Cover
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-black text-amber-400">
                              ₹{(cover.pricePerPiece || 0).toFixed(2)}
                            </span>
                            <span className="text-[10px] text-zinc-400 font-medium">/ piece</span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-zinc-400">
                            <span>
                              Stock:{' '}
                              <strong
                                className={
                                  (cover.currentStock || 0) > 10
                                    ? 'text-emerald-400'
                                    : (cover.currentStock || 0) > 0
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                                }
                              >
                                {cover.currentStock ?? 0} {cover.unitType || 'pcs'}
                              </strong>
                            </span>
                          </div>
                        </div>

                        {/* Stepper / Add button */}
                        <div className="shrink-0 pl-1" onClick={(e) => e.stopPropagation()}>
                          {isSelected && selItem ? (
                            <div className="flex items-center gap-1.5 bg-zinc-950 border border-cyan-500/40 rounded-xl p-1 shadow-sm">
                              <button
                                type="button"
                                onClick={() => handleUpdateCoverQuantity(cover.id, -1)}
                                className="p-1 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded transition cursor-pointer"
                                title="Decrease"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-bold text-white font-mono px-1 min-w-[16px] text-center">
                                {selItem.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateCoverQuantity(cover.id, 1)}
                                className="p-1 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded transition cursor-pointer"
                                title="Increase"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddCover(cover)}
                              className="px-3 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 font-extrabold rounded-xl text-xs border border-cyan-500/30 transition cursor-pointer flex items-center gap-1 shadow-sm active:scale-95"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-3 sm:p-4 bg-zinc-900/90 border-t border-zinc-800 flex items-center justify-between gap-2.5">
              {selectedCovers.length > 0 ? (
                <>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] text-zinc-400 block font-medium">Selected Covers:</span>
                    <span className="text-xs font-bold text-white truncate block">
                      {selectedCovers.reduce((s, c) => s + c.quantity, 0)} items (-₹{totalCoverCost.toFixed(2)} from profit)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleClearAllCovers}
                      className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      Clear All
                    </button>
                    <button
                      type="button"
                      onClick={closeCoverModal}
                      className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold rounded-xl text-xs transition cursor-pointer shadow-md shadow-cyan-500/20 active:scale-95"
                    >
                      Done
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full flex justify-end">
                  <button
                    type="button"
                    onClick={closeCoverModal}
                    className="w-full sm:w-auto px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* POS Thermal Bill Print Template (Rendered only on window.print()) */}
      {receiptOrder && (
        <div id="pos-receipt-print" className="hidden print:block bg-white text-black font-mono text-xs p-4 max-w-[80mm] mx-auto">
          {/* Logo & Hotel Address */}
          <div className="text-center mb-2">
            <img
              src="/logo.png"
              alt="Hungry Yard"
              loading="eager"
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                objectFit: 'cover',
                display: 'block',
                margin: '0 auto 6px auto',
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact'
              } as React.CSSProperties}
            />
            <h2 className="text-base font-extrabold tracking-wider uppercase text-black">Hungry Yard</h2>
            <p className="text-[11px] leading-tight text-black mt-1">
              #9 Srinivasa Nilaya 10th A cross Sidedhahalli Bengaluru 560073
            </p>
          </div>

          <div className="border-t border-b border-dashed border-black py-1.5 my-2 text-[11px] space-y-0.5 text-black">
            <div className="flex justify-between">
              <span>Order: <strong>{receiptOrder.orderNumber}</strong></span>
              <span className="font-bold uppercase">{receiptOrder.orderMode}</span>
            </div>
            <div className="flex justify-between">
              <span>Date: {new Date(receiptOrder.createdAt).toLocaleDateString()}</span>
              <span>{format12HourTime(new Date(receiptOrder.createdAt))}</span>
            </div>
            {receiptOrder.orderMode.toLowerCase() === 'offline' && receiptOrder.customerName && (
              <div className="flex justify-between">
                <span>Name: {receiptOrder.customerName}</span>
                {receiptOrder.customerPhone && <span>{receiptOrder.customerPhone}</span>}
              </div>
            )}
            {receiptOrder.orderMode.toLowerCase() === 'offline' && receiptOrder.customerAddress && (
              <div className="pt-0.5 leading-tight">
                <span>Address: {receiptOrder.customerAddress}</span>
              </div>
            )}
          </div>

          {/* Items Table: Sl No, Item Name, Rate (Price/Qty), Quantity, Total Price */}
          <table className="w-full text-left text-[11px] my-2 text-black">
            <thead>
              <tr className="border-b border-dashed border-black">
                <th className="py-1 w-5">#</th>
                <th className="py-1">Item Name</th>
                <th className="py-1 text-center w-11">Rate</th>
                <th className="py-1 text-center w-8">Qty</th>
                <th className="py-1 text-right w-12">Price</th>
              </tr>
            </thead>
            <tbody>
              {receiptOrder.items?.map((it, idx) => {
                const qty = typeof it.quantity === 'number' && it.quantity > 0 ? it.quantity : 1;
                const total = typeof it.totalPrice === 'number' ? it.totalPrice : 0;
                const unitRate = typeof it.unitPrice === 'number' ? it.unitPrice : Math.round((total / qty) * 100) / 100;

                return (
                  <tr key={idx} className="border-b border-dotted border-gray-300">
                    <td className="py-1 align-top">{idx + 1}</td>
                    <td className="py-1">
                      <span className="font-semibold">{it.foodItemName}</span>
                      {it.variantName && <span className="block text-[10px] text-gray-700">({it.variantName})</span>}
                    </td>
                    <td className="py-1 text-center align-top font-mono">₹{unitRate}</td>
                    <td className="py-1 text-center align-top font-bold">{qty}</td>
                    <td className="py-1 text-right align-top font-bold font-mono">₹{total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Charges Breakdown */}
          <div className="border-t border-dashed border-black pt-1.5 pb-1 text-[11px] space-y-0.5 text-black">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="font-bold">₹{receiptOrder.subtotal || receiptOrder.items?.reduce((s, i) => s + (i.totalPrice || 0), 0)}</span>
            </div>
            {receiptOrder.deliveryCharge && receiptOrder.deliveryCharge > 0 ? (
              <div className="flex justify-between">
                <span>Delivery Charges:</span>
                <span className="font-bold">₹{receiptOrder.deliveryCharge}</span>
              </div>
            ) : null}
            {receiptOrder.restaurantDeliveryCharge && receiptOrder.restaurantDeliveryCharge > 0 ? (
              <div className="flex justify-between text-[10px] text-gray-700">
                <span>From Restaurant (Delivery):</span>
                <span>₹{receiptOrder.restaurantDeliveryCharge}</span>
              </div>
            ) : null}
          </div>

          {/* Grand Total */}
          <div className="border-t-2 border-b-2 border-black py-2 my-2 flex justify-between items-center text-sm font-bold text-black">
            <span>GRAND TOTAL</span>
            <span className="text-base font-black">₹{receiptOrder.totalAmount}</span>
          </div>

          {/* Small text review and feedback message */}
          <div className="text-center pt-2 text-[10px] leading-relaxed text-black italic">
            <p>thrupthi aggi thindhu swalpa review kodthira please , we are waiting for the feedback</p>
            <p className="mt-1.5 font-bold text-[11px] not-italic tracking-wider uppercase">*** THANK YOU, ORDER AGAIN ***</p>
          </div>
        </div>
      )}

      {/* Global Print Media Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #pos-receipt-print, #pos-receipt-print * {
            visibility: visible !important;
          }
          #pos-receipt-print {
            position: absolute !important;
            left: 0 !important;
            right: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            max-width: 80mm !important;
            margin: 0 auto !important;
            padding: 10px !important;
            background: #ffffff !important;
            color: #000000 !important;
            display: block !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #pos-receipt-print img {
            display: block !important;
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            max-width: 100% !important;
          }
          @page {
            margin: 0;
            size: auto;
          }
        }
      `}</style>
    </div>
  );
};

export default Orders;
