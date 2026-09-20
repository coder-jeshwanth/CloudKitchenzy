import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  ChefHat,
  Plus,
  Search,
  Trash2,
  Edit3,
  Scale,
  Layers,
  Calculator,
  X,
  Upload,
  CheckCircle2,
  XCircle,
  Power,
  Loader2,
  History,
  TrendingDown,
  ShoppingBag,
  AlertTriangle,
  Droplets
} from 'lucide-react';
import {
  fetchCategoriesAndItems,
  fetchAllIncomingInventory,
  fetchAllOutgoingInventory,
  fetchRecipes,
  fetchRecipeStats,
  addRecipe,
  updateRecipe,
  toggleRecipeStatus,
  deleteRecipe,
  recordRecipeTransaction,
  fetchRecipeTransactions
} from '../apiConfig';
import type {
  RecipeDto,
  RecipeIngredientDto,
  RecipeStatsDto,
  RecipeTransactionDto
} from '../apiConfig';

interface RecipeEngineProps {
  triggerToast?: (message: string) => void;
}

export interface InventoryItemOption {
  id: number;
  name: string;
  category: string;
  availableStock: number;
  unit: string;
  costPerUnit: number;
}

export const normalizeUnit = (u?: string | null): string => {
  if (!u) return 'kg';
  const norm = u.toLowerCase().trim();
  if (norm === 'kilogram' || norm === 'kgs') return 'kg';
  if (norm === 'grams' || norm === 'g') return 'gm';
  if (norm === 'litres' || norm === 'liter' || norm === 'l' || norm === 'liters') return 'litre';
  if (norm === 'pieces' || norm === 'pc' || norm === 'pcs') return 'piece';
  if (norm === 'millilitre' || norm === 'milliliter') return 'ml';
  if (norm === 'portions') return 'portion';
  if (['kg', 'gm', 'litre', 'piece', 'ml', 'portion'].includes(norm)) return norm;
  return norm;
};

export const RecipeEngine: React.FC<RecipeEngineProps> = ({ triggerToast }) => {
  // Recipes list and stats state from backend
  const [recipes, setRecipes] = useState<RecipeDto[]>([]);
  const [stats, setStats] = useState<RecipeStatsDto>({
    totalRecipes: 0,
    activeRecipes: 0,
    inactiveRecipes: 0
  });
  const [isLoadingRecipes, setIsLoadingRecipes] = useState<boolean>(true);

  // Dynamic filter by stats card: 'ALL' | 'ACTIVE' | 'INACTIVE'
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // Inventory options loaded from kitchen API
  const [inventoryOptions, setInventoryOptions] = useState<InventoryItemOption[]>([]);

  // Search & Sort State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'name' | 'cost_asc' | 'cost_desc' | 'date'>('date');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingRecipeId, setEditingRecipeId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Form States
  const [formName, setFormName] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formImagePreview, setFormImagePreview] = useState<string>('');
  const [formImageFile, setFormImageFile] = useState<File | null>(null);
  const [formIngredients, setFormIngredients] = useState<RecipeIngredientDto[]>([]);

  // Batch Volume / Yield & Date States (Variants removed, replaced with Batch Volume & Unit)
  const [formYieldVolume, setFormYieldVolume] = useState<string>('1');
  const [formUnit, setFormUnit] = useState<string>('kg');
  const [formPreparationDate, setFormPreparationDate] = useState<string>(
    () => new Date().toISOString().split('T')[0]
  );

  // Temp Ingredient Builder Inputs
  const [selectedInvItemId, setSelectedInvItemId] = useState<string>('');
  const [tempStartingStock, setTempStartingStock] = useState<string>('');
  const [tempRemainingStock, setTempRemainingStock] = useState<string>('');
  const [tempConsumedUnits, setTempConsumedUnits] = useState<string>('');
  const [tempUnit, setTempUnit] = useState<string>('');
  const [tempCostPerUnit, setTempCostPerUnit] = useState<string>('');

  // Image Upload File Input Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Prefill Selection State in Modal
  const [selectedPrefillRecipeId, setSelectedPrefillRecipeId] = useState<string>('');

  // Quick Incoming Batch Restock Modal State (Triggered on Container Click)
  const [isIncomingModalOpen, setIsIncomingModalOpen] = useState<boolean>(false);
  const [activeIncomingRecipe, setActiveIncomingRecipe] = useState<RecipeDto | null>(null);
  const [incomingVolume, setIncomingVolume] = useState<string>('1');
  const [incomingUnit, setIncomingUnit] = useState<string>('kg');
  const [incomingDate, setIncomingDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [incomingNotes, setIncomingNotes] = useState<string>('');
  const [isSubmittingIncoming, setIsSubmittingIncoming] = useState<boolean>(false);

  // Sell Recipe Modal State
  const [isSellModalOpen, setIsSellModalOpen] = useState<boolean>(false);
  const [activeSellRecipe, setActiveSellRecipe] = useState<RecipeDto | null>(null);
  const [sellType, setSellType] = useState<'SOLD' | 'WASTAGE'>('SOLD');
  const [sellUnits, setSellUnits] = useState<string>('1');
  const [sellCustomAmount, setSellCustomAmount] = useState<string>('');
  const [sellStartingStock, setSellStartingStock] = useState<string>('10');
  const [sellRemainingStock, setSellRemainingStock] = useState<string>('');
  const [sellNotes, setSellNotes] = useState<string>('');
  const [isSubmittingSell, setIsSubmittingSell] = useState<boolean>(false);

  // History Modal State
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [activeHistoryRecipe, setActiveHistoryRecipe] = useState<RecipeDto | null>(null);
  const [historyTransactions, setHistoryTransactions] = useState<RecipeTransactionDto[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'INCOMING' | 'SOLD' | 'WASTAGE'>('ALL');

  // Load recipes and stats from backend
  const loadRecipesData = useCallback(async () => {
    try {
      setIsLoadingRecipes(true);
      const [recList, recStats] = await Promise.all([
        fetchRecipes().catch(() => []),
        fetchRecipeStats().catch(() => ({ totalRecipes: 0, activeRecipes: 0, inactiveRecipes: 0 }))
      ]);

      if (Array.isArray(recList)) {
        setRecipes(recList);
      }
      if (recStats) {
        setStats(recStats);
      }
    } catch (err) {
      console.error('Failed to load recipes from backend:', err);
    } finally {
      setIsLoadingRecipes(false);
    }
  }, []);

  useEffect(() => {
    let isSubscribed = true;
    void (async () => {
      await loadRecipesData();
      if (!isSubscribed) return;
    })();
    return () => {
      isSubscribed = false;
    };
  }, [loadRecipesData]);

  // Load kitchen inventory accurately using unitSize and convertToBase
  const refreshInventory = useCallback(async () => {
    try {
      const [catsData, incomingData, outgoingData] = await Promise.all([
        fetchCategoriesAndItems().catch(() => []),
        fetchAllIncomingInventory().catch(() => []),
        fetchAllOutgoingInventory().catch(() => [])
      ]);

      const flat: InventoryItemOption[] = [];

      // Convert quantity to base unit (mass: gm, volume: ml, count: piece)
      const convertToBase = (value: number, type: string) => {
        const t = (type || '').toLowerCase().trim();
        if (t === 'kg' || t === 'kilogram' || t === 'kgs') return { baseValue: value * 1000, stdUnit: 'kg' };
        if (t === 'gm' || t === 'gram' || t === 'grams' || t === 'g') return { baseValue: value, stdUnit: 'gm' };
        if (t === 'litre' || t === 'liter' || t === 'l' || t === 'litres') return { baseValue: value * 1000, stdUnit: 'litre' };
        if (t === 'ml' || t === 'millilitre' || t === 'milliliter') return { baseValue: value, stdUnit: 'ml' };
        if (t === 'piece' || t === 'pc' || t === 'pcs' || t === 'packet' || t === 'pkt' || t === 'can' || t === 'box') return { baseValue: value, stdUnit: t };
        return { baseValue: value, stdUnit: t || 'unit' };
      };

      if (Array.isArray(catsData)) {
        catsData.forEach((cat: { name?: string; items?: Array<{ id: number; name: string }> }) => {
          if (cat.items && Array.isArray(cat.items)) {
            cat.items.forEach((item) => {
              const inTxs = (Array.isArray(incomingData) ? incomingData : []).filter(
                (tx: { itemId?: number }) => tx.itemId === item.id
              );
              const outTxs = (Array.isArray(outgoingData) ? outgoingData : []).filter(
                (tx: { itemId?: number }) => tx.itemId === item.id
              );

              let totalInBase = 0;
              let totalOutBase = 0;
              let itemUnit = 'gm';
              let unitRate = 0.25;

              inTxs.forEach((tx: { unitSize?: number; amount?: number; unitType?: string }) => {
                const uSize = Number(tx.unitSize) || 0;
                const baseInfo = convertToBase(uSize, tx.unitType || 'gm');
                totalInBase += baseInfo.baseValue;
                if (tx.unitType) itemUnit = tx.unitType;
                if (tx.amount && uSize > 0) {
                  unitRate = Number(tx.amount) / uSize;
                }
              });

              outTxs.forEach((tx: { unitSize?: number; unitType?: string }) => {
                const uSize = Number(tx.unitSize) || 0;
                const baseInfo = convertToBase(uSize, tx.unitType || itemUnit);
                totalOutBase += baseInfo.baseValue;
              });

              const remainingBase = Math.max(0, totalInBase - totalOutBase);

              // Standardize available stock value
              const norm = (itemUnit || '').toLowerCase().trim();
              const displayStock = (norm === 'kg' || norm === 'litre')
                ? Math.round((remainingBase / 1000) * 100) / 100
                : Math.round(remainingBase * 100) / 100;

              flat.push({
                id: item.id,
                name: item.name,
                category: cat.name || 'General',
                availableStock: displayStock,
                unit: itemUnit,
                costPerUnit: Math.round(unitRate * 100) / 100 || 0.25
              });
            });
          }
        });
      }

      setInventoryOptions(flat);
    } catch (err) {
      console.error('Failed to load kitchen inventory:', err);
    }
  }, []);

  useEffect(() => {
    let isSubscribed = true;
    void (async () => {
      await refreshInventory();
      if (!isSubscribed) return;
    })();
    return () => {
      isSubscribed = false;
    };
  }, [refreshInventory]);

  // Format numeric values cleanly with up to 4 decimal places, avoiding floating-point glitches
  const formatStockNumber = (num: number): string => {
    if (isNaN(num) || !isFinite(num)) return '';
    const rounded = Math.round(num * 10000) / 10000;
    return String(rounded);
  };

  // Unit options for ingredient measurement
  const unitOptions = useMemo(() => {
    const baseList = ['kg', 'gm', 'litre', 'ml', 'piece'];
    const cur = (tempUnit || '').toLowerCase();
    if (cur && !baseList.includes(cur)) {
      return [tempUnit, ...baseList];
    }
    return baseList;
  }, [tempUnit]);

  // When an inventory item is selected in builder, pre-fill stock and rate
  const handleSelectInventoryItem = (itemIdStr: string) => {
    setSelectedInvItemId(itemIdStr);
    const found = inventoryOptions.find((i) => String(i.id) === itemIdStr);
    if (found) {
      setTempStartingStock(String(found.availableStock));
      setTempUnit(found.unit || 'unit');
      setTempCostPerUnit(String(found.costPerUnit));
      setTempRemainingStock('');
      setTempConsumedUnits('');
    } else {
      setTempStartingStock('');
      setTempRemainingStock('');
      setTempConsumedUnits('');
      setTempCostPerUnit('');
      setTempUnit('');
    }
  };

  // Manual unit selection from dropdown with automatic unit conversion
  const handleUnitChange = (newUnit: string) => {
    if (newUnit === tempUnit) return;
    const oldU = normalizeUnit(tempUnit);
    const newU = normalizeUnit(newUnit);

    let multiplier = 1;
    if (oldU === 'kg' && newU === 'gm') {
      multiplier = 1000;
    } else if (oldU === 'gm' && newU === 'kg') {
      multiplier = 0.001;
    } else if (oldU === 'litre' && newU === 'ml') {
      multiplier = 1000;
    } else if (oldU === 'ml' && newU === 'litre') {
      multiplier = 0.001;
    }

    setTempUnit(newUnit);

    if (multiplier !== 1) {
      if (tempStartingStock.trim() !== '') {
        const s = parseFloat(tempStartingStock);
        if (!isNaN(s)) {
          setTempStartingStock(formatStockNumber(s * multiplier));
        }
      }
      if (tempRemainingStock.trim() !== '') {
        const r = parseFloat(tempRemainingStock);
        if (!isNaN(r)) {
          setTempRemainingStock(formatStockNumber(r * multiplier));
        }
      }
      if (tempConsumedUnits.trim() !== '') {
        const c = parseFloat(tempConsumedUnits);
        if (!isNaN(c)) {
          setTempConsumedUnits(formatStockNumber(c * multiplier));
        }
      }
      if (tempCostPerUnit.trim() !== '') {
        const rate = parseFloat(tempCostPerUnit);
        if (!isNaN(rate)) {
          setTempCostPerUnit(formatStockNumber(rate / multiplier));
        }
      }
    }
  };

  // When user edits Starting Stock directly, keep Remaining or Consumed in sync
  const handleStartingStockChange = (val: string) => {
    setTempStartingStock(val);
    if (val.trim() === '') return;
    const start = parseFloat(val);
    if (isNaN(start)) return;

    if (tempRemainingStock.trim() !== '') {
      const rem = parseFloat(tempRemainingStock);
      if (!isNaN(rem)) {
        const consumed = Math.max(0, start - rem);
        setTempConsumedUnits(formatStockNumber(consumed));
      }
    } else if (tempConsumedUnits.trim() !== '') {
      const consumed = parseFloat(tempConsumedUnits);
      if (!isNaN(consumed)) {
        const rem = Math.max(0, start - consumed);
        setTempRemainingStock(formatStockNumber(rem));
      }
    }
  };

  // Stock synchronization: When user types Remaining Stock, calculate Consumed Units automatically
  const handleRemainingStockChange = (val: string) => {
    setTempRemainingStock(val);
    if (val.trim() === '') {
      setTempConsumedUnits('');
      return;
    }
    const rem = parseFloat(val);
    if (isNaN(rem)) {
      setTempConsumedUnits('');
      return;
    }

    let start = parseFloat(tempStartingStock) || 0;
    const curUnit = normalizeUnit(tempUnit);

    // Smart Auto-detection:
    // Case 1: Starting Stock is in 'kg', but user enters grams in Remaining Stock (e.g. start = 1.02 kg, rem = 937 gm)
    if (curUnit === 'kg' && rem > start && rem <= start * 1000) {
      const newStart = Math.round(start * 1000 * 10000) / 10000;
      const currentRate = parseFloat(tempCostPerUnit) || 0;
      setTempUnit('gm');
      setTempStartingStock(formatStockNumber(newStart));
      setTempCostPerUnit(formatStockNumber(currentRate / 1000));
      const consumed = Math.max(0, newStart - rem);
      setTempConsumedUnits(formatStockNumber(consumed));
      return;
    }

    // Case 2: Starting Stock is in 'litre', but user enters ml in Remaining Stock (e.g. start = 1.5 L, rem = 1200 ml)
    if (curUnit === 'litre' && rem > start && rem <= start * 1000) {
      const newStart = Math.round(start * 1000 * 10000) / 10000;
      const currentRate = parseFloat(tempCostPerUnit) || 0;
      setTempUnit('ml');
      setTempStartingStock(formatStockNumber(newStart));
      setTempCostPerUnit(formatStockNumber(currentRate / 1000));
      const consumed = Math.max(0, newStart - rem);
      setTempConsumedUnits(formatStockNumber(consumed));
      return;
    }

    // Standard calculation: Consumed = Starting - Remaining
    const consumed = Math.max(0, start - rem);
    setTempConsumedUnits(formatStockNumber(consumed));
  };

  // Stock synchronization: When user types Consumed Units, calculate Remaining Stock automatically
  const handleConsumedUnitsChange = (val: string) => {
    setTempConsumedUnits(val);
    if (val.trim() === '') {
      setTempRemainingStock('');
      return;
    }
    const consumed = parseFloat(val);
    if (isNaN(consumed)) {
      setTempRemainingStock('');
      return;
    }

    let start = parseFloat(tempStartingStock) || 0;
    const curUnit = normalizeUnit(tempUnit);

    // Smart Auto-detection:
    // Case 1: Starting Stock is in 'kg', but user enters grams in Consumed Units (e.g. start = 1.02 kg, consumed = 83 gm)
    if (curUnit === 'kg' && consumed > start && consumed <= start * 1000) {
      const newStart = Math.round(start * 1000 * 10000) / 10000;
      const currentRate = parseFloat(tempCostPerUnit) || 0;
      setTempUnit('gm');
      setTempStartingStock(formatStockNumber(newStart));
      setTempCostPerUnit(formatStockNumber(currentRate / 1000));
      const rem = Math.max(0, newStart - consumed);
      setTempRemainingStock(formatStockNumber(rem));
      return;
    }

    // Case 2: Starting Stock is in 'litre', but user enters ml in Consumed Units (e.g. start = 1.5 L, consumed = 300 ml)
    if (curUnit === 'litre' && consumed > start && consumed <= start * 1000) {
      const newStart = Math.round(start * 1000 * 10000) / 10000;
      const currentRate = parseFloat(tempCostPerUnit) || 0;
      setTempUnit('ml');
      setTempStartingStock(formatStockNumber(newStart));
      setTempCostPerUnit(formatStockNumber(currentRate / 1000));
      const rem = Math.max(0, newStart - consumed);
      setTempRemainingStock(formatStockNumber(rem));
      return;
    }

    // Standard calculation: Remaining = Starting - Consumed
    const rem = Math.max(0, start - consumed);
    setTempRemainingStock(formatStockNumber(rem));
  };

  // Add ingredient to recipe formulation
  const handleAddIngredient = () => {
    const found = inventoryOptions.find((i) => String(i.id) === selectedInvItemId);
    const name = found ? found.name : 'Ingredient';
    const consumed = parseFloat(tempConsumedUnits);
    const start = parseFloat(tempStartingStock) || 0;
    const rem = parseFloat(tempRemainingStock) || Math.max(0, start - (consumed || 0));
    const rate = parseFloat(tempCostPerUnit) || 0;

    if (!selectedInvItemId) {
      if (triggerToast) triggerToast('Please select an inventory item first');
      return;
    }
    if (isNaN(consumed) || consumed <= 0) {
      if (triggerToast) triggerToast('Please enter remaining stock or consumed units');
      return;
    }

    const subtotalCost = Math.round(consumed * rate * 100) / 100;

    const newIng: RecipeIngredientDto = {
      inventoryItemId: Number(selectedInvItemId),
      ingredientName: name,
      startingStock: start,
      remainingStock: rem,
      consumedUnits: consumed,
      unit: tempUnit,
      costPerUnit: rate,
      subtotalCost
    };

    setFormIngredients((prev) => [...prev, newIng]);

    // Reset builder inputs
    setSelectedInvItemId('');
    setTempStartingStock('');
    setTempRemainingStock('');
    setTempConsumedUnits('');
    setTempCostPerUnit('');
    setTempUnit('');
  };

  // Remove ingredient
  const handleRemoveIngredient = (index: number) => {
    setFormIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  // Live total recipe cost (sum of all added ingredients)
  const currentTotalCost = useMemo(() => {
    const sum = formIngredients.reduce((acc, curr) => acc + (curr.subtotalCost || 0), 0);
    return Math.round(sum * 100) / 100;
  }, [formIngredients]);

  // Live calculated cost per unit (totalCost / yieldVolume)
  const calculatedCostPerUnit = useMemo(() => {
    const vol = parseFloat(formYieldVolume);
    if (!vol || vol <= 0) return 0;
    return Math.round((currentTotalCost / vol) * 100) / 100;
  }, [currentTotalCost, formYieldVolume]);

  // Image Upload handler with instant preview
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        if (triggerToast) triggerToast('Image size exceeds 5MB limit');
        return;
      }
      setFormImageFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setFormImagePreview(event.target.result as string);
          if (triggerToast) triggerToast('Recipe image selected');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Open Modal for New Recipe
  const handleOpenAddModal = () => {
    setEditingRecipeId(null);
    setSelectedPrefillRecipeId('');
    setFormName('');
    setFormDescription('');
    setFormImagePreview('');
    setFormImageFile(null);
    setFormIngredients([]);
    setFormYieldVolume('1');
    setFormUnit('kg');
    setFormPreparationDate(new Date().toISOString().split('T')[0]);
    setSelectedInvItemId('');
    setTempStartingStock('');
    setTempRemainingStock('');
    setTempConsumedUnits('');
    setTempUnit('');
    setTempCostPerUnit('');
    setIsModalOpen(true);
  };

  // Pre-fill modal fields when user picks an existing recipe
  const handleSelectExistingRecipeToPrefill = (recipeIdStr: string) => {
    setSelectedPrefillRecipeId(recipeIdStr);
    if (!recipeIdStr) {
      setEditingRecipeId(null);
      setFormName('');
      setFormDescription('');
      setFormImagePreview('');
      setFormImageFile(null);
      setFormIngredients([]);
      setFormYieldVolume('1');
      setFormUnit('kg');
      setFormPreparationDate(new Date().toISOString().split('T')[0]);
      return;
    }

    const found = recipes.find((r) => String(r.id) === recipeIdStr);
    if (found) {
      setEditingRecipeId(found.id);
      setFormName(found.name);
      setFormDescription(found.description || '');
      setFormImagePreview(found.imageUrl || '');
      setFormImageFile(null);
      setFormIngredients(found.ingredients ? [...found.ingredients] : []);
      setFormYieldVolume(found.yieldVolume ? String(found.yieldVolume) : '1');
      setFormUnit(normalizeUnit(found.unit));
      setFormPreparationDate(found.preparationDate || new Date().toISOString().split('T')[0]);
      if (triggerToast) triggerToast(`Loaded details for "${found.name}"`);
    }
  };

  // Open Modal to Edit existing Recipe
  const handleOpenEditModal = (recipe: RecipeDto) => {
    setEditingRecipeId(recipe.id);
    setSelectedPrefillRecipeId(String(recipe.id));
    setFormName(recipe.name);
    setFormDescription(recipe.description || '');
    setFormImagePreview(recipe.imageUrl || '');
    setFormImageFile(null);
    setFormIngredients(recipe.ingredients ? [...recipe.ingredients] : []);
    setFormYieldVolume(recipe.yieldVolume ? String(recipe.yieldVolume) : '1');
    setFormUnit(normalizeUnit(recipe.unit));
    setFormPreparationDate(recipe.preparationDate || new Date().toISOString().split('T')[0]);
    setSelectedInvItemId('');
    setTempStartingStock('');
    setTempRemainingStock('');
    setTempConsumedUnits('');
    setTempUnit('');
    setTempCostPerUnit('');
    setIsModalOpen(true);
  };

  // Save recipe to backend with Batch Volume & Unit Cost (Variants removed)
  const handleSaveRecipe = async () => {
    if (!formName.trim()) {
      if (triggerToast) triggerToast('Please enter a recipe name');
      return;
    }
    if (formIngredients.length === 0) {
      if (triggerToast) triggerToast('Please add at least one inventory item to the recipe');
      return;
    }

    const yieldVol = parseFloat(formYieldVolume);
    if (isNaN(yieldVol) || yieldVol <= 0) {
      if (triggerToast) triggerToast('Please enter a valid batch yield volume greater than 0');
      return;
    }

    try {
      setIsSaving(true);
      const finalTotalCost = currentTotalCost;
      const unitCost = calculatedCostPerUnit;

      const payload = {
        name: formName.trim(),
        description: formDescription.trim(),
        imageUrl: formImagePreview.startsWith('/uploads/') ? formImagePreview : undefined,
        totalCost: finalTotalCost,
        yieldVolume: yieldVol,
        unit: formUnit,
        costPerUnit: unitCost,
        currentStock: editingRecipeId ? undefined : yieldVol,
        preparationDate: formPreparationDate,
        isActive: true,
        ingredients: formIngredients,
        variants: []
      };

      if (editingRecipeId) {
        await updateRecipe(editingRecipeId, payload, formImageFile);
        if (triggerToast) triggerToast(`Recipe "${formName.trim()}" updated successfully!`);
      } else {
        await addRecipe(payload, formImageFile);
        if (triggerToast) triggerToast(`Recipe "${formName.trim()}" created with ${yieldVol} ${normalizeUnit(formUnit)} initial stock!`);
      }

      await Promise.all([
        loadRecipesData(),
        refreshInventory()
      ]);
      setIsModalOpen(false);
    } catch (err: unknown) {
      console.error('Failed to save recipe:', err);
      const msg = err instanceof Error ? err.message : 'Failed to save recipe';
      if (triggerToast) triggerToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  // Open Quick Incoming Batch Modal
  const handleOpenIncomingModal = (recipe: RecipeDto) => {
    setActiveIncomingRecipe(recipe);
    setIncomingVolume(recipe.yieldVolume ? String(recipe.yieldVolume) : '1');
    setIncomingUnit(normalizeUnit(recipe.unit));
    setIncomingDate(new Date().toISOString().split('T')[0]);
    setIncomingNotes('');
    setIsIncomingModalOpen(true);
  };

  // Record Quick Incoming Batch Transaction
  const handleRecordIncomingBatch = async () => {
    if (!activeIncomingRecipe) return;

    const vol = parseFloat(incomingVolume);
    if (isNaN(vol) || vol <= 0) {
      if (triggerToast) triggerToast('Please enter a valid incoming volume greater than 0');
      return;
    }

    const rate = activeIncomingRecipe.costPerUnit || (activeIncomingRecipe.totalCost / (activeIncomingRecipe.yieldVolume || 1));
    const batchAmount = Math.round(vol * rate * 100) / 100;

    try {
      setIsSubmittingIncoming(true);
      await recordRecipeTransaction(activeIncomingRecipe.id, {
        transactionType: 'INCOMING',
        units: vol,
        unit: incomingUnit,
        amount: batchAmount,
        notes: incomingNotes.trim() || `Fresh kitchen batch (${vol} ${incomingUnit})`,
        date: incomingDate
      });

      if (triggerToast) {
        triggerToast(`Added ${vol} ${incomingUnit} incoming stock for "${activeIncomingRecipe.name}"!`);
      }
      setIsIncomingModalOpen(false);
      await loadRecipesData();
    } catch (err: unknown) {
      console.error('Failed to record incoming recipe stock:', err);
      const msg = err instanceof Error ? err.message : 'Failed to record incoming stock';
      if (triggerToast) triggerToast(msg);
    } finally {
      setIsSubmittingIncoming(false);
    }
  };

  // Toggle Recipe Active/Inactive Status
  const handleToggleStatus = async (recipe: RecipeDto) => {
    try {
      await toggleRecipeStatus(recipe.id);
      if (triggerToast) {
        triggerToast(`Recipe marked as ${recipe.isActive ? 'Inactive' : 'Active'}`);
      }
      await loadRecipesData();
    } catch (err: unknown) {
      console.error('Failed to toggle status:', err);
      const msg = err instanceof Error ? err.message : 'Failed to update recipe status';
      if (triggerToast) triggerToast(msg);
    }
  };

  // Delete Recipe
  const handleDeleteRecipe = async (id: number, name: string) => {
    if (window.confirm(`Are you sure you want to delete "${name}" recipe?`)) {
      try {
        await deleteRecipe(id);
        if (triggerToast) triggerToast(`Recipe "${name}" deleted`);
        await loadRecipesData();
      } catch (err: unknown) {
        console.error('Failed to delete recipe:', err);
        const msg = err instanceof Error ? err.message : 'Failed to delete recipe';
        if (triggerToast) triggerToast(msg);
      }
    }
  };

  // --- SELL RECIPE MODAL LOGIC (SOLD & WASTAGE) ---
  const handleOpenSellModal = (recipe: RecipeDto) => {
    setActiveSellRecipe(recipe);
    setSellType('SOLD');
    setSellUnits('1');
    setSellCustomAmount(String(recipe.totalCost || 0));
    setSellStartingStock('10');
    setSellRemainingStock('');
    setSellNotes('');
    setIsSellModalOpen(true);
  };

  // Automatic calculation of Wastage Units = Starting Stock - Remaining Stock
  const computedWastageUnits = useMemo(() => {
    if (sellType !== 'WASTAGE') return 0;
    const start = parseFloat(sellStartingStock) || 0;
    const rem = parseFloat(sellRemainingStock);
    if (isNaN(rem)) return 0;
    return Math.max(0, Math.round((start - rem) * 100) / 100);
  }, [sellType, sellStartingStock, sellRemainingStock]);

  // Automatic calculation of Sell Amount / Wastage Cost
  const computedSellAmount = useMemo(() => {
    if (!activeSellRecipe) return 0;
    if (sellType === 'SOLD') {
      if (sellCustomAmount !== '') {
        const parsed = parseFloat(sellCustomAmount);
        if (!isNaN(parsed)) return parsed;
      }
      const u = parseFloat(sellUnits) || 0;
      return Math.round(u * (activeSellRecipe.totalCost || 0) * 100) / 100;
    } else {
      // Wastage cost
      return Math.round(computedWastageUnits * (activeSellRecipe.totalCost || 0) * 100) / 100;
    }
  }, [sellType, sellUnits, sellCustomAmount, computedWastageUnits, activeSellRecipe]);

  const handleRecordTransaction = async () => {
    if (!activeSellRecipe) return;

    let finalUnits = 0;
    if (sellType === 'SOLD') {
      finalUnits = parseFloat(sellUnits);
      if (isNaN(finalUnits) || finalUnits <= 0) {
        if (triggerToast) triggerToast('Please enter a valid number of units sold');
        return;
      }
    } else {
      finalUnits = computedWastageUnits;
      if (finalUnits <= 0) {
        if (triggerToast) triggerToast('Remaining stock must be less than starting stock to calculate wastage units');
        return;
      }
    }

    try {
      setIsSubmittingSell(true);
      await recordRecipeTransaction(activeSellRecipe.id, {
        transactionType: sellType,
        units: finalUnits,
        amount: computedSellAmount,
        notes: sellNotes.trim() || (sellType === 'SOLD' ? 'Direct kitchen recipe sale' : 'Kitchen wastage / expired stock')
      });

      if (triggerToast) {
        triggerToast(
          sellType === 'SOLD'
            ? `Successfully recorded ${finalUnits} units sold for "${activeSellRecipe.name}"!`
            : `Successfully recorded ${finalUnits} units wastage for "${activeSellRecipe.name}"!`
        );
      }
      setIsSellModalOpen(false);
    } catch (err: unknown) {
      console.error('Failed to record recipe transaction:', err);
      const msg = err instanceof Error ? err.message : 'Failed to record transaction';
      if (triggerToast) triggerToast(msg);
    } finally {
      setIsSubmittingSell(false);
    }
  };

  // --- HISTORY MODAL LOGIC ---
  const handleOpenHistoryModal = async (recipe: RecipeDto) => {
    setActiveHistoryRecipe(recipe);
    setIsHistoryModalOpen(true);
    setHistoryFilter('ALL');
    try {
      setIsLoadingHistory(true);
      const txs = await fetchRecipeTransactions(recipe.id);
      setHistoryTransactions(Array.isArray(txs) ? txs : []);
    } catch (err) {
      console.error('Failed to fetch recipe transactions:', err);
      if (triggerToast) triggerToast('Failed to load transaction history');
      setHistoryTransactions([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const filteredHistoryTransactions = useMemo(() => {
    if (historyFilter === 'ALL') return historyTransactions;
    return historyTransactions.filter((t) => t.transactionType === historyFilter);
  }, [historyTransactions, historyFilter]);

  const historySummary = useMemo(() => {
    let incomingUnits = 0;
    let incomingAmount = 0;
    let soldUnits = 0;
    let soldAmount = 0;
    let wastageUnits = 0;
    let wastageAmount = 0;

    historyTransactions.forEach((t) => {
      if (t.transactionType === 'INCOMING') {
        incomingUnits += t.units || 0;
        incomingAmount += t.amount || 0;
      } else if (t.transactionType === 'SOLD') {
        soldUnits += t.units || 0;
        soldAmount += t.amount || 0;
      } else if (t.transactionType === 'WASTAGE') {
        wastageUnits += t.units || 0;
        wastageAmount += t.amount || 0;
      }
    });

    return {
      incomingUnits: Math.round(incomingUnits * 100) / 100,
      incomingAmount: Math.round(incomingAmount * 100) / 100,
      soldUnits: Math.round(soldUnits * 100) / 100,
      soldAmount: Math.round(soldAmount * 100) / 100,
      wastageUnits: Math.round(wastageUnits * 100) / 100,
      wastageAmount: Math.round(wastageAmount * 100) / 100
    };
  }, [historyTransactions]);

  // Dynamic filter by stats card & search & sort
  const filteredRecipes = useMemo(() => {
    let list = recipes.filter((r) => {
      // Dynamic Stats Card filter
      if (statusFilter === 'ACTIVE' && !r.isActive) return false;
      if (statusFilter === 'INACTIVE' && r.isActive) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = r.name.toLowerCase().includes(q);
        const matchesIng = (r.ingredients || []).some((i) =>
          i.ingredientName.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesIng) return false;
      }

      return true;
    });

    if (sortBy === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'cost_asc') {
      list = [...list].sort((a, b) => a.totalCost - b.totalCost);
    } else if (sortBy === 'cost_desc') {
      list = [...list].sort((a, b) => b.totalCost - a.totalCost);
    } else {
      list = [...list].sort(
        (a, b) =>
          new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime()
      );
    }

    return list;
  }, [recipes, statusFilter, searchQuery, sortBy]);

  const formatPreciseINR = (val: number) =>
    '₹' + (Number.isInteger(val) ? val.toLocaleString('en-IN') : val.toFixed(2));

  return (
    <div className="space-y-6">
      {/* Inline styles for realistic fluid container water wave and bubble animations */}
      <style>{`
        @keyframes fluidWaveMotion {
          0% { transform: translateX(0) translateZ(0) scaleY(1); }
          50% { transform: translateX(-25%) translateZ(0) scaleY(0.8); }
          100% { transform: translateX(-50%) translateZ(0) scaleY(1); }
        }
        @keyframes fluidWaveMotionAlt {
          0% { transform: translateX(-50%) translateZ(0) scaleY(0.85); }
          50% { transform: translateX(-25%) translateZ(0) scaleY(1.15); }
          100% { transform: translateX(0) translateZ(0) scaleY(0.85); }
        }
        @keyframes fluidBubbleRise {
          0% { transform: translateY(100%) scale(0.3); opacity: 0; }
          30% { opacity: 0.7; }
          75% { opacity: 0.9; }
          100% { transform: translateY(-35px) scale(1.1); opacity: 0; }
        }
        .fluid-wave-1 {
          animation: fluidWaveMotion 5s cubic-bezier(0.36, 0.45, 0.63, 0.53) infinite;
        }
        .fluid-wave-2 {
          animation: fluidWaveMotionAlt 7s cubic-bezier(0.36, 0.45, 0.63, 0.53) infinite;
        }
        .fluid-bubble-1 {
          animation: fluidBubbleRise 3.5s ease-in infinite;
        }
        .fluid-bubble-2 {
          animation: fluidBubbleRise 4.2s ease-in 1.2s infinite;
        }
        .fluid-bubble-3 {
          animation: fluidBubbleRise 5s ease-in 2.2s infinite;
        }
      `}</style>

      {/* =========================================================================
          1. CLEAN TOP HEADER
          ========================================================================= */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-lg shadow-yellow-400/5">
          <ChefHat className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight">
            Recipe Engine
          </h1>
        </div>
      </div>

      {/* =========================================================================
          2. STATS CARDS WITH DYNAMIC CLICK FILTERING
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Recipes Card */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer select-none space-y-2 ${
            statusFilter === 'ALL'
              ? 'bg-zinc-900 border-yellow-400 ring-2 ring-yellow-400/20 shadow-lg shadow-yellow-400/10'
              : 'bg-zinc-950 border-zinc-900 hover:border-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
              Total Recipes
            </span>
            <ChefHat className={`w-4 h-4 ${statusFilter === 'ALL' ? 'text-yellow-400' : 'text-zinc-500'}`} />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-black text-white tracking-tight">
              {stats.totalRecipes}
            </span>
            {statusFilter === 'ALL' && (
              <span className="text-[10px] font-bold text-yellow-400 uppercase bg-yellow-400/10 px-2 py-0.5 rounded-full">
                Active Filter
              </span>
            )}
          </div>
          <span className="text-[11px] text-zinc-500 block">All formulated recipes</span>
        </div>

        {/* Active Recipes Card */}
        <div
          onClick={() => setStatusFilter('ACTIVE')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer select-none space-y-2 ${
            statusFilter === 'ACTIVE'
              ? 'bg-zinc-900 border-emerald-400 ring-2 ring-emerald-400/20 shadow-lg shadow-emerald-400/10'
              : 'bg-zinc-950 border-zinc-900 hover:border-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
              Active Recipes
            </span>
            <CheckCircle2 className={`w-4 h-4 ${statusFilter === 'ACTIVE' ? 'text-emerald-400' : 'text-zinc-500'}`} />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-black text-emerald-400 tracking-tight">
              {stats.activeRecipes}
            </span>
            {statusFilter === 'ACTIVE' && (
              <span className="text-[10px] font-bold text-emerald-400 uppercase bg-emerald-400/10 px-2 py-0.5 rounded-full">
                Active Filter
              </span>
            )}
          </div>
          <span className="text-[11px] text-zinc-500 block">Available in kitchen production</span>
        </div>

        {/* Inactive Recipes Card */}
        <div
          onClick={() => setStatusFilter('INACTIVE')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer select-none space-y-2 ${
            statusFilter === 'INACTIVE'
              ? 'bg-zinc-900 border-rose-400 ring-2 ring-rose-400/20 shadow-lg shadow-rose-400/10'
              : 'bg-zinc-950 border-zinc-900 hover:border-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
              Inactive Recipes
            </span>
            <XCircle className={`w-4 h-4 ${statusFilter === 'INACTIVE' ? 'text-rose-400' : 'text-zinc-500'}`} />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-black text-rose-400 tracking-tight">
              {stats.inactiveRecipes}
            </span>
            {statusFilter === 'INACTIVE' && (
              <span className="text-[10px] font-bold text-rose-400 uppercase bg-rose-400/10 px-2 py-0.5 rounded-full">
                Active Filter
              </span>
            )}
          </div>
          <span className="text-[11px] text-zinc-500 block">Archived / Paused recipes</span>
        </div>
      </div>

      {/* =========================================================================
          3. FORMULATED RECIPES HEADER & CONTROLS (WITH ADD RECIPE BUTTON)
          ========================================================================= */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 shadow-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
              <span>Formulated Recipes</span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-zinc-900 text-yellow-400 border border-zinc-800">
                {filteredRecipes.length}
              </span>
            </h2>
            {statusFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </div>

          {/* Search, Sort, and Add Recipe Button */}
          <div className="flex flex-wrap items-center gap-2.5 justify-end">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search recipe or ingredient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-900 text-xs text-white pl-10 pr-3 py-2.5 rounded-2xl border border-zinc-800 focus:outline-none focus:border-yellow-400 transition"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'cost_asc' | 'cost_desc' | 'date')}
              className="bg-zinc-900 text-zinc-300 text-xs font-semibold py-2.5 px-3 rounded-2xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
            >
              <option value="date">Newest First</option>
              <option value="name">Name (A-Z)</option>
              <option value="cost_asc">Cost: Low to High</option>
              <option value="cost_desc">Cost: High to Low</option>
            </select>

            {/* ADD RECIPE BUTTON PLACED IN FORMULATED RECIPES HEADER */}
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs md:text-sm shadow-lg shadow-yellow-400/20 transition-all transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Recipe</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. RECIPE CONTAINERS DISPLAY (CARDS GRID)
          ========================================================================= */}
      {isLoadingRecipes ? (
        <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-16 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-8 h-8 text-yellow-400 animate-spin" />
          <p className="text-xs text-zinc-400">Loading recipes from backend...</p>
        </div>
      ) : filteredRecipes.length === 0 ? (
        <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-3xl p-16 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-yellow-400 shadow-xl">
            <ChefHat className="w-8 h-8" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h3 className="text-lg font-bold text-white">No Recipes Found</h3>
            <p className="text-xs text-zinc-400">
              {searchQuery
                ? `No recipes match "${searchQuery}".`
                : statusFilter === 'ACTIVE'
                ? 'No active recipes found.'
                : statusFilter === 'INACTIVE'
                ? 'No inactive recipes found.'
                : 'Get started by clicking "Add Recipe" to formulate your first recipe.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Recipe</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredRecipes.map((recipe) => (
            <div
              key={recipe.id}
              className={`group bg-zinc-950 border rounded-3xl overflow-hidden shadow-2xl transition-all duration-300 flex flex-col justify-between ${
                recipe.isActive ? 'border-zinc-900 hover:border-zinc-700/80' : 'border-zinc-900/60 opacity-80'
              }`}
            >
              <div>
                {/* Recipe Container Image */}
                <div className="relative w-full h-48 bg-zinc-900 overflow-hidden">
                  {recipe.imageUrl ? (
                    <img
                      src={recipe.imageUrl}
                      alt={recipe.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600 bg-gradient-to-br from-zinc-900 to-zinc-950">
                      <ChefHat className="w-12 h-12 stroke-[1.2] text-zinc-700" />
                      <span className="text-[10px] text-zinc-500 mt-2 font-medium">No Image Uploaded</span>
                    </div>
                  )}

                  {/* Top Left: Base Cost Badge */}
                  <div className="absolute top-3 left-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-yellow-400/30 flex items-center gap-1.5 shadow-lg">
                    <span className="text-[10px] uppercase font-bold text-zinc-400">Base Cost:</span>
                    <span className="text-xs font-black text-yellow-400">
                      {formatPreciseINR(recipe.totalCost)}
                    </span>
                  </div>

                  {/* Top Right: Active / Inactive Status Toggle Badge */}
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(recipe)}
                    title={recipe.isActive ? 'Click to deactivate' : 'Click to activate'}
                    className={`absolute top-3 right-3 px-3 py-1 rounded-xl text-[10px] font-bold uppercase tracking-wider backdrop-blur-md flex items-center gap-1.5 shadow-lg border transition cursor-pointer ${
                      recipe.isActive
                        ? 'bg-emerald-950/80 text-emerald-400 border-emerald-500/40 hover:bg-emerald-900'
                        : 'bg-zinc-900/80 text-zinc-400 border-zinc-700 hover:bg-zinc-800'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    <span>{recipe.isActive ? 'Active' : 'Inactive'}</span>
                  </button>
                </div>

                {/* Recipe Body Info */}
                <div className="p-5 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-white group-hover:text-yellow-400 transition-colors">
                      {recipe.name}
                    </h3>
                    {recipe.description && (
                      <p className="text-xs text-zinc-400 line-clamp-2 mt-1">
                        {recipe.description}
                      </p>
                    )}
                  </div>

                  {/* Ingredients Breakdown Container */}
                  <div className="space-y-2 bg-zinc-900/40 p-3 rounded-2xl border border-zinc-900">
                    <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      <span className="flex items-center gap-1">
                        <Scale className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Ingredients ({recipe.ingredients ? recipe.ingredients.length : 0})</span>
                      </span>
                    </div>

                    <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                      {(recipe.ingredients || []).map((ing, idx) => (
                        <div
                          key={ing.id || idx}
                          className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-zinc-950/70 border border-zinc-900"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 flex-shrink-0" />
                            <span className="text-zinc-200 truncate font-medium">{ing.ingredientName}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-[11px] font-bold text-cyan-400">
                              {ing.consumedUnits} {ing.unit}
                            </span>
                            <span className="text-[11px] font-bold text-zinc-300">
                              ₹{ing.subtotalCost}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* FLUID WATER RESERVOIR CONTAINER WITH LIVE WAVE ANIMATION */}
                  {(() => {
                    const yieldVol = recipe.yieldVolume || 1;
                    const stock = recipe.currentStock !== undefined && recipe.currentStock !== null ? recipe.currentStock : yieldVol;
                    const displayUnit = normalizeUnit(recipe.unit);
                    const fillPct = Math.min(100, Math.max(0, (stock / yieldVol) * 100));
                    const isLow = fillPct <= 15;
                    const isMed = fillPct > 15 && fillPct <= 40;

                    const gradient = isLow
                      ? 'from-rose-700/90 via-rose-600/85 to-red-600/90'
                      : isMed
                      ? 'from-amber-600/90 via-yellow-500/85 to-orange-500/90'
                      : 'from-blue-600/90 via-cyan-500/85 to-teal-400/90';

                    const waveColor = isLow ? 'text-rose-400' : isMed ? 'text-amber-400' : 'text-cyan-400';
                    const glowShadow = isLow
                      ? 'shadow-[0_0_25px_rgba(244,63,94,0.3)]'
                      : isMed
                      ? 'shadow-[0_0_25px_rgba(245,158,11,0.3)]'
                      : 'shadow-[0_0_25px_rgba(6,182,212,0.3)]';

                    return (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                          <span className="flex items-center gap-1.5">
                            <Droplets className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                            <span>Stock Fluid Level</span>
                          </span>
                          <span className="text-[10px] text-zinc-500 font-normal">Click container to restock</span>
                        </div>

                        {/* Interactive Fluid Tank / Flask Vessel */}
                        <div
                          onClick={() => handleOpenIncomingModal(recipe)}
                          className="relative w-full h-36 bg-zinc-950/90 rounded-2xl border border-zinc-800 hover:border-cyan-400/60 overflow-hidden cursor-pointer group/tank transition-all shadow-[inset_0_2px_12px_rgba(0,0,0,0.8)] select-none"
                          title="Click to add incoming batch / restock"
                        >
                          {/* Measurement Graduations / Ticks on left */}
                          <div className="absolute left-2.5 top-0 bottom-0 flex flex-col justify-between py-2 z-10 pointer-events-none text-[9px] font-mono text-zinc-500/70">
                            <span className="flex items-center gap-1"><span>100%</span><span className="w-2 h-px bg-zinc-700 block"></span></span>
                            <span className="flex items-center gap-1"><span>75%</span><span className="w-1.5 h-px bg-zinc-700 block"></span></span>
                            <span className="flex items-center gap-1"><span>50%</span><span className="w-2 h-px bg-zinc-700 block"></span></span>
                            <span className="flex items-center gap-1"><span>25%</span><span className="w-1.5 h-px bg-zinc-700 block"></span></span>
                            <span className="flex items-center gap-1"><span>0%</span><span className="w-2 h-px bg-zinc-700 block"></span></span>
                          </div>

                          {/* Fluid Body */}
                          <div
                            className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t ${gradient} ${glowShadow} transition-all duration-1000 ease-out`}
                            style={{ height: `${fillPct}%` }}
                          >
                            {/* Animated Flowing Waves on liquid surface (Smooth left-right oscillation) */}
                            {fillPct > 0 && (
                              <div className="absolute -top-3.5 left-0 w-full pointer-events-none overflow-visible">
                                {/* Wave 2: Counter flowing deeper wave */}
                                <svg
                                  className={`absolute -top-1 left-0 w-[280%] h-8 fill-current ${waveColor} opacity-40 wave-slosh-2`}
                                  viewBox="0 0 1600 100"
                                  preserveAspectRatio="none"
                                >
                                  <path d="M 0,45 C 120,65 240,20 360,45 C 480,65 600,20 720,45 C 840,65 960,20 1080,45 C 1200,65 1320,20 1440,45 C 1520,58 1600,45 1600,45 L 1600,100 L 0,100 Z" />
                                </svg>

                                {/* Wave 1: Primary wave flowing smoothly left and right */}
                                <svg
                                  className={`absolute top-0 left-0 w-[280%] h-7 fill-current ${waveColor} opacity-75 wave-slosh-1`}
                                  viewBox="0 0 1600 100"
                                  preserveAspectRatio="none"
                                >
                                  <path d="M 0,35 C 100,10 200,60 300,35 C 400,10 500,60 600,35 C 700,10 800,60 900,35 C 1000,10 1100,60 1200,35 C 1300,10 1400,60 1500,35 C 1550,22 1600,35 1600,35 L 1600,100 L 0,100 Z" />
                                </svg>

                                {/* Wave 3: Surface highlight crest */}
                                <svg
                                  className="absolute top-0 left-0 w-[280%] h-7 pointer-events-none wave-slosh-highlight"
                                  viewBox="0 0 1600 100"
                                  preserveAspectRatio="none"
                                >
                                  <path
                                    d="M 0,35 C 100,10 200,60 300,35 C 400,10 500,60 600,35 C 700,10 800,60 900,35 C 1000,10 1100,60 1200,35 C 1300,10 1400,60 1500,35 C 1550,22 1600,35 1600,35"
                                    fill="none"
                                    stroke="rgba(255, 255, 255, 0.6)"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </div>
                            )}

                            {/* Realistic Ascending Micro-Bubbles */}
                            {fillPct > 15 && (
                              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                                <div className="absolute bottom-2 left-[25%] w-2 h-2 rounded-full bg-white/40 border border-white/60 shadow-[0_0_6px_rgba(255,255,255,0.4)] water-bubble-1" />
                                <div className="absolute bottom-1 left-[65%] w-1.5 h-1.5 rounded-full bg-white/35 border border-white/50 shadow-[0_0_4px_rgba(255,255,255,0.3)] water-bubble-2" />
                                <div className="absolute bottom-3 left-[45%] w-2.5 h-2.5 rounded-full bg-white/25 border border-white/40 shadow-[0_0_8px_rgba(255,255,255,0.25)] water-bubble-3" />
                                <div className="absolute bottom-2 left-[82%] w-1 h-1 rounded-full bg-white/40 water-bubble-1" style={{ animationDelay: '2.1s' }} />
                              </div>
                            )}
                          </div>

                          {/* Glass Sheen Overlay & Cylindrical Tank Lighting */}
                          <div className="absolute inset-0 bg-gradient-to-tr from-white/[0.04] via-transparent to-white/[0.06] pointer-events-none" />
                          <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />

                          {/* Live Text Readout Overlay */}
                          <div className="relative z-10 flex items-center justify-between w-full h-full px-5 pl-14 pointer-events-none">
                            <div className="bg-black/75 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 shadow-lg">
                              <span className="text-[10px] uppercase font-bold text-zinc-400 block">Remaining Stock</span>
                              <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-black text-white font-mono drop-shadow">
                                  {stock}
                                </span>
                                <span className="text-xs font-bold text-cyan-300">
                                  {displayUnit}
                                </span>
                              </div>
                              <span className="text-[10px] text-zinc-400 block font-mono">
                                of {recipe.yieldVolume || 0} {displayUnit} batch
                              </span>
                            </div>

                            <div className="flex flex-col items-end gap-1.5">
                              <span
                                className={`text-xs font-black px-2.5 py-1 rounded-full backdrop-blur-md border shadow-lg ${
                                  isLow
                                    ? 'bg-rose-950/90 text-rose-300 border-rose-500/40'
                                    : isMed
                                    ? 'bg-amber-950/90 text-amber-300 border-amber-500/40'
                                    : 'bg-cyan-950/90 text-cyan-300 border-cyan-500/40'
                                }`}
                              >
                                {Math.round(fillPct)}% Full
                              </span>

                              <span className="text-[10px] font-bold text-yellow-400 backdrop-blur-md bg-black/60 px-2 py-0.5 rounded-lg border border-yellow-400/30 font-mono">
                                ₹{recipe.costPerUnit || (recipe.totalCost / (recipe.yieldVolume || 1)).toFixed(2)} / {displayUnit}
                              </span>
                            </div>
                          </div>

                          {/* Hover Prompt to Restock */}
                          <div className="absolute inset-0 bg-black/70 opacity-0 group-hover/tank:opacity-100 transition-opacity flex items-center justify-center z-20 backdrop-blur-xs">
                            <div className="px-4 py-2 rounded-xl bg-cyan-400 text-black font-bold text-xs shadow-xl flex items-center gap-1.5 transform group-hover/tank:scale-105 transition-transform">
                              <Droplets className="w-4 h-4 stroke-[2.5]" />
                              <span>+ Add Incoming Batch / Restock</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Container Card Actions */}
              <div className="p-4 border-t border-zinc-900 bg-zinc-950/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(recipe)}
                    className={`text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition cursor-pointer flex items-center gap-1.5 ${
                      recipe.isActive
                        ? 'text-zinc-400 hover:text-white border-zinc-800 bg-zinc-900'
                        : 'text-emerald-400 hover:text-emerald-300 border-emerald-500/30 bg-emerald-950/30'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{recipe.isActive ? 'Deactivate' : 'Activate'}</span>
                  </button>

                  {/* Quick Add Incoming Batch Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenIncomingModal(recipe)}
                    title="Add incoming prepared recipe batch"
                    className="text-xs font-bold px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-400 text-cyan-300 hover:text-black border border-cyan-500/30 transition flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                  >
                    <Droplets className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>+ Incoming</span>
                  </button>

                  {/* Sell Recipe Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenSellModal(recipe)}
                    title="Record recipe units sold or kitchen wastage"
                    className="text-xs font-bold px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black shadow-md shadow-yellow-400/10 transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Sell Recipe</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {/* Transaction History Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenHistoryModal(recipe)}
                    title="Transaction History (Sold & Wastage)"
                    className="p-2 text-zinc-400 hover:text-cyan-400 hover:bg-zinc-900 rounded-xl transition cursor-pointer"
                  >
                    <History className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(recipe)}
                    title="Edit Recipe"
                    className="p-2 text-zinc-400 hover:text-yellow-400 hover:bg-zinc-900 rounded-xl transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteRecipe(recipe.id, recipe.name)}
                    title="Delete Recipe"
                    className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 rounded-xl transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* =========================================================================
          5. ADD / EDIT RECIPE MODAL
          ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl my-8 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-zinc-900 bg-zinc-950 sticky top-0 z-20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <ChefHat className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg md:text-xl font-black text-white">
                    {editingRecipeId ? 'Edit Recipe' : 'Add Recipe'}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Add inventory items, calculate stock consumption, and model variant portion costs.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-xl transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 space-y-6 overflow-y-auto scrollbar-thin">
              {/* SECTION A: RECIPE DETAILS & IMAGE UPLOAD */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Image Upload Area with Preview (Category & URL Removed) */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block">
                    Recipe Image
                  </label>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="relative w-full h-44 rounded-2xl border-2 border-dashed border-zinc-800 hover:border-yellow-400/60 bg-zinc-900/40 flex flex-col items-center justify-center cursor-pointer transition overflow-hidden group"
                  >
                    {formImagePreview ? (
                      <>
                        <img
                          src={formImagePreview}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs font-semibold gap-1">
                          <Upload className="w-5 h-5 text-yellow-400" />
                          <span>Change Image</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-4 text-center space-y-2 text-zinc-500 group-hover:text-zinc-300">
                        <div className="w-10 h-10 rounded-xl bg-zinc-900 flex items-center justify-center text-zinc-400 group-hover:text-yellow-400 transition">
                          <Upload className="w-5 h-5" />
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-xs font-bold text-zinc-300 block">
                            Click to Upload Image
                          </span>
                          <span className="text-[10px] text-zinc-500 block">
                            PNG, JPG or WEBP (Max 5MB)
                          </span>
                        </div>
                      </div>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                  </div>

                  {formImagePreview && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFormImagePreview('');
                        setFormImageFile(null);
                      }}
                      className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer pt-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remove image</span>
                    </button>
                  )}
                </div>

                {/* Recipe Name & Notes */}
                <div className="md:col-span-2 space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block">
                        Recipe Name <span className="text-yellow-400">*</span>
                      </label>
                      <span className="text-[11px] text-zinc-400">
                        Select existing recipe to autofill or type a new name
                      </span>
                    </div>

                    <div className="space-y-2">
                      {recipes.length > 0 && (
                        <select
                          value={selectedPrefillRecipeId}
                          onChange={(e) => handleSelectExistingRecipeToPrefill(e.target.value)}
                          className="w-full bg-zinc-950 text-xs text-yellow-400 font-semibold px-3 py-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer shadow-inner"
                        >
                          <option value="">-- Choose Existing Recipe to Autofill (or Create New) --</option>
                          {recipes.map((r) => (
                            <option key={r.id} value={r.id}>
                              📋 {r.name} (Base Cost: ₹{r.totalCost}, {r.ingredients?.length || 0} ingredients)
                            </option>
                          ))}
                        </select>
                      )}

                      <input
                        type="text"
                        placeholder="e.g. Butter Chicken Masala, Paneer Tikka Roll"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        className="w-full bg-zinc-900 text-sm text-white px-4 py-2.5 rounded-2xl border border-zinc-800 focus:outline-none focus:border-yellow-400 transition font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1.5">
                      Description & Preparation Notes
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Brief culinary notes, cooking instructions or serving size..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      className="w-full bg-zinc-900 text-xs text-white p-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 transition"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION B: INVENTORY INGREDIENTS & STOCK CONSUMPTION BUILDER */}
              <div className="bg-zinc-900/50 border border-zinc-900 rounded-3xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-yellow-400" />
                    <h3 className="text-sm font-bold text-white">
                      Add Inventories & Consumption Tracking
                    </h3>
                  </div>
                  <span className="text-xs text-zinc-400">
                    Enter remaining stock or units consumed to calculate automatically
                  </span>
                </div>

                {/* Input Builder Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                  {/* Inventory Item Select with Clear Current Stock */}
                  <div className="lg:col-span-2">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
                      Inventory Item
                    </label>
                    <select
                      value={selectedInvItemId}
                      onChange={(e) => handleSelectInventoryItem(e.target.value)}
                      className="w-full bg-zinc-950 text-xs text-white font-medium py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
                    >
                      <option value="">-- Choose Inventory Item --</option>
                      {inventoryOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name} — Current Stock: {opt.availableStock} {opt.unit}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Starting Stock (Display/Pre-filled) */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
                      Starting Stock
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={tempStartingStock}
                      onChange={(e) => handleStartingStockChange(e.target.value)}
                      className="w-full bg-zinc-950 text-xs text-zinc-300 font-mono py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400"
                    />
                  </div>

                  {/* Remaining Stock Input */}
                  <div>
                    <label className="text-[11px] font-bold text-yellow-400 uppercase tracking-wider block mb-1">
                      Remaining Stock
                    </label>
                    <input
                      type="number"
                      placeholder="Enter remaining..."
                      value={tempRemainingStock}
                      onChange={(e) => handleRemainingStockChange(e.target.value)}
                      className="w-full bg-zinc-950 text-xs text-yellow-400 font-bold py-2 px-3 rounded-xl border border-yellow-400/40 focus:outline-none focus:border-yellow-400"
                    />
                  </div>

                  {/* Consumed Units (Auto-calculated or Manual) */}
                  <div>
                    <label className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider block mb-1">
                      Units Consumed
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        placeholder="Consumed..."
                        value={tempConsumedUnits}
                        onChange={(e) => handleConsumedUnitsChange(e.target.value)}
                        className="w-full bg-zinc-950 text-xs text-cyan-400 font-black py-2 px-2.5 rounded-xl border border-cyan-400/40 focus:outline-none focus:border-cyan-400"
                      />
                      {/* INTERACTIVE INGREDIENT UNIT DROPDOWN */}
                      <select
                        value={tempUnit}
                        onChange={(e) => handleUnitChange(e.target.value)}
                        disabled={!selectedInvItemId}
                        className={`px-2 py-2 bg-zinc-950 text-xs font-bold text-center rounded-xl border transition cursor-pointer min-w-[64px] focus:outline-none focus:border-yellow-400 shadow-inner ${
                          selectedInvItemId && tempUnit ? 'text-yellow-400 font-black border-yellow-400/40' : 'text-zinc-600 border-zinc-800'
                        }`}
                        title="Measurement unit (e.g. kg, gm, litre, ml, piece)"
                      >
                        {!selectedInvItemId && <option value="">--</option>}
                        {unitOptions.map((u) => (
                          <option key={u} value={u} className="bg-zinc-900 text-white font-semibold">
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Add Ingredient Button */}
                  <div>
                    <button
                      type="button"
                      onClick={handleAddIngredient}
                      className="w-full bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs py-2 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {/* Added Ingredients Table */}
                <div className="border border-zinc-800/80 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-zinc-950 text-zinc-400 text-[10px] font-bold uppercase tracking-wider border-b border-zinc-800">
                        <th className="py-2.5 px-3">Ingredient</th>
                        <th className="py-2.5 px-3 text-right">Starting Stock</th>
                        <th className="py-2.5 px-3 text-right text-yellow-400">Remaining</th>
                        <th className="py-2.5 px-3 text-right text-cyan-400">Consumed</th>
                        <th className="py-2.5 px-3 text-right">Unit Rate</th>
                        <th className="py-2.5 px-3 text-right">Cost</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 bg-zinc-950/40">
                      {formIngredients.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-zinc-500">
                            No inventory items added yet. Select an item above to add.
                          </td>
                        </tr>
                      ) : (
                        formIngredients.map((ing, idx) => (
                          <tr key={idx} className="hover:bg-zinc-900/40 transition">
                            <td className="py-2.5 px-3 font-semibold text-white">
                              {ing.ingredientName}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-zinc-400">
                              {ing.startingStock} {ing.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-yellow-400">
                              {ing.remainingStock} {ing.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-cyan-400">
                              {ing.consumedUnits} {ing.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-zinc-400">
                              ₹{ing.costPerUnit}/{ing.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-white">
                              ₹{ing.subtotalCost}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveIngredient(idx)}
                                className="p-1 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Recipe Total Cost Banner */}
                <div className="flex items-center justify-between p-4 bg-zinc-950 border border-yellow-400/20 rounded-2xl shadow-lg">
                  <div className="flex items-center gap-2 text-zinc-300 text-xs font-semibold">
                    <Calculator className="w-4 h-4 text-yellow-400" />
                    <span>Total Cost of Recipe (Sum of Ingredients):</span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl md:text-2xl font-black text-yellow-400">
                      {formatPreciseINR(currentTotalCost)}
                    </span>
                    <span className="text-[11px] text-zinc-400 font-medium">base cost</span>
                  </div>
                </div>
              </div>

              {/* SECTION C: BATCH YIELD, VOLUME & UNIT COST MODELING (Replaces Variants) */}
              <div className="bg-zinc-900/50 border border-zinc-900 rounded-3xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-bold text-white">
                      Batch Yield Volume & Unit Cost Modeling
                    </h3>
                  </div>
                  <span className="text-xs text-zinc-400">
                    Specify the total output volume to calculate unit cost and manage incoming kitchen stock
                  </span>
                </div>

                {/* Batch Yield & Unit Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  {/* Yield Volume */}
                  <div>
                    <label className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider block mb-1">
                      Batch Yield / Output Volume <span className="text-yellow-400">*</span>
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder="e.g. 5, 10, 50"
                      value={formYieldVolume}
                      onChange={(e) => setFormYieldVolume(e.target.value)}
                      className="w-full bg-zinc-950 text-sm text-cyan-400 font-black px-3.5 py-2.5 rounded-xl border border-cyan-400/40 focus:outline-none focus:border-cyan-400 font-mono"
                    />
                  </div>

                  {/* Batch Unit Selector */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                      Unit of Measurement <span className="text-yellow-400">*</span>
                    </label>
                    <select
                      value={normalizeUnit(formUnit)}
                      onChange={(e) => setFormUnit(e.target.value)}
                      className="w-full bg-zinc-950 text-xs text-white font-semibold px-3.5 py-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
                    >
                      <option value="kg">kg (Kilogram)</option>
                      <option value="gm">gm (Gram)</option>
                      <option value="litre">litre (Litre)</option>
                      <option value="piece">piece (Piece)</option>
                      <option value="ml">ml (Millilitre)</option>
                      <option value="portion">portion (Portion)</option>
                    </select>
                  </div>

                  {/* Preparation / Formulation Date */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                      Batch Preparation Date
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={formPreparationDate}
                        onChange={(e) => setFormPreparationDate(e.target.value)}
                        className="w-full bg-zinc-950 text-xs text-zinc-200 font-mono px-3.5 py-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Unit Cost Breakdown Card */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="p-3 bg-zinc-950 border border-zinc-800/80 rounded-xl space-y-0.5">
                    <span className="text-[10px] uppercase font-bold text-zinc-500">Total Recipe Batch Cost</span>
                    <div className="text-base font-black text-white font-mono">{formatPreciseINR(currentTotalCost)}</div>
                  </div>

                  <div className="p-3 bg-zinc-950 border border-zinc-800/80 rounded-xl space-y-0.5">
                    <span className="text-[10px] uppercase font-bold text-zinc-500">Total Output Volume</span>
                    <div className="text-base font-black text-cyan-400 font-mono">
                      {parseFloat(formYieldVolume) || 0} {normalizeUnit(formUnit)}
                    </div>
                  </div>

                  <div className="p-3 bg-zinc-950 border border-yellow-400/30 rounded-xl space-y-0.5 shadow-lg shadow-yellow-400/5">
                    <span className="text-[10px] uppercase font-bold text-yellow-400">Calculated Cost Per Unit</span>
                    <div className="text-lg font-black text-yellow-400 font-mono">
                      {formatPreciseINR(calculatedCostPerUnit)} <span className="text-xs font-normal text-zinc-400">/ {normalizeUnit(formUnit)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Actions (Save & Cancel) */}
            <div className="p-6 border-t border-zinc-900 bg-zinc-950 flex items-center justify-end gap-3 sticky bottom-0 z-20">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold text-zinc-400 hover:text-white hover:bg-zinc-900 transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveRecipe}
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs md:text-sm shadow-lg shadow-yellow-400/20 transition-all transform active:scale-95 cursor-pointer flex items-center gap-2"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin text-black" />}
                <span>{editingRecipeId ? 'Save Changes' : 'Save Recipe'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          6. QUICK INCOMING BATCH / RESTOCK MODAL (TRIGGERED ON CONTAINER CLICK)
          ========================================================================= */}
      {isIncomingModalOpen && activeIncomingRecipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-zinc-900 bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400">
                  <Droplets className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base md:text-lg font-black text-white">
                    Add Incoming Batch
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Restock recipe: <span className="text-white font-bold">{activeIncomingRecipe.name}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsIncomingModalOpen(false)}
                className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-xl transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto max-h-[75vh]">
              {/* Current Reservoir Status */}
              <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-zinc-400 block">Current Stock</span>
                  <div className="text-lg font-black text-white font-mono">
                    {activeIncomingRecipe.currentStock ?? activeIncomingRecipe.yieldVolume ?? 0}{' '}
                    <span className="text-xs text-cyan-400 font-semibold">{incomingUnit}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-zinc-400 block">Unit Cost</span>
                  <div className="text-sm font-bold text-yellow-400 font-mono">
                    ₹{activeIncomingRecipe.costPerUnit || (activeIncomingRecipe.totalCost / (activeIncomingRecipe.yieldVolume || 1)).toFixed(2)} / {incomingUnit}
                  </div>
                </div>
              </div>

              {/* Incoming Volume & Unit Type Dropdown Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-cyan-400 uppercase tracking-wider block mb-1">
                    Incoming Volume <span className="text-yellow-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    placeholder="e.g. 50"
                    value={incomingVolume}
                    onChange={(e) => setIncomingVolume(e.target.value)}
                    className="w-full bg-zinc-900 text-sm text-cyan-400 font-black px-3.5 py-2.5 rounded-xl border border-cyan-400/40 focus:outline-none focus:border-cyan-400 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                    Unit Type <span className="text-yellow-400">*</span>
                  </label>
                  <select
                    value={normalizeUnit(incomingUnit)}
                    onChange={(e) => setIncomingUnit(e.target.value)}
                    className="w-full bg-zinc-900 text-xs text-white font-bold px-3.5 py-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-cyan-400 cursor-pointer"
                  >
                    <option value="kg">kg (Kilogram)</option>
                    <option value="gm">gm (Gram)</option>
                    <option value="litre">litre (Litre)</option>
                    <option value="piece">piece (Piece)</option>
                    <option value="ml">ml (Millilitre)</option>
                    <option value="portion">portion (Portion)</option>
                  </select>
                </div>
              </div>

              {/* Incoming Date */}
              <div>
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                  Preparation / Incoming Date
                </label>
                <input
                  type="date"
                  value={incomingDate}
                  onChange={(e) => setIncomingDate(e.target.value)}
                  className="w-full bg-zinc-900 text-xs text-white px-3.5 py-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-cyan-400 font-mono cursor-pointer"
                />
              </div>

              {/* Notes / Reference */}
              <div>
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                  Batch Notes / Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g. Morning fresh kitchen batch, weekend prep"
                  value={incomingNotes}
                  onChange={(e) => setIncomingNotes(e.target.value)}
                  className="w-full bg-zinc-900 text-xs text-white px-3.5 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Projected Stock Calculation */}
              <div className="p-3.5 bg-cyan-950/30 border border-cyan-500/30 rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Projected Reservoir Stock:</span>
                  <span className="text-sm font-black text-white font-mono">
                    {Math.round(((activeIncomingRecipe.currentStock ?? activeIncomingRecipe.yieldVolume ?? 0) + (parseFloat(incomingVolume) || 0)) * 100) / 100}{' '}
                    {incomingUnit}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-cyan-500/20">
                  <span className="text-zinc-400">Batch Inventory Value:</span>
                  <span className="text-sm font-black text-cyan-400 font-mono">
                    {formatPreciseINR((parseFloat(incomingVolume) || 0) * (activeIncomingRecipe.costPerUnit || (activeIncomingRecipe.totalCost / (activeIncomingRecipe.yieldVolume || 1))))}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-zinc-900 bg-zinc-950 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsIncomingModalOpen(false)}
                disabled={isSubmittingIncoming}
                className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-400 hover:text-white hover:bg-zinc-900 transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleRecordIncomingBatch}
                disabled={isSubmittingIncoming}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-bold text-xs shadow-lg shadow-cyan-400/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
              >
                {isSubmittingIncoming && <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />}
                <span>Record Incoming Stock</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          7. SELL RECIPE MODAL (SOLD & WASTAGE)
          ========================================================================= */}
      {isSellModalOpen && activeSellRecipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-zinc-900 bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base md:text-lg font-black text-white">
                    Sell Recipe: {activeSellRecipe.name}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Stock: <span className="text-cyan-400 font-bold">{activeSellRecipe.currentStock ?? activeSellRecipe.yieldVolume ?? 0} {activeSellRecipe.unit || 'units'}</span> • Cost: <span className="text-yellow-400 font-bold">{formatPreciseINR(activeSellRecipe.costPerUnit || (activeSellRecipe.totalCost / (activeSellRecipe.yieldVolume || 1)))}/{activeSellRecipe.unit || 'unit'}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsSellModalOpen(false)}
                className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-xl transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto max-h-[75vh]">
              {/* Transaction Type Tabs */}
              <div>
                <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-2">
                  Transaction Type
                </label>
                <div className="grid grid-cols-2 gap-2 bg-zinc-900/60 p-1.5 rounded-2xl border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setSellType('SOLD')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      sellType === 'SOLD'
                        ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Sold Units</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSellType('WASTAGE')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      sellType === 'WASTAGE'
                        ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <TrendingDown className="w-3.5 h-3.5" />
                    <span>Wastage / Expired</span>
                  </button>
                </div>
              </div>

              {/* TAB 1: SOLD */}
              {sellType === 'SOLD' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                      Units Sold ({activeSellRecipe.unit || 'units'}) <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder="e.g. 1, 2, 5"
                      value={sellUnits}
                      onChange={(e) => setSellUnits(e.target.value)}
                      className="w-full bg-zinc-900 text-sm text-white px-3.5 py-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-emerald-400 font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                      Total Selling Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder={`Default: ₹${(parseFloat(sellUnits) || 0) * (activeSellRecipe.totalCost || 0)}`}
                      value={sellCustomAmount}
                      onChange={(e) => setSellCustomAmount(e.target.value)}
                      className="w-full bg-zinc-900 text-sm text-yellow-400 px-3.5 py-2.5 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 font-black font-mono"
                    />
                    <span className="text-[11px] text-zinc-500 mt-1 block">
                      Calculated from units sold & recipe rate. You can customize the total amount received.
                    </span>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                      Notes / Reference
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Direct walk-in sale, phone order, catering"
                      value={sellNotes}
                      onChange={(e) => setSellNotes(e.target.value)}
                      className="w-full bg-zinc-900 text-xs text-white px-3.5 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  {/* Summary Box */}
                  <div className="p-3.5 bg-emerald-950/20 border border-emerald-500/20 rounded-2xl flex items-center justify-between">
                    <span className="text-xs text-emerald-300 font-medium">Recorded Sale Total:</span>
                    <span className="text-lg font-black text-emerald-400 font-mono">
                      {formatPreciseINR(computedSellAmount)}
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 2: WASTAGE / EXPIRED */}
              {sellType === 'WASTAGE' && (
                <div className="space-y-3">
                  <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-2xl text-xs text-zinc-300 space-y-1">
                    <span className="font-bold text-yellow-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Automatic Wastage Calculation
                    </span>
                    <p className="text-zinc-400 text-[11px]">
                      Enter the remaining stock in the kitchen. The system will automatically calculate the consumed/wasted units:
                      <span className="block font-mono text-zinc-300 mt-0.5">
                        Wastage Units = Starting Stock - Remaining Stock
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">
                        Starting Stock ({activeSellRecipe.unit || 'units'})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="10"
                        value={sellStartingStock}
                        onChange={(e) => setSellStartingStock(e.target.value)}
                        className="w-full bg-zinc-900 text-xs text-white px-3 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-yellow-400 font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-rose-400 uppercase tracking-wider block mb-1">
                        Remaining Stock in Kitchen <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="Enter remaining..."
                        value={sellRemainingStock}
                        onChange={(e) => setSellRemainingStock(e.target.value)}
                        className="w-full bg-zinc-900 text-xs text-rose-400 px-3 py-2 rounded-xl border border-rose-500/40 focus:outline-none focus:border-rose-400 font-mono font-bold"
                      />
                    </div>
                  </div>

                  {/* Calculated Wastage Result Card */}
                  <div className="p-3.5 bg-rose-950/20 border border-rose-500/30 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Calculated Wastage Units:</span>
                      <span className="text-sm font-black text-rose-400 font-mono">
                        {computedWastageUnits} {activeSellRecipe.unit || 'units'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-rose-500/20">
                      <span className="text-zinc-400">Estimated Wastage Cost:</span>
                      <span className="text-sm font-black text-yellow-400 font-mono">
                        {formatPreciseINR(computedSellAmount)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block mb-1">
                      Reason / Notes
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Expired batch, spoiled, kitchen spill, end of day discard"
                      value={sellNotes}
                      onChange={(e) => setSellNotes(e.target.value)}
                      className="w-full bg-zinc-900 text-xs text-white px-3.5 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-rose-400"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-zinc-900 bg-zinc-950 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsSellModalOpen(false)}
                disabled={isSubmittingSell}
                className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-400 hover:text-white hover:bg-zinc-900 transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleRecordTransaction}
                disabled={isSubmittingSell}
                className={`px-5 py-2 rounded-xl font-bold text-xs shadow-lg transition-all flex items-center gap-2 cursor-pointer ${
                  sellType === 'SOLD'
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-black shadow-emerald-400/20'
                    : 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20'
                }`}
              >
                {isSubmittingSell && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {sellType === 'SOLD'
                    ? `Record Sale (${formatPreciseINR(computedSellAmount)})`
                    : `Record Wastage (${computedWastageUnits} ${activeSellRecipe.unit || 'units'})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          8. TRANSACTION HISTORY MODAL (INCOMING, SOLD & WASTAGE DETAILS TABLE)
          ========================================================================= */}
      {isHistoryModalOpen && activeHistoryRecipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-8 max-h-[88vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-zinc-900 bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base md:text-lg font-black text-white">
                    Transaction History: {activeHistoryRecipe.name}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Detailed log of incoming batches, units sold, and kitchen wastage
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-xl transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto scrollbar-thin">
              {/* Summary Badges: Incoming, Sold, Wastage */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Incoming Batch Summary */}
                <div className="p-4 rounded-2xl bg-cyan-950/20 border border-cyan-500/20 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
                      Total Incoming
                    </span>
                    <Droplets className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <span className="text-xl font-black text-white font-mono">
                      {historySummary.incomingUnits} <span className="text-xs font-normal text-zinc-400">{activeHistoryRecipe.unit || 'units'}</span>
                    </span>
                    <span className="text-sm font-black text-cyan-400 font-mono">
                      {formatPreciseINR(historySummary.incomingAmount)}
                    </span>
                  </div>
                </div>

                {/* Sold Summary */}
                <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/20 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                      Total Sold
                    </span>
                    <ShoppingBag className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <span className="text-xl font-black text-white font-mono">
                      {historySummary.soldUnits} <span className="text-xs font-normal text-zinc-400">{activeHistoryRecipe.unit || 'units'}</span>
                    </span>
                    <span className="text-sm font-black text-emerald-400 font-mono">
                      {formatPreciseINR(historySummary.soldAmount)}
                    </span>
                  </div>
                </div>

                {/* Wastage Summary */}
                <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/20 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-rose-400 uppercase tracking-wider">
                      Total Wastage
                    </span>
                    <TrendingDown className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <span className="text-xl font-black text-white font-mono">
                      {historySummary.wastageUnits} <span className="text-xs font-normal text-zinc-400">{activeHistoryRecipe.unit || 'units'}</span>
                    </span>
                    <span className="text-sm font-black text-rose-400 font-mono">
                      {formatPreciseINR(historySummary.wastageAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 border-b border-zinc-900 pb-3">
                <button
                  type="button"
                  onClick={() => setHistoryFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    historyFilter === 'ALL'
                      ? 'bg-yellow-400 text-black'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  All ({historyTransactions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('INCOMING')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    historyFilter === 'INCOMING'
                      ? 'bg-cyan-400 text-black'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  Incoming ({historyTransactions.filter((t) => t.transactionType === 'INCOMING').length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('SOLD')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    historyFilter === 'SOLD'
                      ? 'bg-emerald-400 text-black'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  Sold ({historyTransactions.filter((t) => t.transactionType === 'SOLD').length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('WASTAGE')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    historyFilter === 'WASTAGE'
                      ? 'bg-rose-500 text-white'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  Wastage ({historyTransactions.filter((t) => t.transactionType === 'WASTAGE').length})
                </button>
              </div>

              {/* Transactions Table */}
              {isLoadingHistory ? (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-yellow-400 animate-spin" />
                  <p className="text-xs text-zinc-400">Loading transactions...</p>
                </div>
              ) : filteredHistoryTransactions.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-zinc-800 rounded-2xl">
                  <History className="w-8 h-8 text-zinc-600" />
                  <p className="text-xs text-zinc-400">No transactions recorded for this recipe.</p>
                </div>
              ) : (
                <div className="border border-zinc-800 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-zinc-900/80 text-zinc-400 text-[10px] font-bold uppercase tracking-wider border-b border-zinc-800">
                        <th className="py-2.5 px-3">Date & Time</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3 text-right">Volume / Units</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                        <th className="py-2.5 px-3">Details / Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900 bg-zinc-950/40">
                      {filteredHistoryTransactions.map((tx, idx) => (
                        <tr key={tx.id || idx} className="hover:bg-zinc-900/30 transition">
                          <td className="py-2.5 px-3 text-zinc-400 whitespace-nowrap font-mono text-[11px]">
                            {tx.date
                              ? tx.date
                              : tx.timestamp
                              ? new Date(tx.timestamp).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            {tx.transactionType === 'INCOMING' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                Incoming
                              </span>
                            ) : tx.transactionType === 'SOLD' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                Sold
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                Wastage
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                            {tx.units} <span className="text-[10px] font-normal text-zinc-400">{activeHistoryRecipe.unit || ''}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-yellow-400">
                            {formatPreciseINR(tx.amount || 0)}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-300">
                            <div className="flex flex-col">
                              {tx.orderNumber && (
                                <span className="text-[10px] font-bold text-cyan-400 font-mono">
                                  Order #{tx.orderNumber}
                                </span>
                              )}
                              <span className="text-[11px] text-zinc-400 truncate max-w-xs">
                                {tx.notes || (tx.transactionType === 'INCOMING' ? 'Incoming Restock' : tx.transactionType === 'SOLD' ? 'Kitchen Sold' : 'Kitchen Wastage')}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-zinc-900 bg-zinc-950 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-400 hover:text-white hover:bg-zinc-900 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RecipeEngine;
