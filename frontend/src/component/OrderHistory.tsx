import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Search,
  RefreshCw,
  ChevronDown,
  X,
  Clock,
  Sparkles,
  ShoppingBag
} from 'lucide-react';
import {
  fetchAllFoodItems,
  fetchOrdersAll,
  bulkCreateOrders,
  fetchExistingExternalOrderIds
} from '../apiConfig';

interface OrderHistoryProps {
  triggerToast?: (message: string) => void;
}

export interface ParsedZomatoItem {
  rawName: string;
  quantity: number;
  matchedFoodItemId?: number;
  matchedFoodItemName?: string;
  matchedVariantId?: number;
  matchedVariantName?: string;
  foodType?: string;
  imageUrl?: string;
  unitPrice: number;
  totalPrice: number;
  profitAmount: number;
  isMatched: boolean;
}

export interface ParsedZomatoOrder {
  tempId: string;
  orderId: string;
  orderPlacedAtRaw: string;
  orderDateTime: string;
  orderStatus: string;
  deliveryType: string;
  distance: string;
  itemsRaw: string;
  items: ParsedZomatoItem[];
  instructions: string;
  billSubtotal: number;
  packagingCharges: number;
  promoDiscount: number;
  otherDiscounts: number;
  totalAmount: number;
  rating: string;
  review: string;
  customerId: string;
  customerPhone: string;
  isExisting: boolean;
  isSelected: boolean;
  hasUnmatchedItems: boolean;
}

export const SAMPLE_ZOMATO_CSV = `Restaurant ID,Restaurant name,Subzone,City,Order ID,Order Placed At,Order Status,Delivery,Distance,Items in order,Instructions,Discount construct,Bill subtotal,Packaging charges,Restaurant discount (Promo),"Restaurant discount (Flat offs, Freebies & others)",Gold discount,Brand pack discount,Total,Rating,Review,Cancellation / Rejection reason,Restaurant compensation (Cancellation),Restaurant penalty (Rejection),KPT duration (minutes),Rider wait time (minutes),Order Ready Marked,Customer complaint tag,Customer ID,Customer Phone
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8794530516,"10:19 PM, October 31 2026",Delivered,Zomato Delivery,<1km,"2 x Peri Peri French Fries, 1 x Fresh Kiwi bowl",,,487,40,0,0,0,0,527,,,,,,40.56,,Incorrectly,,793c80e34def71787d910bcdd856dc9ff34542262da6468eff739b62769b26db,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8787782224,"12:57 PM, October 31 2026",Delivered,Zomato Delivery,6km,"1 x Fresh Watermelon Bowl, 1 x Fresh Guava Bowl, 1 x Fresh Papaya Bowl",,,347,34.7,0,0,0,0,381.7,,,,,,22.58,,Correctly,,008013773d8be9ce7a7829541bcacb074e03a8b8401f968ab065da77224a8ea5,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8790642197,"12:14 PM, October 31 2026",Delivered,Zomato Delivery,3km,"1 x Fresh Watermelon Bowl, 1 x Mixed Fruit Meal Tray, 1 x Fresh Dragon Fruit",,,447,40,0,0,0,0,487,,,,,,20.68,,Correctly,,903f20cea421d97916c919c7903a97de7d0ac29fef1101bd0108cf0399551e8d,
22766365,Hungry Yard,Jalahalli,Bengaluru,8777499958,"04:18 PM, October 29 2026",Delivered,Zomato Delivery,6km,"1 x Pineapple Juice, 1 x Banana Milkshake",,,166,16.6,0,0,0,0,182.6,,,,,,19.10,3.2,Correctly,,a7f37577c676654d72497be66728949570b30c0a3e7fd99a9f34f1e692e19fdc,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8790519519,"09:41 AM, October 31 2026",Delivered,Zomato Delivery,2km,1 x Crispy Potato Nuggets,,,159,15.9,0,0,0,0,174.9,,,,,,22.25,,Correctly,,783afc4b839d630ffc8abe2813f1d75f642b1f9ecc20b211faa57c4785643969,
22766365,Hungry Yard,Jalahalli,Bengaluru,8764544882,"06:41 AM, October 30 2026",Delivered,Zomato Delivery,5km,"1 x Butter Masala Sweet Corn, 1 x Chicken Steamed Momos",,,348,34.8,0,0,0,0,382.8,,,,,,25.78,2.6,Correctly,,5edefd911b4c3c0b2670c706b852f62c20ee2b8e0108727100fd515db4cf22dd,
22766365,Hungry Yard,Jalahalli,Bengaluru,8791672956,"07:40 PM, October 31 2026",Delivered,Zomato Delivery,9km,1 x Fruit Tray With Eggs,,,239,23.9,0,0,0,0,262.9,,,,,,27.00,,Correctly,,f3f333055a7631805ba3f31566ad4085be206fccdb52f3e53e0004b188b52e38,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8786455642,"02:25 PM, October 30 2026",Delivered,Zomato Delivery,5km,"1 x Fresh Watermelon Bowl, 1 x Mixed Fruit Bowl, 2 x Watermelon Juice",,,446,40,0,0,0,0,486,,,,,,25.38,10.9,Correctly,,579ff4a87e03d3c90ce3dc85ffcfbcdcf1ee94a698e9aaca8158e7e4b2637809,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8787178019,"06:05 AM, October 31 2026",Delivered,Zomato Delivery,1km,"2 x Pepper Boiled Egg, 1 x Fruit Tray With 2 Eggs",,,337,33.7,0,0,0,0,370.7,,,,,,36.37,,Correctly,,b835b82b5e70e50ae3331d0873ab85def6d48911252d56036e4fc9a4beb4037b,
22766365,Hungry Yard,Jalahalli,Bengaluru,8777737725,"09:11 AM, October 30 2026",Delivered,Zomato Delivery,4km,"1 x Fresh Banana Bowl, 1 x High Protein Oats Meal, 1 x Mixed Fruit Bowl",,,697,40,0,0,0,0,737,,,,,,33.98,15.0,Correctly,,6d7391c9871ae9d328afe0a4ca6e3001a3432ebc0794953fe5572945c73621f2,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8786911833,"02:16 PM, October 30 2026",Delivered,Zomato Delivery,5km,1 x Pineapple Juice,,,97,9.7,0,0,0,0,106.7,,,,,,0.87,0.4,Correctly,,cfb98ceec6909e15c49e1892a72fb6970d98a1ce5f65468342a03c309c987603,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8782928732,"07:23 PM, October 29 2026",Delivered,Zomato Delivery,4km,1 x Chicken Momos Platter,,,409,40,0,0,0,0,449,,,,,,17.17,1.4,Correctly,,7a067b77097dfb597a2b0d793b904a7c081406805a776f270ea597d91e56f40d,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8778738641,"01:10 PM, October 29 2026",Delivered,Zomato Delivery,3km,"2 x Pineapple Juice, 2 x Mixed Fruit Bowl",,,672,40,0,0,0,0,712,,,,,,26.57,16.7,Incorrectly,,15ca02f4692c66c7b45e307155eac1b30b46779d321c7cc4364da846a8ef42ee,
22678099,Thrupthi Home Foods,Jalahalli,Bengaluru,8782030198,"06:21 PM, October 29 2026",Delivered,Zomato Delivery,4km,"1 x Dry Bhel Poori, 1 x Classic French Fries, 1 x Crispy Chicken Nuggets",,,517,40,0,0,0,0,557,,,,,,30.73,4.9,Correctly,,7a067b77097dfb597a2b0d793b904a7c081406805a776f270ea597d91e56f40d,
22766365,Hungry Yard,Jalahalli,Bengaluru,8777885721,"05:26 PM, October 29 2026",Delivered,Zomato Delivery,2km,"1 x Chicken Momos Platter, 1 x Fresh Pineapple Bowl, 1 x Cheese Burst Maggi",,,657,40,0,0,0,0,697,,,,,,27.85,5.0,Correctly,,c6dfe42441ff13c115c31d8ea8a5d2cda813c06d6dcdc6e5667dbff6cba0a5c1,`;

export function parseCSVLines(text: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (c === '"' && next === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field.trim());
        field = '';
      } else if (c === '\r' && next === '\n') {
        row.push(field.trim());
        lines.push(row);
        row = [];
        field = '';
        i++;
      } else if (c === '\n' || c === '\r') {
        row.push(field.trim());
        lines.push(row);
        row = [];
        field = '';
      } else {
        field += c;
      }
    }
  }

  if (field || row.length > 0) {
    row.push(field.trim());
    lines.push(row);
  }

  return lines.filter(r => r.length > 0 && r.some(cell => cell.trim().length > 0));
}

export function parseZomatoDate(raw: string): string {
  if (!raw || !raw.trim()) {
    return new Date().toISOString();
  }
  const clean = raw.trim().replace(/^"|"$/g, '');
  const m = clean.match(/(\d{1,2}):(\d{2})\s*(AM|PM),\s*([a-zA-Z]+)\s+(\d{1,2})\s+(\d{4})/i);
  if (m) {
    const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    let hh = parseInt(m[1], 10);
    const mm = m[2];
    const ampm = m[3].toUpperCase();
    const monthIdx = months.indexOf(m[4].toLowerCase());
    const month = String(monthIdx !== -1 ? monthIdx + 1 : 1).padStart(2, '0');
    const day = String(m[5]).padStart(2, '0');
    const year = m[6];
    if (ampm === 'PM' && hh < 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;
    return `${year}-${month}-${day}T${String(hh).padStart(2, '0')}:${mm}:00`;
  }
  const d = new Date(clean);
  if (!isNaN(d.getTime())) {
    return d.toISOString();
  }
  return new Date().toISOString();
}

export function parseOrderItemsString(rawItemsString: string): { quantity: number; rawName: string }[] {
  if (!rawItemsString || !rawItemsString.trim()) return [];
  const clean = rawItemsString.trim().replace(/^"|"$/g, '');
  const parts = clean.split(/,\s*(?=\d+\s*[xX]\s*)/g);
  return parts.map(part => {
    const trimmed = part.trim();
    const match = trimmed.match(/^(\d+)\s*[xX]\s*(.+)$/i);
    if (match) {
      return {
        quantity: parseInt(match[1], 10) || 1,
        rawName: match[2].trim()
      };
    }
    return {
      quantity: 1,
      rawName: trimmed
    };
  }).filter(item => item.rawName.length > 0);
}

const OrderHistory: React.FC<OrderHistoryProps> = ({ triggerToast }) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'history'>('upload');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('Zomato');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPlacingOrders, setIsPlacingOrders] = useState<boolean>(false);
  const [placedProgress, setPlacedProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });

  // Menu Items & Existing Orders
  const [foodItems, setFoodItems] = useState<any[]>([]);
  const [existingExternalIds, setExistingExternalIds] = useState<Set<string>>(new Set());
  const [placedOrdersList, setPlacedOrdersList] = useState<any[]>([]);

  // CSV Upload & Parsing
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [parsedOrders, setParsedOrders] = useState<ParsedZomatoOrder[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'existing' | 'unmatched'>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // Manual Mapping Modal
  const [mappingModalItem, setMappingModalItem] = useState<{
    orderTempId: string;
    itemIndex: number;
    rawName: string;
  } | null>(null);
  const [mappingSearch, setMappingSearch] = useState<string>('');
  const [applyMappingToAll, setApplyMappingToAll] = useState<boolean>(true);

  // Confirmation Modal
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load Menu and Existing Orders on mount
  const loadInitialData = async () => {
    try {
      setIsLoading(true);
      const [itemsData, extIds, allOrders] = await Promise.all([
        fetchAllFoodItems().catch(() => []),
        fetchExistingExternalOrderIds().catch(() => []),
        fetchOrdersAll('ALL').catch(() => [])
      ]);
      setFoodItems(Array.isArray(itemsData) ? itemsData : []);

      const idSet = new Set<string>();
      if (Array.isArray(extIds)) {
        extIds.forEach(id => {
          if (id && String(id).trim()) idSet.add(String(id).trim());
        });
      }
      if (Array.isArray(allOrders)) {
        setPlacedOrdersList(allOrders);
        allOrders.forEach(o => {
          if (o.externalOrderId && String(o.externalOrderId).trim()) {
            idSet.add(String(o.externalOrderId).trim());
          }
          if (o.notes) {
            const m = String(o.notes).match(/(?:Order\s*(?:ID)?\s*#?|Zomato\s*#?)(\d+)/i);
            if (m && m[1]) idSet.add(m[1].trim());
          }
        });
      }
      setExistingExternalIds(idSet);
    } catch (err: any) {
      console.error('Failed to load menu or existing order IDs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Helper to read manual mappings from localStorage
  const getStoredMappings = (): Record<string, { foodItemId: number; variantId?: number }> => {
    try {
      const saved = localStorage.getItem('hungryyard_zomato_item_mappings');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  };

  const saveStoredMapping = (rawName: string, foodItemId: number, variantId?: number) => {
    try {
      const current = getStoredMappings();
      current[rawName.toLowerCase().trim()] = { foodItemId, variantId };
      localStorage.setItem('hungryyard_zomato_item_mappings', JSON.stringify(current));
    } catch (err) {
      console.error('Failed to save mapping to localStorage', err);
    }
  };

  // Match raw item name with menu items or variants
  const matchItemWithMenu = (
    rawName: string,
    itemsList: any[],
    userMappings: Record<string, { foodItemId: number; variantId?: number }>
  ): {
    matchedFoodItemId?: number;
    matchedFoodItemName?: string;
    matchedVariantId?: number;
    matchedVariantName?: string;
    foodType?: string;
    imageUrl?: string;
    unitPrice: number;
    profitAmount: number;
    isMatched: boolean;
  } => {
    const cleanName = rawName.trim().toLowerCase();

    // 1. Check custom user mapping first
    const mapped = userMappings[cleanName];
    if (mapped) {
      const targetItem = itemsList.find(f => f.id === mapped.foodItemId);
      if (targetItem) {
        let variant: any = null;
        if (mapped.variantId && targetItem.variants) {
          variant = targetItem.variants.find((v: any) => v.id === mapped.variantId);
        }

        let pPrice = 0;
        if (variant) {
          const cp = (variant.channelPrices || []).find((c: any) => c.channelName?.toLowerCase() === 'zomato');
          pPrice = cp && cp.price ? Number(cp.price) : (Number(variant.packagingCost || 0) + 120);
        } else {
          const cp = (targetItem.channelPrices || []).find((c: any) => c.channelName?.toLowerCase() === 'zomato');
          pPrice = cp && cp.price ? Number(cp.price) : (Number(targetItem.price || 0));
        }

        return {
          matchedFoodItemId: targetItem.id,
          matchedFoodItemName: targetItem.name,
          matchedVariantId: variant?.id,
          matchedVariantName: variant?.variantName,
          foodType: targetItem.foodType,
          imageUrl: targetItem.imageUrl,
          unitPrice: pPrice > 0 ? pPrice : 100,
          profitAmount: Math.round(pPrice * 0.3),
          isMatched: true
        };
      }
    }

    // 2. Direct exact match with FoodItem name
    const exactItem = itemsList.find(f => f.name.trim().toLowerCase() === cleanName);
    if (exactItem) {
      const cp = (exactItem.channelPrices || []).find((c: any) => c.channelName?.toLowerCase() === 'zomato');
      const pPrice = cp && cp.price ? Number(cp.price) : (Number(exactItem.price || 0));
      return {
        matchedFoodItemId: exactItem.id,
        matchedFoodItemName: exactItem.name,
        foodType: exactItem.foodType,
        imageUrl: exactItem.imageUrl,
        unitPrice: pPrice > 0 ? pPrice : 100,
        profitAmount: Math.round(pPrice * 0.3),
        isMatched: true
      };
    }

    // 3. Check variants inside all items
    for (const item of itemsList) {
      if (item.variants && Array.isArray(item.variants)) {
        for (const v of item.variants) {
          const vName = (v.variantName || '').trim().toLowerCase();
          const combined = `${item.name.toLowerCase()} ${vName}`;
          const reverseCombined = `${vName} ${item.name.toLowerCase()}`;

          if (vName === cleanName || combined === cleanName || reverseCombined === cleanName || cleanName.includes(vName)) {
            const cp = (v.channelPrices || []).find((c: any) => c.channelName?.toLowerCase() === 'zomato');
            const pPrice = cp && cp.price ? Number(cp.price) : 120;
            return {
              matchedFoodItemId: item.id,
              matchedFoodItemName: item.name,
              matchedVariantId: v.id,
              matchedVariantName: v.variantName,
              foodType: item.foodType,
              imageUrl: item.imageUrl,
              unitPrice: pPrice > 0 ? pPrice : 120,
              profitAmount: Math.round(pPrice * 0.3),
              isMatched: true
            };
          }
        }
      }
    }

    // 4. Substring / Token matching
    const tokens = cleanName.split(/\s+/).filter(t => t.length > 2);
    for (const item of itemsList) {
      const itemNameLower = item.name.toLowerCase();
      const matchCount = tokens.filter(t => itemNameLower.includes(t)).length;
      if (matchCount >= 2 || (tokens.length === 1 && itemNameLower.includes(tokens[0]))) {
        const cp = (item.channelPrices || []).find((c: any) => c.channelName?.toLowerCase() === 'zomato');
        const pPrice = cp && cp.price ? Number(cp.price) : (Number(item.price || 0));
        return {
          matchedFoodItemId: item.id,
          matchedFoodItemName: item.name,
          foodType: item.foodType,
          imageUrl: item.imageUrl,
          unitPrice: pPrice > 0 ? pPrice : 100,
          profitAmount: Math.round(pPrice * 0.3),
          isMatched: true
        };
      }
    }

    // Not matched
    return {
      unitPrice: 0,
      profitAmount: 0,
      isMatched: false
    };
  };

  // Process CSV text into parsed orders
  const processCSVContent = (content: string, fileName: string) => {
    try {
      const rows = parseCSVLines(content);
      if (rows.length < 2) {
        if (triggerToast) triggerToast('CSV file is empty or missing headers');
        return;
      }

      const headers = rows[0].map(h => h.trim().toLowerCase());

      const getColIdx = (keywords: string[]) => {
        return headers.findIndex(h => keywords.some(k => h.includes(k)));
      };

      const orderIdIdx = getColIdx(['order id', 'orderid']);
      const dateIdx = getColIdx(['order placed', 'placed at', 'date']);
      const statusIdx = getColIdx(['order status', 'status']);
      const deliveryIdx = getColIdx(['delivery']);
      const distanceIdx = getColIdx(['distance']);
      const itemsIdx = getColIdx(['items in order', 'items']);
      const instructionsIdx = getColIdx(['instructions']);
      const subtotalIdx = getColIdx(['bill subtotal', 'subtotal']);
      const packagingIdx = getColIdx(['packaging charges', 'packaging']);
      const promoDiscountIdx = getColIdx(['restaurant discount (promo)', 'promo']);
      const otherDiscountIdx = getColIdx(['flat offs', 'others', 'discount']);
      const totalIdx = getColIdx(['total']);
      const ratingIdx = getColIdx(['rating']);
      const reviewIdx = getColIdx(['review']);
      const customerIdIdx = getColIdx(['customer id']);
      const phoneIdx = getColIdx(['customer phone', 'phone']);

      if (orderIdIdx === -1 || itemsIdx === -1) {
        if (triggerToast) triggerToast('Could not identify Order ID or Items column in Zomato CSV');
        return;
      }

      const userMappings = getStoredMappings();
      const parsedList: ParsedZomatoOrder[] = [];

      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const rawOrderId = (orderIdIdx !== -1 && row[orderIdIdx]) ? row[orderIdIdx].trim() : '';
        if (!rawOrderId) continue;

        const rawDate = (dateIdx !== -1 && row[dateIdx]) ? row[dateIdx].trim() : '';
        const isoDate = parseZomatoDate(rawDate);
        const orderStatus = (statusIdx !== -1 && row[statusIdx]) ? row[statusIdx].trim() : 'Delivered';
        const delivery = (deliveryIdx !== -1 && row[deliveryIdx]) ? row[deliveryIdx].trim() : 'Zomato Delivery';
        const distance = (distanceIdx !== -1 && row[distanceIdx]) ? row[distanceIdx].trim() : '';
        const rawItems = (itemsIdx !== -1 && row[itemsIdx]) ? row[itemsIdx].trim() : '';
        const instructions = (instructionsIdx !== -1 && row[instructionsIdx]) ? row[instructionsIdx].trim() : '';

        const subtotal = (subtotalIdx !== -1 && row[subtotalIdx]) ? parseFloat(row[subtotalIdx].replace(/[^\d.]/g, '')) || 0 : 0;
        const packaging = (packagingIdx !== -1 && row[packagingIdx]) ? parseFloat(row[packagingIdx].replace(/[^\d.]/g, '')) || 0 : 0;
        const promo = (promoDiscountIdx !== -1 && row[promoDiscountIdx]) ? parseFloat(row[promoDiscountIdx].replace(/[^\d.]/g, '')) || 0 : 0;
        const otherDisc = (otherDiscountIdx !== -1 && row[otherDiscountIdx]) ? parseFloat(row[otherDiscountIdx].replace(/[^\d.]/g, '')) || 0 : 0;
        const total = (totalIdx !== -1 && row[totalIdx]) ? parseFloat(row[totalIdx].replace(/[^\d.]/g, '')) || (subtotal + packaging - promo - otherDisc) : (subtotal + packaging);

        const rating = (ratingIdx !== -1 && row[ratingIdx]) ? row[ratingIdx].trim() : '';
        const review = (reviewIdx !== -1 && row[reviewIdx]) ? row[reviewIdx].trim() : '';
        const custId = (customerIdIdx !== -1 && row[customerIdIdx]) ? row[customerIdIdx].trim() : '';
        const phone = (phoneIdx !== -1 && row[phoneIdx]) ? row[phoneIdx].trim() : '';

        const parsedItemsRaw = parseOrderItemsString(rawItems);
        let orderHasUnmatched = false;

        const items: ParsedZomatoItem[] = parsedItemsRaw.map(it => {
          const matchResult = matchItemWithMenu(it.rawName, foodItems, userMappings);
          if (!matchResult.isMatched) {
            orderHasUnmatched = true;
          }
          const itemUnitPrice = matchResult.unitPrice > 0 ? matchResult.unitPrice : Math.round((subtotal / Math.max(1, parsedItemsRaw.length)) / it.quantity);
          const itemTotal = itemUnitPrice * it.quantity;
          const itemProfit = Math.round(itemTotal * 0.35);

          return {
            rawName: it.rawName,
            quantity: it.quantity,
            matchedFoodItemId: matchResult.matchedFoodItemId,
            matchedFoodItemName: matchResult.matchedFoodItemName,
            matchedVariantId: matchResult.matchedVariantId,
            matchedVariantName: matchResult.matchedVariantName,
            foodType: matchResult.foodType,
            imageUrl: matchResult.imageUrl,
            unitPrice: itemUnitPrice,
            totalPrice: itemTotal,
            profitAmount: itemProfit,
            isMatched: matchResult.isMatched
          };
        });

        const isExist = existingExternalIds.has(rawOrderId);

        parsedList.push({
          tempId: `zom_${rawOrderId}_${r}`,
          orderId: rawOrderId,
          orderPlacedAtRaw: rawDate,
          orderDateTime: isoDate,
          orderStatus: orderStatus,
          deliveryType: delivery,
          distance: distance,
          itemsRaw: rawItems,
          items: items,
          instructions: instructions,
          billSubtotal: subtotal,
          packagingCharges: packaging,
          promoDiscount: promo,
          otherDiscounts: otherDisc,
          totalAmount: total,
          rating: rating,
          review: review,
          customerId: custId,
          customerPhone: phone,
          isExisting: isExist,
          isSelected: !isExist, // unchecked if already exists
          hasUnmatchedItems: orderHasUnmatched
        });
      }

      setParsedOrders(parsedList);
      setUploadedFileName(fileName);
      if (triggerToast) {
        triggerToast(`Loaded ${parsedList.length} orders from ${fileName}`);
      }
    } catch (err: any) {
      console.error('Error processing CSV:', err);
      if (triggerToast) triggerToast('Failed to parse Zomato CSV file');
    }
  };

  // File Upload Handlers
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        processCSVContent(text, file.name);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        processCSVContent(text, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleLoadSample = () => {
    processCSVContent(SAMPLE_ZOMATO_CSV, 'zomato_sample_orders.csv');
  };

  // Toggle Order Selection
  const toggleSelectOrder = (tempId: string) => {
    setParsedOrders(prev => prev.map(o => (o.tempId === tempId ? { ...o, isSelected: !o.isSelected } : o)));
  };

  const toggleSelectAll = (select: boolean) => {
    setParsedOrders(prev => prev.map(o => (o.isExisting && select ? o : { ...o, isSelected: select })));
  };

  // Replace / Match Item Handler
  const handleApplyItemReplacement = (foodItemId: number, variantId?: number) => {
    if (!mappingModalItem) return;

    const targetItem = foodItems.find(f => f.id === foodItemId);
    if (!targetItem) return;

    let targetVariant: any = null;
    if (variantId && targetItem.variants) {
      targetVariant = targetItem.variants.find((v: any) => v.id === variantId);
    }

    let pPrice = 0;
    if (targetVariant) {
      const cp = (targetVariant.channelPrices || []).find((c: any) => c.channelName?.toLowerCase() === 'zomato');
      pPrice = cp && cp.price ? Number(cp.price) : 120;
    } else {
      const cp = (targetItem.channelPrices || []).find((c: any) => c.channelName?.toLowerCase() === 'zomato');
      pPrice = cp && cp.price ? Number(cp.price) : Number(targetItem.price || 100);
    }
    const unitPrice = pPrice > 0 ? pPrice : 100;

    if (applyMappingToAll) {
      saveStoredMapping(mappingModalItem.rawName, foodItemId, variantId);
    }

    setParsedOrders(prev => prev.map(order => {
      let updatedItems = [...order.items];
      let orderHasUnmatched = false;

      updatedItems = updatedItems.map((item, idx) => {
        const isTarget = applyMappingToAll
          ? item.rawName.toLowerCase().trim() === mappingModalItem.rawName.toLowerCase().trim()
          : (order.tempId === mappingModalItem.orderTempId && idx === mappingModalItem.itemIndex);

        if (isTarget) {
          const itemTotal = unitPrice * item.quantity;
          return {
            ...item,
            matchedFoodItemId: targetItem.id,
            matchedFoodItemName: targetItem.name,
            matchedVariantId: targetVariant?.id,
            matchedVariantName: targetVariant?.variantName,
            foodType: targetItem.foodType,
            imageUrl: targetItem.imageUrl,
            unitPrice: unitPrice,
            totalPrice: itemTotal,
            profitAmount: Math.round(itemTotal * 0.35),
            isMatched: true
          };
        }

        if (!item.isMatched) {
          orderHasUnmatched = true;
        }

        return item;
      });

      return {
        ...order,
        items: updatedItems,
        hasUnmatchedItems: orderHasUnmatched
      };
    }));

    setMappingModalItem(null);
    if (triggerToast) {
      triggerToast(`Mapped "${mappingModalItem.rawName}" to ${targetItem.name}${targetVariant ? ` (${targetVariant.variantName})` : ''}`);
    }
  };

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalOrders = parsedOrders.length;
    const existingCount = parsedOrders.filter(o => o.isExisting).length;
    const newCount = parsedOrders.filter(o => !o.isExisting).length;
    const selectedCount = parsedOrders.filter(o => o.isSelected).length;

    let totalItemsCount = 0;
    let matchedItemsCount = 0;
    let totalGrossRevenue = 0;
    let selectedRevenue = 0;

    parsedOrders.forEach(o => {
      totalGrossRevenue += o.totalAmount;
      if (o.isSelected) {
        selectedRevenue += o.totalAmount;
      }
      o.items.forEach(it => {
        totalItemsCount++;
        if (it.isMatched) matchedItemsCount++;
      });
    });

    const matchPercent = totalItemsCount > 0 ? Math.round((matchedItemsCount / totalItemsCount) * 100) : 100;

    return {
      totalOrders,
      existingCount,
      newCount,
      selectedCount,
      totalItemsCount,
      matchedItemsCount,
      matchPercent,
      totalGrossRevenue,
      selectedRevenue
    };
  }, [parsedOrders]);

  // Filtered Orders for Preview Table
  const filteredOrders = useMemo(() => {
    return parsedOrders.filter(order => {
      // 1. Tab Status Filter
      if (statusFilter === 'new' && order.isExisting) return false;
      if (statusFilter === 'existing' && !order.isExisting) return false;
      if (statusFilter === 'unmatched' && !order.hasUnmatchedItems) return false;

      // 2. Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesId = order.orderId.toLowerCase().includes(q);
        const matchesPhone = order.customerPhone.toLowerCase().includes(q);
        const matchesCustId = order.customerId.toLowerCase().includes(q);
        const matchesItem = order.items.some(it => it.rawName.toLowerCase().includes(q) || (it.matchedFoodItemName && it.matchedFoodItemName.toLowerCase().includes(q)));
        if (!matchesId && !matchesPhone && !matchesCustId && !matchesItem) return false;
      }

      return true;
    });
  }, [parsedOrders, statusFilter, searchQuery]);

  // Execute Bulk Order Placement
  const handleConfirmPlaceOrders = async () => {
    const selectedOrders = parsedOrders.filter(o => o.isSelected);
    if (selectedOrders.length === 0) {
      if (triggerToast) triggerToast('No orders selected for placement');
      return;
    }

    try {
      setIsPlacingOrders(true);
      setIsConfirmModalOpen(false);
      setPlacedProgress({ current: 0, total: selectedOrders.length });

      const payloadRequests = selectedOrders.map(order => {
        const orderItemsPayload = order.items.map(it => ({
          foodItemId: it.matchedFoodItemId || 0,
          foodItemName: it.matchedFoodItemName || it.rawName,
          variantId: it.matchedVariantId,
          variantName: it.matchedVariantName,
          imageUrl: it.imageUrl,
          foodType: it.foodType || 'veg',
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          totalPrice: it.totalPrice,
          profitAmount: it.profitAmount
        }));

        const totalProfit = orderItemsPayload.reduce((sum, item) => sum + (item.profitAmount || 0), 0);

        return {
          orderMode: 'Zomato',
          externalOrderId: order.orderId,
          status: 'COMPLETED',
          createdAt: order.orderDateTime,
          customerName: order.customerId ? `Zomato Customer (${order.customerId.substring(0, 8)})` : 'Zomato Customer',
          customerPhone: order.customerPhone || '',
          customerAddress: `${order.distance ? `${order.distance} • ` : ''}${order.deliveryType}`,
          notes: `Zomato Order #${order.orderId} | Status: ${order.orderStatus} | Subtotal: ₹${order.billSubtotal} | Pkg: ₹${order.packagingCharges}`,
          deliveryCharge: order.packagingCharges || 0.0,
          restaurantDeliveryCharge: 0.0,
          subtotal: order.billSubtotal || order.totalAmount,
          tax: 0.0,
          discount: order.promoDiscount + order.otherDiscounts,
          totalAmount: order.totalAmount,
          totalProfit: totalProfit,
          items: orderItemsPayload
        };
      });

      // Submit to backend in bulk
      const placedResults = await bulkCreateOrders(payloadRequests);

      // Update existing external order IDs set
      setExistingExternalIds(prev => {
        const next = new Set(prev);
        selectedOrders.forEach(o => next.add(o.orderId));
        return next;
      });

      // Mark placed orders as existing in state
      setParsedOrders(prev => prev.map(o => {
        if (o.isSelected) {
          return { ...o, isExisting: true, isSelected: false };
        }
        return o;
      }));

      // Reload initial database state to refresh Placed Orders tab
      await loadInitialData();

      if (triggerToast) {
        triggerToast(`Successfully placed ${placedResults.length} orders from Zomato!`);
      }
    } catch (err: any) {
      console.error('Failed to bulk place orders:', err);
      if (triggerToast) {
        triggerToast(err.message || 'Failed to place orders');
      }
    } finally {
      setIsPlacingOrders(false);
    }
  };

  return (
    <div className="w-full bg-black min-h-screen text-white space-y-6">
      
      {/* 1. Header with Platform Badge & Sample Loader */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-bold text-white font-sans tracking-wide">
              Order History & Bulk Upload
            </span>
            <div className="relative">
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                className="bg-yellow-400 text-black text-xs font-bold font-sans py-0.5 pl-2 pr-5 rounded border border-yellow-400 cursor-pointer appearance-none focus:outline-none"
              >
                <option value="Zomato">Platform: Zomato</option>
                <option value="Swiggy" disabled>Platform: Swiggy (Coming Soon)</option>
                <option value="Ownly" disabled>Platform: Ownly (Coming Soon)</option>
              </select>
              <ChevronDown className="w-3 h-3 text-black absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
          <p className="text-xs text-zinc-400 font-sans">
            Upload Microsoft Excel Comma Separated (.csv) order exports, match food items with menu, and bulk place orders.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleLoadSample}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-yellow-400/40 text-yellow-400 bg-yellow-400/10 hover:bg-yellow-400/20 text-xs font-bold font-sans transition cursor-pointer"
            title="Load sample Zomato historical orders for testing"
          >
            <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            <span>Try Sample Zomato Orders</span>
          </button>

          <button
            onClick={loadInitialData}
            disabled={isLoading}
            className="p-1.5 rounded-lg border border-zinc-800 hover:border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-white text-xs transition cursor-pointer"
            title="Refresh database records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-yellow-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. Mode Selector (Bulk Import vs Placed Orders History) */}
      <div className="flex items-center gap-2 border-b border-zinc-900 pb-3">
        <button
          onClick={() => setActiveTab('upload')}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold font-sans transition cursor-pointer ${
            activeTab === 'upload'
              ? 'bg-yellow-400 text-black shadow-md'
              : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Bulk CSV Import & Verification</span>
          {parsedOrders.length > 0 && (
            <span className={`px-1.5 py-0.2 rounded text-xs font-mono font-bold ${activeTab === 'upload' ? 'bg-black text-yellow-400' : 'bg-zinc-800 text-white'}`}>
              {parsedOrders.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold font-sans transition cursor-pointer ${
            activeTab === 'history'
              ? 'bg-yellow-400 text-black shadow-md'
              : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Placed Orders History</span>
          {placedOrdersList.length > 0 && (
            <span className={`px-1.5 py-0.2 rounded text-xs font-mono font-bold ${activeTab === 'history' ? 'bg-black text-yellow-400' : 'bg-zinc-800 text-white'}`}>
              {placedOrdersList.length}
            </span>
          )}
        </button>
      </div>

      {/* ================= VIEW 1: BULK CSV IMPORT ================= */}
      {activeTab === 'upload' && (
        <div className="space-y-6">

          {/* Upload Dropzone */}
          {parsedOrders.length === 0 ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="border-2 border-dashed border-zinc-800 hover:border-yellow-400/60 rounded-2xl p-10 bg-zinc-950/40 hover:bg-zinc-950/80 transition-all text-center flex flex-col items-center justify-center cursor-pointer group"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                className="hidden"
                onChange={handleFileUpload}
              />
              <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-yellow-400 mb-3 group-hover:scale-105 transition-transform">
                <FileSpreadsheet className="w-6 h-6 text-yellow-400" />
              </div>
              <p className="text-sm font-bold text-white font-sans mb-1">
                Upload Zomato Orders CSV
              </p>
              <p className="text-xs text-zinc-400 font-sans max-w-md mb-4">
                Drag and drop your Microsoft Excel Comma Separated (.csv) file here, or click to browse files from your computer.
              </p>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-300">
                  .csv format supported
                </span>
                <span className="px-2.5 py-1 rounded bg-yellow-400/10 border border-yellow-400/30 text-xs font-sans font-bold text-yellow-400">
                  Platform: Zomato
                </span>
              </div>
            </div>
          ) : (
            /* Upload File Information & Replace Bar */
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-zinc-950 border border-zinc-900 rounded-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                <span className="text-xs font-bold text-white font-sans truncate">
                  {uploadedFileName || 'Zomato Orders Export.csv'}
                </span>
                <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-zinc-900 text-zinc-300 border border-zinc-800">
                  {parsedOrders.length} records
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-800 hover:border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-300 hover:text-white font-sans transition cursor-pointer"
                >
                  Upload Another File
                </button>
                <button
                  onClick={() => {
                    setParsedOrders([]);
                    setUploadedFileName(null);
                  }}
                  className="p-1 rounded-lg hover:bg-zinc-900 text-zinc-500 hover:text-white transition cursor-pointer"
                  title="Clear file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Metric Summary Cards */}
          {parsedOrders.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl space-y-1">
                <span className="text-xs font-semibold text-zinc-400 font-sans block">Total In File</span>
                <span className="text-sm font-bold text-white font-mono block">
                  {metrics.totalOrders} Orders
                </span>
                <span className="text-xs text-zinc-500 font-mono block">
                  ₹{metrics.totalGrossRevenue.toFixed(2)}
                </span>
              </div>

              <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl space-y-1">
                <span className="text-xs font-semibold text-zinc-400 font-sans block">Ready to Place</span>
                <span className="text-sm font-bold text-yellow-400 font-mono block">
                  {metrics.selectedCount} Selected
                </span>
                <span className="text-xs text-zinc-500 font-mono block">
                  ₹{metrics.selectedRevenue.toFixed(2)}
                </span>
              </div>

              <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl space-y-1">
                <span className="text-xs font-semibold text-zinc-400 font-sans block">Already in DB</span>
                <span className="text-sm font-bold text-zinc-300 font-mono block">
                  {metrics.existingCount} Duplicates
                </span>
                <span className="text-xs text-zinc-500 font-sans block">
                  Auto-flagged
                </span>
              </div>

              <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl space-y-1">
                <span className="text-xs font-semibold text-zinc-400 font-sans block">Menu Item Match</span>
                <span className="text-sm font-bold text-white font-mono block">
                  {metrics.matchPercent}% Matched
                </span>
                <span className="text-xs text-zinc-500 font-mono block">
                  {metrics.matchedItemsCount} / {metrics.totalItemsCount} items
                </span>
              </div>

              <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl flex flex-col justify-between col-span-2 sm:col-span-1">
                <span className="text-xs font-semibold text-zinc-400 font-sans block">Bulk Action</span>
                <button
                  onClick={() => setIsConfirmModalOpen(true)}
                  disabled={metrics.selectedCount === 0 || isPlacingOrders}
                  className="w-full mt-1 py-1.5 px-3 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black text-xs font-bold font-sans transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-md"
                >
                  Place {metrics.selectedCount} Orders
                </button>
              </div>
            </div>
          )}

          {/* Orders Preview Table & Filters */}
          {parsedOrders.length > 0 && (
            <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden shadow-2xl">
              
              {/* Table Controls Bar */}
              <div className="p-4 border-b border-zinc-900 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={() => setStatusFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold font-sans transition cursor-pointer ${
                      statusFilter === 'all'
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-400 hover:text-white bg-zinc-900'
                    }`}
                  >
                    All ({parsedOrders.length})
                  </button>
                  <button
                    onClick={() => setStatusFilter('new')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold font-sans transition cursor-pointer ${
                      statusFilter === 'new'
                        ? 'bg-yellow-400 text-black'
                        : 'text-zinc-400 hover:text-yellow-400 bg-zinc-900'
                    }`}
                  >
                    New Orders ({metrics.newCount})
                  </button>
                  <button
                    onClick={() => setStatusFilter('existing')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold font-sans transition cursor-pointer ${
                      statusFilter === 'existing'
                        ? 'bg-zinc-700 text-white'
                        : 'text-zinc-400 hover:text-white bg-zinc-900'
                    }`}
                  >
                    Existing / Duplicates ({metrics.existingCount})
                  </button>
                  <button
                    onClick={() => setStatusFilter('unmatched')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold font-sans transition cursor-pointer ${
                      statusFilter === 'unmatched'
                        ? 'bg-yellow-400 text-black'
                        : 'text-zinc-400 hover:text-yellow-400 bg-zinc-900'
                    }`}
                  >
                    Needs Item Mapping ({parsedOrders.filter(o => o.hasUnmatchedItems).length})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search order ID or item..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 text-white rounded-lg pl-8 pr-3 py-1 text-xs font-sans focus:outline-none focus:border-yellow-400/50 w-52"
                    />
                  </div>

                  <button
                    onClick={() => toggleSelectAll(metrics.selectedCount < metrics.newCount)}
                    className="px-2.5 py-1 rounded-lg border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white bg-zinc-900 transition cursor-pointer font-sans"
                  >
                    {metrics.selectedCount === metrics.newCount ? 'Deselect All' : 'Select All New'}
                  </button>
                </div>
              </div>

              {/* Table Body */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-900 bg-zinc-900/40 text-zinc-400 text-xs font-semibold uppercase tracking-wider font-sans">
                      <th className="py-2.5 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={metrics.selectedCount > 0 && metrics.selectedCount === metrics.newCount}
                          onChange={(e) => toggleSelectAll(e.target.checked)}
                          className="rounded border-zinc-700 text-yellow-400 focus:ring-0 cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-3">Order ID & Status</th>
                      <th className="py-2.5 px-3">Placed Date & Time</th>
                      <th className="py-2.5 px-3">Items & Menu Match Status</th>
                      <th className="py-2.5 px-3 text-right">Subtotal</th>
                      <th className="py-2.5 px-3 text-right">Pkg</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 w-12 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900 text-xs font-sans">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-zinc-500 font-sans">
                          No orders found matching the selected filter.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => {
                        const isExpanded = expandedOrderId === order.tempId;

                        return (
                          <React.Fragment key={order.tempId}>
                            <tr
                              className={`hover:bg-zinc-900/30 transition ${
                                order.isSelected ? 'bg-yellow-400/5' : ''
                              } ${order.isExisting ? 'opacity-70' : ''}`}
                            >
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={order.isSelected}
                                  onChange={() => toggleSelectOrder(order.tempId)}
                                  className="rounded border-zinc-700 text-yellow-400 focus:ring-0 cursor-pointer"
                                />
                              </td>

                              <td className="py-3 px-3">
                                <div className="space-y-1">
                                  <span className="text-sm font-bold text-white font-mono block">
                                    #{order.orderId}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {order.isExisting ? (
                                      <span className="px-1.5 py-0.2 rounded text-xs font-bold font-sans bg-zinc-800 text-zinc-400 border border-zinc-700">
                                        Already in DB
                                      </span>
                                    ) : (
                                      <span className="px-1.5 py-0.2 rounded text-xs font-bold font-sans bg-yellow-400/20 text-yellow-400 border border-yellow-400/30">
                                        New Order
                                      </span>
                                    )}
                                    <span className="text-xs text-zinc-400 font-sans">
                                      {order.orderStatus}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="space-y-0.5">
                                  <span className="text-xs text-zinc-200 font-mono block">
                                    {order.orderPlacedAtRaw}
                                  </span>
                                  <span className="text-xs text-zinc-500 font-sans block">
                                    {order.deliveryType} {order.distance ? `(${order.distance})` : ''}
                                  </span>
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-white font-mono">
                                      {order.items.length} item(s)
                                    </span>
                                    {order.hasUnmatchedItems ? (
                                      <span className="px-1.5 py-0.2 rounded text-xs font-bold font-sans bg-yellow-400/10 text-yellow-400 border border-yellow-400/30 flex items-center gap-1">
                                        <AlertTriangle className="w-3 h-3 text-yellow-400" />
                                        <span>Needs Mapping</span>
                                      </span>
                                    ) : (
                                      <span className="px-1.5 py-0.2 rounded text-xs font-bold font-sans bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                        <span>Matched</span>
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-xs text-zinc-400 font-sans line-clamp-1 max-w-sm">
                                    {order.items.map(it => `${it.quantity}x ${it.rawName}`).join(', ')}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3 text-right">
                                <span className="text-sm font-bold text-zinc-300 font-mono">
                                  ₹{order.billSubtotal.toFixed(2)}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-right">
                                <span className="text-xs text-zinc-400 font-mono">
                                  ₹{order.packagingCharges.toFixed(2)}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-right">
                                <span className="text-sm font-bold text-yellow-400 font-mono">
                                  ₹{order.totalAmount.toFixed(2)}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-center">
                                <button
                                  onClick={() => setExpandedOrderId(isExpanded ? null : order.tempId)}
                                  className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                                  title="View order items breakdown"
                                >
                                  <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180 text-yellow-400' : ''}`} />
                                </button>
                              </td>
                            </tr>

                            {/* Expanded Order Items Breakdown */}
                            {isExpanded && (
                              <tr className="bg-zinc-950/80 border-b border-zinc-900">
                                <td colSpan={8} className="p-4 pl-12 space-y-3">
                                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-sans">
                                      Order Items Breakdown & Menu Matching
                                    </span>
                                    {order.customerPhone && (
                                      <span className="text-xs font-mono text-zinc-400">
                                        Phone: {order.customerPhone}
                                      </span>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    {order.items.map((item, idx) => (
                                      <div
                                        key={idx}
                                        className="p-2.5 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center justify-between gap-3"
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                          <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-yellow-400 font-mono font-bold text-xs">
                                            {item.quantity}x
                                          </span>

                                          <div className="min-w-0 flex-1 space-y-0.5">
                                            <div className="flex items-center gap-1.5">
                                              <span className="text-sm font-bold text-white font-sans truncate">
                                                {item.rawName}
                                              </span>
                                            </div>

                                            {item.isMatched ? (
                                              <div className="flex items-center gap-1.5 text-xs text-yellow-400 font-sans truncate">
                                                <CheckCircle2 className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                                                <span className="truncate">
                                                  Linked: {item.matchedFoodItemName}
                                                  {item.matchedVariantName ? ` (${item.matchedVariantName})` : ''}
                                                </span>
                                              </div>
                                            ) : (
                                              <div className="flex items-center gap-1.5 text-xs text-yellow-400 font-sans">
                                                <AlertTriangle className="w-3 h-3 text-yellow-400 flex-shrink-0" />
                                                <span>Not mapped to current menu item</span>
                                              </div>
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-3 flex-shrink-0">
                                          <div className="text-right">
                                            <span className="text-sm font-bold text-white font-mono block">
                                              ₹{item.totalPrice}
                                            </span>
                                            <span className="text-xs text-zinc-500 font-mono block">
                                              @ ₹{item.unitPrice}
                                            </span>
                                          </div>

                                          <button
                                            onClick={() => setMappingModalItem({
                                              orderTempId: order.tempId,
                                              itemIndex: idx,
                                              rawName: item.rawName
                                            })}
                                            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-yellow-400 hover:text-yellow-300 text-xs font-bold font-sans transition cursor-pointer"
                                          >
                                            {item.isMatched ? 'Replace' : 'Match'}
                                          </button>
                                        </div>
                                      </div>
                                    ))}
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

            </div>
          )}

        </div>
      )}

      {/* ================= VIEW 2: PLACED ORDER HISTORY ================= */}
      {activeTab === 'history' && (
        <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden shadow-2xl">
          <div className="p-4 border-b border-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-sm font-bold text-white font-sans block">
                Placed Orders in Kitchen Database
              </span>
              <span className="text-xs text-zinc-400 font-sans block">
                Historical orders recorded in system ({placedOrdersList.length} total)
              </span>
            </div>

            <button
              onClick={loadInitialData}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 hover:border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-300 hover:text-white transition cursor-pointer font-sans"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-yellow-400' : ''}`} />
              <span>Refresh Orders</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-900 bg-zinc-900/40 text-zinc-400 text-xs font-semibold uppercase tracking-wider font-sans">
                  <th className="py-2.5 px-3">Order Number</th>
                  <th className="py-2.5 px-3">Platform</th>
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900 text-xs font-sans">
                {placedOrdersList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 font-sans">
                      No placed orders recorded yet. Upload a CSV file to bulk place orders.
                    </td>
                  </tr>
                ) : (
                  placedOrdersList.map((ord: any) => (
                    <tr key={ord.id} className="hover:bg-zinc-900/30 transition">
                      <td className="py-3 px-3">
                        <div className="space-y-0.5">
                          <span className="text-sm font-bold text-white font-mono block">
                            #{ord.orderNumber}
                          </span>
                          {ord.externalOrderId && (
                            <span className="text-xs text-yellow-400 font-mono block">
                              Ext ID: {ord.externalOrderId}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold font-sans ${
                          ord.orderMode?.toLowerCase() === 'zomato'
                            ? 'bg-yellow-400 text-black'
                            : 'bg-zinc-900 text-white border border-zinc-800'
                        }`}>
                          {ord.orderMode || 'Offline'}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span className="text-xs font-mono text-zinc-300">
                          {ord.createdAt ? new Date(ord.createdAt).toLocaleString('en-IN') : 'N/A'}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="space-y-0.5 max-w-sm">
                          <span className="text-xs font-bold text-white font-mono block">
                            {(ord.items || []).length} item(s)
                          </span>
                          <span className="text-xs text-zinc-400 font-sans line-clamp-1 block">
                            {(ord.items || []).map((i: any) => `${i.quantity}x ${i.foodItemName}`).join(', ')}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded text-xs font-bold font-sans bg-zinc-900 border border-zinc-800 text-zinc-300">
                          {ord.status || 'COMPLETED'}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right">
                        <span className="text-sm font-bold text-yellow-400 font-mono">
                          ₹{ord.totalAmount?.toFixed(2) || '0.00'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= MODAL: MANUAL ITEM / VARIANT MATCHER ================= */}
      {mappingModalItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-lg p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <div>
                <span className="text-sm font-bold text-white font-sans block">
                  Match Menu Item or Variant
                </span>
                <span className="text-xs text-zinc-400 font-sans block">
                  Original name from CSV: <strong className="text-yellow-400">"{mappingModalItem.rawName}"</strong>
                </span>
              </div>
              <button
                onClick={() => setMappingModalItem(null)}
                className="p-1 rounded-lg hover:bg-zinc-900 text-zinc-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search food menu items or variants..."
                value={mappingSearch}
                onChange={(e) => setMappingSearch(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-9 pr-3 py-2 text-xs font-sans focus:outline-none focus:border-yellow-400/50"
                autoFocus
              />
            </div>

            {/* Remember Mapping Checkbox */}
            <label className="flex items-center gap-2 text-xs text-zinc-300 font-sans cursor-pointer">
              <input
                type="checkbox"
                checked={applyMappingToAll}
                onChange={(e) => setApplyMappingToAll(e.target.checked)}
                className="rounded border-zinc-700 text-yellow-400 focus:ring-0 cursor-pointer"
              />
              <span>Remember and apply this match to all occurrences of "{mappingModalItem.rawName}"</span>
            </label>

            {/* List of Menu Items and Variants */}
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1 divide-y divide-zinc-900">
              {foodItems
                .filter(item => {
                  if (!mappingSearch.trim()) return true;
                  const q = mappingSearch.toLowerCase();
                  const matchesName = item.name.toLowerCase().includes(q);
                  const matchesVariant = item.variants?.some((v: any) => v.variantName?.toLowerCase().includes(q));
                  return matchesName || matchesVariant;
                })
                .map((item) => {
                  const hasVariants = item.variants && item.variants.length > 0;

                  return (
                    <div key={item.id} className="pt-2 first:pt-0 space-y-1.5">
                      {/* Food Item Row */}
                      <div
                        onClick={() => handleApplyItemReplacement(item.id)}
                        className="flex items-center justify-between p-2 rounded-xl bg-zinc-900/40 hover:bg-zinc-900 transition cursor-pointer group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={item.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500'}
                            alt={item.name}
                            className="w-8 h-8 rounded-lg object-cover bg-zinc-900 flex-shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500';
                            }}
                          />
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-white group-hover:text-yellow-400 font-sans block truncate">
                              {item.name}
                            </span>
                            <span className="text-xs text-zinc-400 font-sans block">
                              Base Item
                            </span>
                          </div>
                        </div>

                        <span className="text-xs font-bold text-yellow-400 font-mono">
                          Select Item
                        </span>
                      </div>

                      {/* Variants if any */}
                      {hasVariants && (
                        <div className="pl-6 space-y-1">
                          {item.variants.map((v: any) => (
                            <div
                              key={v.id}
                              onClick={() => handleApplyItemReplacement(item.id, v.id)}
                              className="flex items-center justify-between p-1.5 rounded-lg bg-zinc-900/20 hover:bg-zinc-900/80 transition cursor-pointer group border border-zinc-900"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs text-zinc-400">↳</span>
                                <span className="text-xs font-bold text-zinc-200 group-hover:text-yellow-400 font-sans truncate">
                                  Variant: {v.variantName}
                                </span>
                              </div>

                              <span className="text-xs font-bold text-yellow-400 font-mono">
                                Select Variant
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="pt-2 border-t border-zinc-900 flex justify-end">
              <button
                onClick={() => setMappingModalItem(null)}
                className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-300 font-sans transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: ORDER PLACEMENT CONFIRMATION ================= */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 mb-2">
              <ShoppingBag className="w-5 h-5 text-yellow-400" />
            </div>

            <div className="space-y-1">
              <span className="text-sm font-bold text-white font-sans block">
                Confirm Bulk Order Placement
              </span>
              <p className="text-xs text-zinc-400 font-sans leading-relaxed">
                You are about to place <strong className="text-yellow-400">{metrics.selectedCount}</strong> orders with a total revenue of <strong className="text-white font-mono">₹{metrics.selectedRevenue.toFixed(2)}</strong>.
              </p>
            </div>

            <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-1.5 text-xs font-sans">
              <div className="flex justify-between text-zinc-400">
                <span>Platform:</span>
                <span className="text-white font-bold">Zomato</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Orders to place:</span>
                <span className="text-yellow-400 font-mono font-bold">{metrics.selectedCount}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Total amount:</span>
                <span className="text-white font-mono font-bold">₹{metrics.selectedRevenue.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Inventory & packaging:</span>
                <span className="text-emerald-400 font-bold">Auto-deducted</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                disabled={isPlacingOrders}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-300 font-sans transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPlaceOrders}
                disabled={isPlacingOrders}
                className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black text-xs font-bold font-sans transition cursor-pointer shadow-md"
              >
                {isPlacingOrders ? `Placing Orders (${placedProgress.current || metrics.selectedCount}/${placedProgress.total || metrics.selectedCount})...` : 'Confirm & Place Orders'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default OrderHistory;
