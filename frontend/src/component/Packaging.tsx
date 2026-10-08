import React, { useState, useEffect, useRef } from 'react';
import {
  Package,
  Plus,
  Search,
  CheckCircle2,
  Loader2,
  Trash2,
  Edit2,
  Upload,
  X,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
  Eye,
  ChevronDown,
  History,
  Calendar,
  AlertTriangle,
  SlidersHorizontal,
  RotateCcw,
  Bell,
  Volume2,
  Play,
  Pause,
  Music
} from 'lucide-react';
import {
  fetchPackagingAll,
  fetchPackagingStats,
  fetchPackagingContainerHistory,
  addPackaging,
  updatePackaging,
  togglePackagingStatus,
  deletePackaging,
  reportPackagingDamage,
  uploadPackagingAlarmAudio,
  fetchActivePackagingAlarms,
  getFullMediaUrl
} from '../apiConfig';

export interface PackagingItem {
  id: number;
  name: string;
  unitSize: number;
  unitType: string;
  totalPrice: number;
  pricePerPiece: number;
  currentStock: number;
  totalPurchased: number;
  totalUsed: number;
  isActive: boolean;
  imageUrl?: string;
  createdAt: string;
  prevPricePerPiece?: number | null;
  priceDiff?: number | null;
  pricePercentChange?: number | null;
  priceTrend?: 'increased' | 'decreased' | 'unchanged' | 'none';
  stockReminder?: number | null;
  alarmDismissed?: boolean;
  isCover?: boolean;
}

export interface PackagingStats {
  totalContainers: number;
  totalPurchased: number;
  totalSold: number;
  currentStock: number;
  totalSpent: number;
}

export interface PackagingPurchaseRecord {
  id: number;
  packagingItemId: number;
  packagingItemName: string;
  unitSize: number;
  unitType: string;
  totalPrice: number;
  pricePerPiece: number;
  imageUrl?: string;
  timestamp: string;
  createdAt: string;
}

export interface ContainerHistoryData {
  containerId: number;
  containerName: string;
  unitType: string;
  totalPurchasedCount: number;
  totalAmountInvested: number;
  currentStock: number;
  purchases: PackagingPurchaseRecord[];
}

const PackagingComponent: React.FC = () => {
  // Data States
  const [packagingItems, setPackagingItems] = useState<PackagingItem[]>([]);
  const [stats, setStats] = useState<PackagingStats>({
    totalContainers: 0,
    totalPurchased: 0,
    totalSold: 0,
    currentStock: 0,
    totalSpent: 0
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filter States
  const [isFilterModalOpen, setIsFilterModalOpen] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [stockLessThanFilter, setStockLessThanFilter] = useState<string>('');

  // Container Stock Analysis Card state
  const [selectedLookupContainer, setSelectedLookupContainer] = useState<PackagingItem | null>(null);
  const [isAnalysisDropdownOpen, setIsAnalysisDropdownOpen] = useState<boolean>(false);
  const [analysisSearch, setAnalysisSearch] = useState<string>('');
  const [isCarouselPaused, setIsCarouselPaused] = useState<boolean>(false);
  const analysisDropdownRef = useRef<HTMLDivElement>(null);

  // Add Packaging Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [formUseCustomDate, setFormUseCustomDate] = useState<boolean>(false);
  const [formCustomDate, setFormCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formContainer, setFormContainer] = useState<string>('');
  const [isAddingCustomContainer, setIsAddingCustomContainer] = useState<boolean>(false);
  const [customContainerInput, setCustomContainerInput] = useState<string>('');
  const [selectedContainerItem, setSelectedContainerItem] = useState<PackagingItem | null>(null);
  const [formUnitSize, setFormUnitSize] = useState<string>('');
  const [formUnitType, setFormUnitType] = useState<string>('Piece');
  const [formTotalPrice, setFormTotalPrice] = useState<string>('');
  const [formImageFile, setFormImageFile] = useState<File | null>(null);
  const [formImagePreview, setFormImagePreview] = useState<string>('');
  const [formIsCover, setFormIsCover] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Report Damage Modal States
  const [isDamageModalOpen, setIsDamageModalOpen] = useState<boolean>(false);
  const [damageContainerId, setDamageContainerId] = useState<number | null>(null);
  const [damageCount, setDamageCount] = useState<string>('');
  const [damageReason, setDamageReason] = useState<string>('');
  const [damageUseCustomDate, setDamageUseCustomDate] = useState<boolean>(false);
  const [damageCustomDate, setDamageCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isSubmittingDamage, setIsSubmittingDamage] = useState<boolean>(false);

  // Edit Modal States
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<PackagingItem | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [editIsCover, setEditIsCover] = useState<boolean>(false);
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string>('');
  const [editStockReminder, setEditStockReminder] = useState<string>('');

  // Set Alarm Modal States
  const [isAlarmModalOpen, setIsAlarmModalOpen] = useState<boolean>(false);
  const [alarmAudioFile, setAlarmAudioFile] = useState<File | null>(null);
  const [alarmAudioPreviewUrl, setAlarmAudioPreviewUrl] = useState<string>('');
  const [currentSavedAudioUrl, setCurrentSavedAudioUrl] = useState<string>('');
  const [currentSavedAudioName, setCurrentSavedAudioName] = useState<string>('');
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const [isPlayingSavedAudio, setIsPlayingSavedAudio] = useState<boolean>(false);
  const [isUploadingAlarm, setIsUploadingAlarm] = useState<boolean>(false);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const savedAudioRef = useRef<HTMLAudioElement | null>(null);

  // History Modal States
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);
  const [historyData, setHistoryData] = useState<ContainerHistoryData | null>(null);

  // Image Lightbox Modal
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Toast trigger
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Close analysis dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (analysisDropdownRef.current && !analysisDropdownRef.current.contains(event.target as Node)) {
        setIsAnalysisDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load Packaging Data & Stats
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [items, statsData] = await Promise.all([
        fetchPackagingAll(),
        fetchPackagingStats()
      ]);
      setPackagingItems(items || []);
      setStats(statsData || {
        totalContainers: 0,
        totalPurchased: 0,
        totalSold: 0,
        currentStock: 0,
        totalSpent: 0
      });

      // Default select first container if none selected
      if (items && items.length > 0) {
        setSelectedLookupContainer(prev => {
          if (prev && items.some((p: PackagingItem) => p.id === prev.id)) {
            return items.find((p: PackagingItem) => p.id === prev.id) || items[0];
          }
          return items[0];
        });
      }
    } catch (err: any) {
      console.error('Failed to load packaging data', err);
      triggerToast(err.message || 'Failed to load packaging data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    loadAlarmSettings();
  }, []);

  // Auto-rotate selected item in Card 2 carousel
  useEffect(() => {
    if (packagingItems.length <= 1 || isCarouselPaused || isAnalysisDropdownOpen) return;

    const interval = setInterval(() => {
      setSelectedLookupContainer(prev => {
        if (!prev) return packagingItems[0];
        const currentIndex = packagingItems.findIndex(p => p.id === prev.id);
        const nextIndex = (currentIndex + 1) % packagingItems.length;
        return packagingItems[nextIndex];
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [packagingItems, isCarouselPaused, isAnalysisDropdownOpen]);

  // Auto-calculated price per piece in Add Form
  const parsedUnitSize = parseFloat(formUnitSize) || 0;
  const parsedTotalPrice = parseFloat(formTotalPrice) || 0;
  const calculatedPricePerPiece = parsedUnitSize > 0 ? (parsedTotalPrice / parsedUnitSize) : 0;

  // Real-time price trend calculation for Add Packaging modal
  const newPackagingTrendInfo = React.useMemo(() => {
    if (isAddingCustomContainer || !selectedContainerItem) {
      if (calculatedPricePerPiece <= 0) return null;
      return {
        currentRate: calculatedPricePerPiece,
        prevRate: null,
        priceDiff: null,
        pricePercentChange: null,
        priceTrend: 'none' as const,
        isFirstPurchase: true
      };
    }

    if (calculatedPricePerPiece <= 0) return null;

    const prevRate = selectedContainerItem.pricePerPiece;
    if (!prevRate || prevRate <= 0) {
      return {
        currentRate: calculatedPricePerPiece,
        prevRate: null,
        priceDiff: null,
        pricePercentChange: null,
        priceTrend: 'none' as const,
        isFirstPurchase: true
      };
    }

    const priceDiff = calculatedPricePerPiece - prevRate;
    const pricePercentChange = ((calculatedPricePerPiece - prevRate) / prevRate) * 100;
    let priceTrend: 'increased' | 'decreased' | 'unchanged' = 'unchanged';
    if (priceDiff > 0.005) {
      priceTrend = 'increased';
    } else if (priceDiff < -0.005) {
      priceTrend = 'decreased';
    } else {
      priceTrend = 'unchanged';
    }

    return {
      currentRate: calculatedPricePerPiece,
      prevRate,
      priceDiff,
      pricePercentChange,
      priceTrend,
      isFirstPurchase: false
    };
  }, [isAddingCustomContainer, selectedContainerItem, calculatedPricePerPiece]);

  // Filtered analysis items for dropdown search
  const filteredAnalysisItems = packagingItems.filter(item =>
    item.name.toLowerCase().includes(analysisSearch.toLowerCase())
  );

  // Handle Add Image change (Upload Bill Image)
  const handleAddImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        triggerToast('Image is too large (max 5MB)');
        return;
      }
      setFormImageFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setFormImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Edit Image change
  const handleEditImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        triggerToast('Image is too large (max 5MB)');
        return;
      }
      setEditImageFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setEditImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Add Form Submit
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nameToSave = isAddingCustomContainer
      ? customContainerInput.trim()
      : formContainer.trim();

    if (!nameToSave) {
      triggerToast('Container name is required!');
      return;
    }

    if (parsedUnitSize <= 0) {
      triggerToast('Unit size must be greater than 0!');
      return;
    }

    if (parsedTotalPrice < 0) {
      triggerToast('Total price must be valid!');
      return;
    }

    const payload = {
      name: nameToSave,
      unitSize: parsedUnitSize,
      unitType: formUnitType,
      totalPrice: parsedTotalPrice,
      pricePerPiece: calculatedPricePerPiece,
      isCustomDate: formUseCustomDate ? 'true' : 'false',
      timestamp: formUseCustomDate ? formCustomDate : undefined,
      isCover: formIsCover
    };

    setIsSubmitting(true);
    try {
      const res = await addPackaging(payload, formImageFile);
      triggerToast(res.message || 'Packaging container saved successfully');
      
      // Reset form
      setFormContainer('');
      setIsAddingCustomContainer(false);
      setCustomContainerInput('');
      setSelectedContainerItem(null);
      setFormUnitSize('');
      setFormUnitType('Piece');
      setFormTotalPrice('');
      setFormUseCustomDate(false);
      setFormCustomDate(new Date().toISOString().split('T')[0]);
      setFormImageFile(null);
      setFormImagePreview('');
      setFormIsCover(false);
      setIsAddModalOpen(false);

      await loadData();
    } catch (err: any) {
      triggerToast(err.message || 'Failed to save packaging');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Report Damage Submit
  const handleReportDamageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!damageContainerId) {
      triggerToast('Please select a container!');
      return;
    }

    const count = parseFloat(damageCount);
    if (isNaN(count) || count <= 0) {
      triggerToast('Damaged unit count must be greater than 0!');
      return;
    }

    const selectedItem = packagingItems.find(p => p.id === damageContainerId);
    if (!selectedItem) {
      triggerToast('Selected container not found!');
      return;
    }

    if (count > selectedItem.currentStock) {
      triggerToast(`Cannot report damage greater than available stock (${selectedItem.currentStock} ${selectedItem.unitType})!`);
      return;
    }

    const payload = {
      packagingItemId: damageContainerId,
      name: selectedItem.name,
      quantity: count,
      unitType: selectedItem.unitType,
      reason: damageReason.trim() || undefined,
      isCustomDate: damageUseCustomDate ? 'true' : 'false',
      timestamp: damageUseCustomDate ? damageCustomDate : undefined
    };

    setIsSubmittingDamage(true);
    try {
      const res = await reportPackagingDamage(payload);
      triggerToast(res.message || `Damage reported: ${count} ${selectedItem.unitType} subtracted from stock`);
      
      // Reset form & close modal
      setIsDamageModalOpen(false);
      setDamageCount('');
      setDamageReason('');
      setDamageUseCustomDate(false);
      setDamageCustomDate(new Date().toISOString().split('T')[0]);

      await loadData();
    } catch (err: any) {
      triggerToast(err.message || 'Failed to report damage');
    } finally {
      setIsSubmittingDamage(false);
    }
  };

  // Handle Open Edit Modal
  const handleOpenEdit = (item: PackagingItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditIsActive(item.isActive);
    setEditIsCover(item.isCover || false);
    setEditImageFile(null);
    setEditImagePreview(item.imageUrl || '');
    setEditStockReminder(
      item.stockReminder !== undefined && item.stockReminder !== null ? String(item.stockReminder) : ''
    );
    setIsEditModalOpen(true);
  };

  // Handle Edit Form Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    if (!editName.trim()) {
      triggerToast('Container name is required!');
      return;
    }

    const parsedReminder = editStockReminder.trim() !== '' ? parseFloat(editStockReminder) : null;
    const payload = {
      name: editName.trim(),
      isActive: editIsActive,
      isCover: editIsCover,
      stockReminder: parsedReminder !== null && !isNaN(parsedReminder) ? parsedReminder : null
    };

    setIsSubmitting(true);
    try {
      const res = await updatePackaging(editingItem.id, payload, editImageFile);
      triggerToast(res.message || 'Packaging container updated successfully');
      setIsEditModalOpen(false);
      setEditingItem(null);
      await loadData();
      window.dispatchEvent(new Event('packaging-stock-updated'));
    } catch (err: any) {
      triggerToast(err.message || 'Failed to update packaging');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Load Saved Alarm Settings
  const loadAlarmSettings = async () => {
    try {
      const data = await fetchActivePackagingAlarms();
      if (data && data.audioUrl) {
        setCurrentSavedAudioUrl(data.audioUrl);
        setCurrentSavedAudioName(data.audioOriginalName || 'Custom Alarm Audio');
      }
    } catch (e) {
      // Ignore
    }
  };

  const handleAlarmFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
        setIsPlayingPreview(false);
      }
      if (savedAudioRef.current) {
        savedAudioRef.current.pause();
        setIsPlayingSavedAudio(false);
      }
      setAlarmAudioFile(file);
      const url = URL.createObjectURL(file);
      setAlarmAudioPreviewUrl(url);
    }
  };

  const togglePlayAudioPreview = () => {
    if (!audioPreviewRef.current) return;
    if (isPlayingPreview) {
      audioPreviewRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      if (savedAudioRef.current && isPlayingSavedAudio) {
        savedAudioRef.current.pause();
        setIsPlayingSavedAudio(false);
      }
      audioPreviewRef.current.play().then(() => {
        setIsPlayingPreview(true);
      }).catch((err) => {
        console.error('Audio play error:', err);
      });
    }
  };

  const togglePlaySavedAudio = () => {
    if (!savedAudioRef.current) return;
    if (isPlayingSavedAudio) {
      savedAudioRef.current.pause();
      setIsPlayingSavedAudio(false);
    } else {
      if (audioPreviewRef.current && isPlayingPreview) {
        audioPreviewRef.current.pause();
        setIsPlayingPreview(false);
      }
      const fullUrl = getFullMediaUrl(currentSavedAudioUrl);
      if (savedAudioRef.current.src !== fullUrl) {
        savedAudioRef.current.src = fullUrl;
      }
      savedAudioRef.current.play().then(() => {
        setIsPlayingSavedAudio(true);
      }).catch((err) => {
        console.error('Saved audio play error:', err);
        setIsPlayingSavedAudio(false);
        triggerToast('Could not play saved alarm sound. Please check audio file.');
      });
    }
  };

  const handleSaveAlarmAudio = async () => {
    if (!alarmAudioFile) {
      triggerToast('Please select an audio file to upload first!');
      return;
    }
    setIsUploadingAlarm(true);
    try {
      const res = await uploadPackagingAlarmAudio(alarmAudioFile);
      triggerToast('Alarm sound uploaded and saved to DB successfully!');
      setCurrentSavedAudioUrl(res.message || '');
      setCurrentSavedAudioName(alarmAudioFile.name);
      setIsAlarmModalOpen(false);
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
        setIsPlayingPreview(false);
      }
      if (savedAudioRef.current) {
        savedAudioRef.current.pause();
        setIsPlayingSavedAudio(false);
      }
      setAlarmAudioFile(null);
      setAlarmAudioPreviewUrl('');
    } catch (err: any) {
      triggerToast(err.message || 'Failed to upload alarm audio');
    } finally {
      setIsUploadingAlarm(false);
    }
  };

  // Handle Open Purchase History Modal
  const handleOpenHistory = async (item: PackagingItem) => {
    setIsHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const res = await fetchPackagingContainerHistory(item.id);
      setHistoryData(res);
    } catch (err: any) {
      console.error('Failed to load container history', err);
      triggerToast(err.message || 'Failed to load purchase history');
    } finally {
      setHistoryLoading(false);
    }
  };

  // Handle Toggle Active Status
  const handleToggleStatus = async (item: PackagingItem) => {
    try {
      setPackagingItems(prev => prev.map(p => p.id === item.id ? { ...p, isActive: !p.isActive } : p));
      await togglePackagingStatus(item.id);
      triggerToast(`Container ${!item.isActive ? 'activated' : 'deactivated'}`);
      await loadData();
    } catch (err: any) {
      triggerToast(err.message || 'Failed to toggle status');
      loadData();
    }
  };

  // Handle Delete
  const handleDelete = async (id: number, name: string) => {
    if (window.confirm(`Are you sure you want to delete container "${name}"?`)) {
      try {
        await deletePackaging(id);
        triggerToast('Packaging container deleted successfully');
        await loadData();
      } catch (err: any) {
        triggerToast(err.message || 'Failed to delete packaging container');
      }
    }
  };

  // Filtered packaging items for Table
  const filteredItems = packagingItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.unitType.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL'
      ? true
      : statusFilter === 'ACTIVE'
      ? item.isActive
      : !item.isActive;

    const maxStock = stockLessThanFilter !== '' ? parseFloat(stockLessThanFilter) : null;
    const matchesStock = maxStock !== null && !isNaN(maxStock)
      ? item.currentStock <= maxStock
      : true;

    return matchesSearch && matchesStatus && matchesStock;
  });

  // Sorting: If stock is below or equal to 30, place on top of table in ascending order (0 first, 1, 4, 5, 19, etc.)
  const sortedFilteredItems = [...filteredItems].sort((a, b) => {
    const isLowA = a.currentStock <= 30;
    const isLowB = b.currentStock <= 30;

    if (isLowA && isLowB) {
      return a.currentStock - b.currentStock; // 0 first, 1, 2, ...
    }
    if (isLowA && !isLowB) return -1; // Low stock goes to top
    if (!isLowA && isLowB) return 1;

    return a.currentStock - b.currentStock;
  });

  const activeCount = packagingItems.filter(p => p.isActive).length;
  const inactiveCount = packagingItems.filter(p => !p.isActive).length;
  const utilizationPercent = stats.totalPurchased > 0 ? Math.min((stats.totalSold / stats.totalPurchased) * 100, 100) : 0;

  // Active filters count
  const activeFiltersCount = (statusFilter !== 'ALL' ? 1 : 0) + (stockLessThanFilter !== '' ? 1 : 0);

  // Selected container stock metrics
  const lookupPurchased = selectedLookupContainer ? selectedLookupContainer.totalPurchased : 0;
  const lookupSold = selectedLookupContainer ? selectedLookupContainer.totalUsed : 0;
  const lookupStock = selectedLookupContainer ? selectedLookupContainer.currentStock : 0;
  const lookupSoldPercent = lookupPurchased > 0 ? Math.min((lookupSold / lookupPurchased) * 100, 100) : 0;
  const lookupStockPercent = lookupPurchased > 0 ? Math.min((lookupStock / lookupPurchased) * 100, 100) : 0;

  // Selected container for damage reporting
  const damageSelectedContainer = packagingItems.find(p => p.id === damageContainerId) || (packagingItems.length > 0 ? packagingItems[0] : null);

  // Format date helper
  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-zinc-900 border border-yellow-500/40 text-white px-4 py-3 rounded-xl shadow-2xl animate-fade-in-down">
          <CheckCircle2 className="w-5 h-5 text-yellow-400 flex-shrink-0" />
          <span className="text-sm font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* ================= 1. TOP OVERVIEW & STATS CARDS (2 CARDS) ================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Card 1: Packaging Analysis - Stock & Utilization Metrics */}
        <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-6 shadow-lg flex flex-col justify-between relative overflow-hidden group hover:border-yellow-500/20 transition-all duration-300 min-h-[160px]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-base font-bold text-zinc-300 uppercase tracking-wider">Packaging Analysis</p>
                  <p className="text-xs text-zinc-400">Stock & Utilization Metrics</p>
                </div>
              </div>

              <span className="text-sm font-extrabold text-yellow-400 bg-yellow-400/10 border border-yellow-400/20 px-3 py-1 rounded-full font-mono">
                Total Spent: ₹{stats.totalSpent.toFixed(2)}
              </span>
            </div>

            {/* Metrics Breakdown Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-zinc-900/60 border border-zinc-900 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Purchased</span>
                <span className="text-lg font-black text-white font-mono">{stats.totalPurchased.toFixed(0)}</span>
                <span className="text-[10px] text-zinc-500 block">Total Inflow</span>
              </div>
              <div className="bg-zinc-900/60 border border-zinc-900 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Sold / Used</span>
                <span className="text-lg font-black text-emerald-400 font-mono">{stats.totalSold.toFixed(0)}</span>
                <span className="text-[10px] text-zinc-500 block">Outflow</span>
              </div>
              <div className="bg-zinc-900/60 border border-zinc-900 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Current Stock</span>
                <span className="text-lg font-black text-yellow-400 font-mono">{stats.currentStock.toFixed(0)}</span>
                <span className="text-[10px] text-zinc-500 block">Available</span>
              </div>
            </div>

            {/* Progress Utilization Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs font-semibold text-zinc-400">
                <span>Stock Utilization</span>
                <span className="text-white font-mono">{utilizationPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden border border-zinc-800">
                <div 
                  className="bg-yellow-400 h-2 rounded-full transition-all duration-500 ease-out shadow-sm"
                  style={{ width: `${utilizationPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Container Stock Analysis (Includes Medium Container Image Preview below dropdown) */}
        <div 
          className="bg-zinc-950 border border-zinc-900 rounded-2xl p-6 shadow-lg relative z-30 flex flex-col justify-between min-h-[160px] group transition-all duration-300 hover:border-yellow-500/20"
          ref={analysisDropdownRef}
          onMouseEnter={() => setIsCarouselPaused(true)}
          onMouseLeave={() => setIsCarouselPaused(false)}
        >
          <div className="flex flex-col space-y-1 w-full">
            <div className="flex items-center justify-between">
              <p className="text-base font-bold text-zinc-300 uppercase tracking-wider">Container Stock Analysis</p>
              {selectedLookupContainer && (
                <div className="flex items-center gap-2">
                  <span className="text-sm bg-zinc-900 border border-zinc-800 text-yellow-400 px-3 py-1 rounded-full font-mono font-bold">
                    Available: {selectedLookupContainer.currentStock} {selectedLookupContainer.unitType}
                  </span>
                  <span className="text-sm bg-zinc-900 border border-zinc-800 text-zinc-300 px-3 py-1 rounded-full font-mono">
                    Purchased: {selectedLookupContainer.totalPurchased} {selectedLookupContainer.unitType}
                  </span>
                </div>
              )}
            </div>
            
            {/* Dropdown with Search Bar */}
            <div className="relative mt-2">
              <button
                type="button"
                onClick={() => setIsAnalysisDropdownOpen(!isAnalysisDropdownOpen)}
                className="w-full flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-base text-left text-white focus:outline-none focus:ring-1 focus:ring-yellow-400 cursor-pointer shadow-sm hover:border-zinc-700 transition"
              >
                <span className="truncate">{selectedLookupContainer ? selectedLookupContainer.name : 'Select container...'}</span>
                <ChevronDown className="w-4 h-4 text-zinc-400 ml-1 flex-shrink-0" />
              </button>

              {isAnalysisDropdownOpen && (
                <div className="absolute left-0 right-0 mt-2 bg-zinc-950 border border-zinc-900 rounded-xl shadow-2xl p-2 z-50 space-y-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-500" />
                    <input
                      type="text"
                      placeholder="Search containers..."
                      value={analysisSearch}
                      onChange={(e) => setAnalysisSearch(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-zinc-900/50">
                    {filteredAnalysisItems.length > 0 ? (
                      filteredAnalysisItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedLookupContainer(item);
                            setIsAnalysisDropdownOpen(false);
                          }}
                          className="w-full text-left px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-900 hover:text-white rounded-lg transition flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-semibold">{item.name}</span>
                          <span className="text-xs text-yellow-400 font-mono">
                            {item.currentStock} {item.unitType}
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-sm text-zinc-500 text-center">No containers found</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Below Dropdown: Medium Size Container Image + Stock Metrics Row */}
            <div className="flex items-center gap-4 pt-3 mt-1 border-t border-zinc-900/80">
              
              {/* Medium Size Container Image Preview */}
              <div 
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden flex-shrink-0 relative group shadow-md"
                title={selectedLookupContainer ? selectedLookupContainer.name + ' container image' : 'Container image'}
              >
                {selectedLookupContainer?.imageUrl ? (
                  <>
                    <img
                      src={selectedLookupContainer.imageUrl}
                      alt={selectedLookupContainer.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                    <button
                      type="button"
                      onClick={() => setPreviewImageUrl(selectedLookupContainer.imageUrl!)}
                      className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition text-white cursor-pointer"
                      title="View Container Image"
                    >
                      <Eye className="w-5 h-5 text-yellow-400" />
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center text-zinc-600 gap-1">
                    <Package className="w-7 h-7 text-zinc-600" />
                    <span className="text-[10px] text-zinc-500 font-medium">No Image</span>
                  </div>
                )}
              </div>

              {/* Metrics alongside the image */}
              <div className="flex-1 space-y-2.5 min-w-0">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Sold / Used</span>
                    <span className="font-semibold text-white font-mono">
                      {lookupSold.toFixed(0)} {selectedLookupContainer?.unitType || 'pc'} ({lookupSoldPercent.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500 ease-out" style={{ width: `${lookupSoldPercent}%` }} />
                  </div>
                </div>
                
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Current Available Stock</span>
                    <span className="font-semibold text-white font-mono">
                      {lookupStock.toFixed(0)} {selectedLookupContainer?.unitType || 'pc'} ({lookupStockPercent.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-yellow-400 h-1.5 rounded-full transition-all duration-500 ease-out" style={{ width: `${lookupStockPercent}%` }} />
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

      </div>

      {/* ================= 2. SEARCH, FILTER MODAL TRIGGER & ACTION BUTTONS ================= */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between bg-zinc-950 border border-zinc-900 rounded-2xl p-4 shadow-md">
        
        {/* Left Side: Search Bar + Filter Icon Trigger */}
        <div className="flex items-center gap-3 flex-1">
          
          {/* Search bar */}
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search by container name or unit..."
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl text-sm placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition font-medium"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Filter Modal Trigger Button */}
          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 border transition cursor-pointer shadow-sm ${
              activeFiltersCount > 0
                ? 'bg-yellow-400/10 border-yellow-400 text-yellow-400 hover:bg-yellow-400/20'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
            title="Open Filter Modal"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
            {activeFiltersCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-yellow-400 text-black text-xs font-black flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {/* Set Alarm Trigger Button */}
          <button
            type="button"
            onClick={() => {
              setIsAlarmModalOpen(true);
              loadAlarmSettings();
            }}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 border transition cursor-pointer shadow-sm ${
              currentSavedAudioUrl
                ? 'bg-amber-400/10 border-amber-500/50 text-amber-400 hover:bg-amber-400/20'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
            title="Set Packaging Low Stock Alarm Tone"
          >
            <Bell className="w-4 h-4 text-amber-400" />
            <span>Set Alarm</span>
            {currentSavedAudioUrl && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Custom alarm audio active in DB" />
            )}
          </button>

          {/* Active Filter Quick Badges / Reset button */}
          {activeFiltersCount > 0 && (
            <div className="flex items-center gap-2">
              {statusFilter !== 'ALL' && (
                <span className="bg-zinc-900 border border-zinc-800 text-yellow-400 text-xs px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1">
                  Status: {statusFilter}
                </span>
              )}
              {stockLessThanFilter !== '' && (
                <span className="bg-zinc-900 border border-zinc-800 text-rose-400 text-xs px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1">
                  Stock ≤ {stockLessThanFilter}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setStockLessThanFilter('');
                }}
                className="text-zinc-500 hover:text-zinc-300 p-1 hover:bg-zinc-900 rounded-md transition cursor-pointer"
                title="Clear all filters"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

        </div>

        {/* Right Side: Report Damage Button + Add Packaging Button */}
        <div className="flex items-center gap-3 justify-end">
          {/* Report Damage Button */}
          <button
            type="button"
            onClick={() => {
              const first = packagingItems.length > 0 ? packagingItems[0].id : null;
              setDamageContainerId(first);
              setDamageCount('');
              setDamageReason('');
              setDamageUseCustomDate(false);
              setDamageCustomDate(new Date().toISOString().split('T')[0]);
              setIsDamageModalOpen(true);
            }}
            className="bg-zinc-900 hover:bg-rose-950/40 border border-zinc-800 hover:border-rose-700/60 text-zinc-300 hover:text-rose-400 px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] transition cursor-pointer shadow-md"
          >
            <AlertTriangle className="w-4 h-4 text-rose-400 stroke-[2.5px]" />
            <span>Report Damage</span>
          </button>

          {/* Add Packaging Button */}
          <button
            type="button"
            onClick={() => {
              setFormContainer('');
              setIsAddingCustomContainer(false);
              setCustomContainerInput('');
              setSelectedContainerItem(null);
              setFormUnitSize('');
              setFormUnitType('Piece');
              setFormTotalPrice('');
              setFormUseCustomDate(false);
              setFormCustomDate(new Date().toISOString().split('T')[0]);
              setFormImageFile(null);
              setFormImagePreview('');
              setIsAddModalOpen(true);
            }}
            className="bg-yellow-400 hover:bg-yellow-500 text-black px-5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] transition cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4 stroke-[3px]" />
            <span>Add Packaging</span>
          </button>
        </div>

      </div>

      {/* ================= 3. PACKAGING TABLE (LOW STOCK ≤ 30 SORTED AT TOP ASCENDING) ================= */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-yellow-400" />
              <p className="text-sm font-semibold text-zinc-400">Loading packaging inventory...</p>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-zinc-900 text-left">
              <thead className="bg-zinc-900/60">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">Sl.No</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">Image</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300">Container Name</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-right">Price per piece</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Price Trend</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Current Stock</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Is Active</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900 text-sm font-medium">
                {sortedFilteredItems.length > 0 ? (
                  sortedFilteredItems.map((item, idx) => {
                    const reminderLimit = item.stockReminder !== undefined && item.stockReminder !== null ? item.stockReminder : 30;
                    const isLowStock = item.currentStock <= reminderLimit;
                    return (
                      <tr key={item.id} className="hover:bg-zinc-900/30 transition-colors">
                        
                        {/* Sl.No */}
                        <td className="px-6 py-4 font-mono text-zinc-500 font-bold">
                          {idx + 1}
                        </td>

                        {/* Image preview */}
                        <td className="px-6 py-4">
                          <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden relative group">
                            {item.imageUrl ? (
                              <>
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => setPreviewImageUrl(item.imageUrl!)}
                                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition text-white cursor-pointer"
                                  title="View Full Image"
                                >
                                  <Eye className="w-4 h-4 text-yellow-400" />
                                </button>
                              </>
                            ) : (
                              <Package className="w-5 h-5 text-zinc-600" />
                            )}
                          </div>
                        </td>

                        {/* Container Name */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white tracking-wide">{item.name}</span>
                            {item.isCover && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-cyan-400/15 text-cyan-300 border border-cyan-400/30 shadow-sm" title="Cover Packaging Item">
                                Cover
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400 font-mono mt-0.5">
                            Batch: {item.unitSize} {item.unitType} (₹{item.totalPrice})
                          </div>
                        </td>

                        {/* Price per Piece */}
                        <td className="px-6 py-4 text-right font-mono font-bold text-white">
                          <span className="bg-zinc-900 border border-zinc-800 px-3 py-1 rounded-xl text-yellow-400">
                            ₹{item.pricePerPiece ? item.pricePerPiece.toFixed(2) : '0.00'}
                          </span>
                        </td>

                        {/* Price Trend Column */}
                        <td className="px-6 py-4 text-center">
                          {item.priceTrend === 'increased' ? (
                            <div
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/50 border border-rose-800/60 text-rose-400 text-xs font-bold font-mono shadow-sm"
                              title={`Price increased by ₹${item.priceDiff?.toFixed(2)} (${item.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                            >
                              <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>+₹{item.priceDiff?.toFixed(2)}</span>
                              {item.pricePercentChange !== null && item.pricePercentChange !== undefined && (
                                <span className="text-[10px] text-rose-300 font-normal">
                                  ({item.pricePercentChange >= 0 ? `+${item.pricePercentChange.toFixed(1)}%` : `${item.pricePercentChange.toFixed(1)}%`})
                                </span>
                              )}
                            </div>
                          ) : item.priceTrend === 'decreased' ? (
                            <div
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-800/60 text-emerald-400 text-xs font-bold font-mono shadow-sm"
                              title={`Price decreased by ₹${Math.abs(item.priceDiff || 0).toFixed(2)} (${item.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                            >
                              <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>-₹{Math.abs(item.priceDiff || 0).toFixed(2)}</span>
                              {item.pricePercentChange !== null && item.pricePercentChange !== undefined && (
                                <span className="text-[10px] text-emerald-300 font-normal">
                                  ({item.pricePercentChange.toFixed(1)}%)
                                </span>
                              )}
                            </div>
                          ) : item.priceTrend === 'unchanged' ? (
                            <div
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-medium"
                              title="Price unchanged from previous purchase"
                            >
                              <Minus className="w-3 h-3" />
                              <span>No change</span>
                            </div>
                          ) : (
                            <span
                              className="text-zinc-500 text-xs font-mono px-2 py-0.5 bg-zinc-900/40 rounded border border-zinc-800/40"
                              title="First purchase / No previous history"
                            >
                              1st Purchase
                            </span>
                          )}
                        </td>

                        {/* Current Stock */}
                        <td className="px-6 py-4 text-center font-mono">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                              isLowStock
                                ? 'bg-red-500/10 text-red-400 border border-red-500/30 animate-pulse'
                                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            }`}>
                              {isLowStock && <AlertCircle className="w-3.5 h-3.5" />}
                              <span>{item.currentStock} {item.unitType}</span>
                            </span>
                            {item.stockReminder !== undefined && item.stockReminder !== null && (
                              <span className="text-[10px] text-zinc-400 font-medium">
                                Alert ≤ {item.stockReminder}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Is Active Toggle Switch */}
                        <td className="px-6 py-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(item)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${
                              item.isActive ? 'bg-yellow-400' : 'bg-zinc-800'
                            }`}
                            title={item.isActive ? 'Deactivate' : 'Activate'}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-black transition-transform ${
                                item.isActive ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {/* Purchase History Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenHistory(item)}
                              className="p-2 bg-zinc-900 hover:bg-yellow-400/20 text-zinc-400 hover:text-yellow-400 rounded-xl transition border border-zinc-800 hover:border-yellow-400/40 focus:outline-none cursor-pointer"
                              title="Purchase History"
                            >
                              <History className="w-4 h-4" />
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition border border-zinc-800 focus:outline-none cursor-pointer"
                              title="Edit Container"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id, item.name)}
                              className="p-2 bg-zinc-900 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 rounded-xl transition border border-zinc-800 hover:border-red-500/30 focus:outline-none cursor-pointer"
                              title="Delete Container"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>

                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-zinc-500">
                      <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-base font-semibold">No packaging materials found matching your filters.</p>
                      <p className="text-xs text-zinc-600 mt-1">Try resetting the filter or add a new container above.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ================= 4. FILTER PACKAGING MODAL ================= */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-6">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-wide">Filter Inventory</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Filter containers by stock threshold and status</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1.5 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              
              {/* Status Filter */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Container Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((filter) => {
                    const isActive = statusFilter === filter;
                    const count = filter === 'ALL'
                      ? packagingItems.length
                      : filter === 'ACTIVE'
                      ? activeCount
                      : inactiveCount;
                    return (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setStatusFilter(filter)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 border ${
                          isActive
                            ? 'bg-yellow-400 text-black border-yellow-400 font-extrabold shadow-md'
                            : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white hover:bg-zinc-800'
                        }`}
                      >
                        <span>{filter.charAt(0) + filter.slice(1).toLowerCase()}</span>
                        <span className={`text-[10px] font-mono ${isActive ? 'text-black/70 font-bold' : 'text-zinc-500'}`}>({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Stock Threshold Filter (Check stock less than) */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Check Stock Less Than / Equal To
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="Enter maximum stock threshold (e.g. 30)"
                    value={stockLessThanFilter}
                    onChange={(e) => setStockLessThanFilter(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium placeholder-zinc-600"
                  />
                </div>
                
                {/* Quick Presets */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStockLessThanFilter('30')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      stockLessThanFilter === '30'
                        ? 'bg-yellow-400/20 text-yellow-400 border-yellow-400/40'
                        : 'bg-zinc-900/80 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    Preset: Low Stock (≤ 30)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockLessThanFilter('0')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      stockLessThanFilter === '0'
                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                        : 'bg-zinc-900/80 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    Preset: Out of Stock (0)
                  </button>
                </div>
              </div>

            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-900">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setStockLessThanFilter('');
                }}
                className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white font-semibold transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="px-6 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition focus:outline-none cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98]"
              >
                Apply Filters
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ================= 5. ADD PACKAGING MATERIAL MODAL (WITH UPLOAD BILL) ================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-wide">Add Packaging Material</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Register stock and upload purchase bill</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1.5 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              
              {/* Custom Date Checkbox */}
              <div className="p-3 bg-zinc-900/60 border border-zinc-900 rounded-xl space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formUseCustomDate}
                    onChange={(e) => setFormUseCustomDate(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-700 bg-zinc-800 text-yellow-400 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-yellow-400"
                  />
                  <span className="text-xs font-semibold text-zinc-300">
                    Set Custom Purchase Date
                  </span>
                </label>
                
                {formUseCustomDate && (
                  <div className="pt-1">
                    <input
                      type="date"
                      value={formCustomDate}
                      onChange={(e) => setFormCustomDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none font-medium"
                    />
                  </div>
                )}
              </div>

              {/* Select Container Dropdown */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Select Container <span className="text-yellow-400">*</span>
                </label>

                {!isAddingCustomContainer ? (
                  <div className="space-y-2">
                    <select
                      value={formContainer}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__ADD_NEW__') {
                          setIsAddingCustomContainer(true);
                          setCustomContainerInput('');
                          setSelectedContainerItem(null);
                        } else {
                          setFormContainer(val);
                          const matched = packagingItems.find(p => p.name.toLowerCase() === val.toLowerCase());
                          if (matched) {
                            setSelectedContainerItem(matched);
                            setFormUnitType(matched.unitType || 'Piece');
                          } else {
                            setSelectedContainerItem(null);
                          }
                        }
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium cursor-pointer"
                    >
                      <option value="" disabled>-- Select existing container --</option>
                      {packagingItems.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name} ({item.currentStock} {item.unitType} in stock)
                        </option>
                      ))}
                      <option value="__ADD_NEW__" className="text-yellow-400 font-bold">
                        + Add new container name...
                      </option>
                    </select>

                    {/* Selected Container Image preview / helper */}
                    {selectedContainerItem && (
                      <div className="p-3 bg-zinc-900/40 border border-zinc-900 rounded-xl flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {selectedContainerItem.imageUrl ? (
                            <img src={selectedContainerItem.imageUrl} alt={selectedContainerItem.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-5 h-5 text-zinc-600" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-white truncate">{selectedContainerItem.name}</p>
                            <span className="text-[11px] font-mono text-zinc-400">
                              Previous Rate: <span className="text-yellow-400 font-bold">₹{selectedContainerItem.pricePerPiece ? selectedContainerItem.pricePerPiece.toFixed(2) : '0.00'}/{selectedContainerItem.unitType}</span>
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 font-mono mt-0.5">
                            Current Stock: <span className="text-zinc-200 font-semibold">{selectedContainerItem.currentStock} {selectedContainerItem.unitType}</span>
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Enter new container name (e.g. 500ml Round Container)..."
                        value={customContainerInput}
                        onChange={(e) => setCustomContainerInput(e.target.value)}
                        className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingCustomContainer(false);
                          setCustomContainerInput('');
                          setFormContainer('');
                        }}
                        className="px-3 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs font-semibold border border-zinc-800 transition cursor-pointer"
                      >
                        Select Existing
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Unit Size & Unit Type Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                    Purchased Count <span className="text-yellow-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="e.g. 100"
                    value={formUnitSize}
                    onChange={(e) => setFormUnitSize(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                    Unit Type
                  </label>
                  <select
                    value={formUnitType}
                    onChange={(e) => setFormUnitType(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium cursor-pointer"
                  >
                    <option value="Piece">Piece</option>
                    <option value="Box">Box</option>
                    <option value="Kg">Kg</option>
                    <option value="Gm">Gm</option>
                    <option value="ML">ML</option>
                    <option value="Litre">Litre</option>
                  </select>
                </div>
              </div>

              {/* Total Price & Calculated Price per piece */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                    Total Price (₹) <span className="text-yellow-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="e.g. 500"
                    value={formTotalPrice}
                    onChange={(e) => setFormTotalPrice(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                      Price Per Piece
                    </label>
                    {newPackagingTrendInfo && (
                      <div className="animate-fade-in">
                        {newPackagingTrendInfo.isFirstPurchase ? (
                          <span
                            className="text-zinc-500 text-xs font-mono px-2 py-0.5 bg-zinc-900/40 rounded border border-zinc-800/40"
                            title="First purchase / No previous history"
                          >
                            1st Purchase
                          </span>
                        ) : newPackagingTrendInfo.priceTrend === 'increased' ? (
                          <div
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-950/50 border border-rose-800/60 text-rose-400 text-xs font-bold font-mono shadow-sm"
                            title={`Price increased by ₹${newPackagingTrendInfo.priceDiff?.toFixed(2)} (${newPackagingTrendInfo.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                          >
                            <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>+₹{newPackagingTrendInfo.priceDiff?.toFixed(2)}</span>
                            {newPackagingTrendInfo.pricePercentChange !== null && (
                              <span className="text-[10px] text-rose-300 font-normal">
                                ({newPackagingTrendInfo.pricePercentChange >= 0 ? `+${newPackagingTrendInfo.pricePercentChange.toFixed(1)}%` : `${newPackagingTrendInfo.pricePercentChange.toFixed(1)}%`})
                              </span>
                            )}
                          </div>
                        ) : newPackagingTrendInfo.priceTrend === 'decreased' ? (
                          <div
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-950/50 border border-emerald-800/60 text-emerald-400 text-xs font-bold font-mono shadow-sm"
                            title={`Price decreased by ₹${Math.abs(newPackagingTrendInfo.priceDiff || 0).toFixed(2)} (${newPackagingTrendInfo.pricePercentChange?.toFixed(1)}%) compared to previous purchase`}
                          >
                            <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>-₹{Math.abs(newPackagingTrendInfo.priceDiff || 0).toFixed(2)}</span>
                            {newPackagingTrendInfo.pricePercentChange !== null && (
                              <span className="text-[10px] text-emerald-300 font-normal">
                                ({newPackagingTrendInfo.pricePercentChange.toFixed(1)}%)
                              </span>
                            )}
                          </div>
                        ) : (
                          <div
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-medium"
                            title="Price unchanged from previous purchase"
                          >
                            <Minus className="w-3 h-3" />
                            <span>No change</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="w-full bg-zinc-900/60 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-yellow-400 font-mono font-bold flex items-center justify-between">
                    <span>₹{calculatedPricePerPiece > 0 ? calculatedPricePerPiece.toFixed(2) : '0.00'}</span>
                    <span className="text-xs text-zinc-500 font-normal">per {formUnitType}</span>
                  </div>
                </div>
              </div>

              {/* Live price comparison breakdown card */}
              {newPackagingTrendInfo && (
                <div className={`px-3.5 py-2.5 rounded-xl border text-xs space-y-1.5 animate-fade-in ${
                  newPackagingTrendInfo.isFirstPurchase
                    ? 'bg-zinc-900/60 border-zinc-800'
                    : newPackagingTrendInfo.priceTrend === 'increased'
                      ? 'bg-rose-950/30 border-rose-800/50'
                      : newPackagingTrendInfo.priceTrend === 'decreased'
                        ? 'bg-emerald-950/30 border-emerald-800/50'
                        : 'bg-zinc-900/60 border-zinc-800'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 font-medium">New Price per {formUnitType}:</span>
                    <span className="font-mono font-bold text-white text-xs">
                      ₹{newPackagingTrendInfo.currentRate.toFixed(2)}/{formUnitType}
                    </span>
                  </div>

                  {!newPackagingTrendInfo.isFirstPurchase && newPackagingTrendInfo.prevRate !== null && (
                    <div className="flex items-center justify-between pt-1 border-t border-zinc-800/60 text-[11px]">
                      <span className="text-zinc-400">Previous Price:</span>
                      <span className="font-mono text-zinc-300">
                        ₹{newPackagingTrendInfo.prevRate.toFixed(2)}/{formUnitType}
                      </span>
                    </div>
                  )}

                  {!newPackagingTrendInfo.isFirstPurchase && newPackagingTrendInfo.priceDiff !== null && (
                    <div className="flex items-center justify-between pt-0.5 text-xs font-semibold">
                      <span className="text-zinc-400 font-normal">Price Comparison:</span>
                      {newPackagingTrendInfo.priceTrend === 'increased' && (
                        <span className="text-rose-400 font-bold font-mono inline-flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                          Increased by +₹{newPackagingTrendInfo.priceDiff.toFixed(2)}/{formUnitType} ({newPackagingTrendInfo.pricePercentChange! >= 0 ? `+${newPackagingTrendInfo.pricePercentChange!.toFixed(1)}%` : `${newPackagingTrendInfo.pricePercentChange!.toFixed(1)}%`})
                        </span>
                      )}
                      {newPackagingTrendInfo.priceTrend === 'decreased' && (
                        <span className="text-emerald-400 font-bold font-mono inline-flex items-center gap-1">
                          <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                          Decreased by -₹{Math.abs(newPackagingTrendInfo.priceDiff).toFixed(2)}/{formUnitType} ({newPackagingTrendInfo.pricePercentChange!.toFixed(1)}%)
                        </span>
                      )}
                      {newPackagingTrendInfo.priceTrend === 'unchanged' && (
                        <span className="text-zinc-400 font-medium inline-flex items-center gap-1">
                          <Minus className="w-3 h-3" />
                          Same price as previous purchase
                        </span>
                      )}
                    </div>
                  )}

                  {newPackagingTrendInfo.isFirstPurchase && (
                    <p className="text-[11px] text-zinc-500 pt-0.5">
                      First purchase for this container — establishes initial rate.
                    </p>
                  )}
                </div>
              )}

              {formTotalPrice && (!formUnitSize || parseFloat(formUnitSize) <= 0) && (
                <p className="text-[11px] text-zinc-500 leading-snug">
                  Enter purchased count above to calculate price per piece and compare price trend.
                </p>
              )}

              {/* Upload Bill (Optional) */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                  Upload Bill (Optional)
                </label>
                <p className="text-[11px] text-zinc-500 mb-2">
                  Upload purchase invoice or bill image to store in history
                </p>

                <div className="flex items-center gap-4">
                  <label className="flex-1 border-2 border-dashed border-zinc-800 hover:border-yellow-400/50 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-zinc-900/40 hover:bg-zinc-900/80 transition">
                    <Upload className="w-5 h-5 text-zinc-400" />
                    <span className="text-xs font-semibold text-zinc-300">
                      {formImageFile ? formImageFile.name : 'Click to select bill photo / document'}
                    </span>
                    <span className="text-[10px] text-zinc-500">PNG, JPG, WEBP up to 5MB</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAddImageChange}
                      className="hidden"
                    />
                  </label>

                  {formImagePreview && (
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 flex-shrink-0">
                      <img src={formImagePreview} alt="Bill Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setFormImageFile(null);
                          setFormImagePreview('');
                        }}
                        className="absolute top-1 right-1 bg-black/80 text-white rounded-full p-0.5 hover:bg-red-500 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Is This Cover? Toggle Switch */}
              <div className="p-3.5 bg-zinc-900/60 border border-zinc-800/80 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">is this cover ?</span>
                  <span className="text-[11px] text-zinc-400">Mark if this packaging container serves as a cover/lid</span>
                </div>
                
                <button
                  type="button"
                  onClick={() => setFormIsCover(!formIsCover)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${
                    formIsCover ? 'bg-cyan-400' : 'bg-zinc-800'
                  }`}
                  title={formIsCover ? 'Cover container: YES' : 'Cover container: NO'}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-black transition-transform ${
                      formIsCover ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-semibold rounded-xl text-sm transition focus:outline-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition focus:outline-none cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Packaging'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ================= 6. REPORT DAMAGE MODAL ================= */}
      {isDamageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-950/60 border border-rose-800/70 flex items-center justify-center text-rose-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-wide">Report Packaging Damage</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Record damaged pieces and subtract from current stock</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDamageModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1.5 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReportDamageSubmit} className="space-y-4">
              
              {/* Custom Date Checkbox */}
              <div className="p-3 bg-zinc-900/60 border border-zinc-900 rounded-xl space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={damageUseCustomDate}
                    onChange={(e) => setDamageUseCustomDate(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-700 bg-zinc-800 text-yellow-400 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-yellow-400"
                  />
                  <span className="text-xs font-semibold text-zinc-300">
                    Set Custom Incident Date
                  </span>
                </label>
                
                {damageUseCustomDate && (
                  <div className="pt-1">
                    <input
                      type="date"
                      value={damageCustomDate}
                      onChange={(e) => setDamageCustomDate(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none font-medium"
                    />
                  </div>
                )}
              </div>

              {/* Select Container Dropdown (Existing list ONLY, NO Add Container) */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Select Container <span className="text-rose-400">*</span>
                </label>

                <select
                  value={damageContainerId || ''}
                  onChange={(e) => setDamageContainerId(Number(e.target.value))}
                  className="w-full bg-zinc-900 border border-zinc-800 focus:border-rose-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-rose-400 font-medium cursor-pointer"
                  required
                >
                  <option value="" disabled>-- Select container --</option>
                  {packagingItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.currentStock} {item.unitType} available)
                    </option>
                  ))}
                </select>

                {/* Auto-Volume / Recognized Unit Display */}
                {damageSelectedContainer && (
                  <div className="p-3 bg-zinc-900/50 border border-zinc-800/80 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <span className="text-zinc-400 block">Recognized Unit & Type:</span>
                      <span className="font-bold text-white">{damageSelectedContainer.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-zinc-400 block">Available Stock:</span>
                      <span className="font-mono font-bold text-yellow-400">
                        {damageSelectedContainer.currentStock} {damageSelectedContainer.unitType}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Damaged Unit Count Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Damaged Unit Count ({damageSelectedContainer?.unitType || 'Units'}) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  max={damageSelectedContainer ? damageSelectedContainer.currentStock : undefined}
                  placeholder="e.g. 5"
                  value={damageCount}
                  onChange={(e) => setDamageCount(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 focus:border-rose-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-rose-400 font-medium"
                  required
                />
                {damageSelectedContainer && damageCount && (
                  <p className="text-[11px] text-zinc-400">
                    Remaining stock after deduction: <span className="text-emerald-400 font-mono font-bold">{Math.max(0, damageSelectedContainer.currentStock - (parseFloat(damageCount) || 0))} {damageSelectedContainer.unitType}</span>
                  </p>
                )}
              </div>

              {/* Reason / Notes (Optional) */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Reason / Remarks (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Broken seal, crushed during delivery, defect..."
                  value={damageReason}
                  onChange={(e) => setDamageReason(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 focus:border-rose-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-rose-400 font-medium"
                />
              </div>

              {/* Actions: Cancel and Save */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsDamageModalOpen(false)}
                  className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-semibold rounded-xl text-sm transition focus:outline-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDamage || !damageCount}
                  className="px-6 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-sm transition focus:outline-none cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                >
                  {isSubmittingDamage ? 'Saving...' : 'Save & Subtract Stock'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ================= 7. EDIT PACKAGING MODAL ================= */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-wide">Edit Container</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Update container name, photo, and active status</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1.5 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              
              {/* Container Name */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                  Container Name <span className="text-yellow-400">*</span>
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium"
                  required
                />
              </div>

              {/* Stock Remainder */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Stock Remainder</span>
                  <span className="text-[10px] text-amber-400 font-mono">Alarm Threshold</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="Enter stock remainder threshold..."
                    value={editStockReminder}
                    onChange={(e) => setEditStockReminder(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-yellow-400 text-white rounded-xl pl-4 pr-16 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-400 font-medium placeholder-zinc-600"
                  />
                  <span className="absolute right-3.5 top-2.5 text-xs text-zinc-500 font-mono">
                    {editingItem?.unitType || 'Units'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Triggers alarm music & notification modal when stock &le; this number.
                </p>
              </div>

              {/* Update Container Image */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                  Container Image
                </label>

                <div className="flex items-center gap-4">
                  <label className="flex-1 border-2 border-dashed border-zinc-800 hover:border-yellow-400/50 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-zinc-900/40 hover:bg-zinc-900/80 transition">
                    <Upload className="w-5 h-5 text-zinc-400" />
                    <span className="text-xs font-semibold text-zinc-300">
                      {editImageFile ? editImageFile.name : 'Upload new container photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleEditImageChange}
                      className="hidden"
                    />
                  </label>

                  {editImagePreview && (
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 flex-shrink-0">
                      <img src={editImagePreview} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setEditImageFile(null);
                          setEditImagePreview('');
                        }}
                        className="absolute top-1 right-1 bg-black/80 text-white rounded-full p-0.5 hover:bg-red-500 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Active Status Toggle */}
              <div className="p-3 bg-zinc-900/60 border border-zinc-800/80 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">Active Status</span>
                  <span className="text-[11px] text-zinc-400">Available for recipe & order packaging</span>
                </div>
                
                <button
                  type="button"
                  onClick={() => setEditIsActive(!editIsActive)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${
                    editIsActive ? 'bg-yellow-400' : 'bg-zinc-800'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-black transition-transform ${
                      editIsActive ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Is This Cover? Toggle Switch */}
              <div className="p-3 bg-zinc-900/60 border border-zinc-800/80 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">is this cover ?</span>
                  <span className="text-[11px] text-zinc-400">Mark if this packaging container serves as a cover/lid</span>
                </div>
                
                <button
                  type="button"
                  onClick={() => setEditIsCover(!editIsCover)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${
                    editIsCover ? 'bg-cyan-400' : 'bg-zinc-800'
                  }`}
                  title={editIsCover ? 'Cover container: YES' : 'Cover container: NO'}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-black transition-transform ${
                      editIsCover ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-semibold rounded-xl text-sm transition focus:outline-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition focus:outline-none cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ================= 8. CONTAINER PURCHASE HISTORY MODAL ================= */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-3xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-wide">
                    {historyData ? historyData.containerName : 'Container'} Purchase History
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Detailed breakdown of batch purchases, prices per piece, and investments
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsHistoryModalOpen(false);
                  setHistoryData(null);
                }}
                className="text-zinc-400 hover:text-white p-1.5 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {historyLoading ? (
              <div className="flex flex-col items-center justify-center py-16 space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-yellow-400" />
                <p className="text-sm font-semibold text-zinc-400">Loading purchase history...</p>
              </div>
            ) : historyData ? (
              <div className="space-y-6">
                
                {/* 2 Top Stats Cards for this Container */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Card 1: Total Purchased Count */}
                  <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 shadow-sm space-y-2">
                    <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">
                      Total Purchased Count
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-white font-mono">
                        {historyData.totalPurchasedCount.toFixed(0)}
                      </span>
                      <span className="text-sm font-bold text-zinc-400">
                        {historyData.unitType}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Current in stock: <span className="text-yellow-400 font-bold font-mono">{historyData.currentStock} {historyData.unitType}</span>
                    </p>
                  </div>

                  {/* Card 2: Total Amount Invested */}
                  <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 shadow-sm space-y-2">
                    <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider block">
                      Total Amount Invested
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-yellow-400 font-mono">
                        ₹{historyData.totalAmountInvested.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Cumulative expenditure on this container
                    </p>
                  </div>

                </div>

                {/* History Table */}
                <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl overflow-hidden">
                  <table className="min-w-full divide-y divide-zinc-800 text-left">
                    <thead className="bg-zinc-900">
                      <tr>
                        <th className="px-5 py-3 text-xs font-bold uppercase tracking-wider text-zinc-300">Date of Purchase</th>
                        <th className="px-5 py-3 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Pieces Purchased</th>
                        <th className="px-5 py-3 text-xs font-bold uppercase tracking-wider text-zinc-300 text-right">Total Price</th>
                        <th className="px-5 py-3 text-xs font-bold uppercase tracking-wider text-zinc-300 text-right">Price per piece</th>
                        <th className="px-5 py-3 text-xs font-bold uppercase tracking-wider text-zinc-300 text-center">Bill / Image</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/80 text-sm font-medium">
                      {historyData.purchases && historyData.purchases.length > 0 ? (
                        historyData.purchases.map((rec) => (
                          <tr key={rec.id} className="hover:bg-zinc-900/50 transition-colors">
                            
                            {/* Date */}
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2 text-zinc-300 font-medium">
                                <Calendar className="w-4 h-4 text-zinc-500 flex-shrink-0" />
                                <span>{formatDateTime(rec.timestamp)}</span>
                              </div>
                            </td>

                            {/* Count of Pieces */}
                            <td className="px-5 py-3.5 text-center">
                              <span className="font-mono font-bold text-white bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded-lg">
                                {rec.unitSize} {rec.unitType}
                              </span>
                            </td>

                            {/* Total Price */}
                            <td className="px-5 py-3.5 text-right font-mono font-bold text-white">
                              ₹{rec.totalPrice?.toFixed(2) || '0.00'}
                            </td>

                            {/* Price per Piece */}
                            <td className="px-5 py-3.5 text-right">
                              <span className="font-mono font-extrabold text-yellow-400 bg-yellow-400/10 border border-yellow-400/20 px-2.5 py-1 rounded-lg">
                                ₹{rec.pricePerPiece?.toFixed(2) || '0.00'}
                              </span>
                            </td>

                            {/* Image Preview */}
                            <td className="px-5 py-3.5 text-center">
                              {rec.imageUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImageUrl(rec.imageUrl!)}
                                  className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden mx-auto inline-flex items-center justify-center hover:border-yellow-400 transition cursor-pointer"
                                  title="View Bill Photo"
                                >
                                  <img src={rec.imageUrl} alt="Bill" className="w-full h-full object-cover" />
                                </button>
                              ) : (
                                <span className="text-xs text-zinc-600 font-medium">-</span>
                              )}
                            </td>

                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-5 py-12 text-center text-zinc-500">
                            <History className="w-6 h-6 mx-auto mb-2 text-zinc-700" />
                            <p className="text-sm font-semibold">No purchase history records found for this container.</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

              </div>
            ) : null}

          </div>
        </div>
      )}

      {/* ================= 9. SET ALARM MODAL ================= */}
      {isAlarmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-wide">Set Alarm Music</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Upload audio played when packaging stock drops &le; stock reminder
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (audioPreviewRef.current) {
                    audioPreviewRef.current.pause();
                    setIsPlayingPreview(false);
                  }
                  if (savedAudioRef.current) {
                    savedAudioRef.current.pause();
                    setIsPlayingSavedAudio(false);
                  }
                  setIsAlarmModalOpen(false);
                }}
                className="text-zinc-400 hover:text-white p-1.5 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Currently Active Alarm Audio in DB (if any) */}
            {currentSavedAudioUrl && (
              <div className="p-4 bg-zinc-900/80 border border-amber-500/30 rounded-2xl space-y-3 shadow-inner">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-amber-400" />
                    Current Saved Alarm Tone
                  </span>
                  <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1.5 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" /> Active in DB
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-950 p-3 rounded-xl border border-zinc-800">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
                      <Music className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-100 truncate" title={currentSavedAudioName || currentSavedAudioUrl}>
                        {currentSavedAudioName || 'Saved Alarm Tone'}
                      </p>
                      <p className="text-[10px] text-zinc-500 font-mono truncate">
                        {currentSavedAudioUrl}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={togglePlaySavedAudio}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer shadow-md ${
                        isPlayingSavedAudio
                          ? 'bg-rose-500 hover:bg-rose-600 text-white'
                          : 'bg-amber-400 hover:bg-amber-500 text-black'
                      }`}
                      title={isPlayingSavedAudio ? 'Pause Saved Tone' : 'Preview Saved Tone'}
                    >
                      {isPlayingSavedAudio ? (
                        <>
                          <Pause className="w-4 h-4" />
                          <span>Pause Preview</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          <span>Preview</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <audio
                  ref={savedAudioRef}
                  src={getFullMediaUrl(currentSavedAudioUrl)}
                  onEnded={() => setIsPlayingSavedAudio(false)}
                  onError={() => {
                    setIsPlayingSavedAudio(false);
                  }}
                  preload="auto"
                />
              </div>
            )}

            {/* Upload New Music Area */}
            <div className="space-y-4">
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                Upload New Alarm Music / Sound
              </label>

              <label className="border-2 border-dashed border-zinc-800 hover:border-amber-400/50 rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3 bg-zinc-900/40 hover:bg-zinc-900/80 transition relative cursor-pointer block">
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleAlarmFileChange}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 mx-auto">
                  <Music className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    {alarmAudioFile ? alarmAudioFile.name : 'Click or browse to choose an audio file'}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Supports MP3, WAV, OGG, M4A, AAC (Max 15MB)
                  </p>
                </div>
                {alarmAudioFile && (
                  <span className="text-xs font-mono text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-lg">
                    {(alarmAudioFile.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                )}
              </label>

              {/* Live Audio Preview */}
              {alarmAudioPreviewUrl && (
                <div className="p-4 bg-amber-400/5 border border-amber-400/20 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4" /> Live Audio Preview
                    </span>
                    <span className="text-[11px] text-zinc-400 font-mono">
                      {isPlayingPreview ? 'Playing...' : 'Ready to test'}
                    </span>
                  </div>

                  <audio
                    ref={audioPreviewRef}
                    src={alarmAudioPreviewUrl}
                    onEnded={() => setIsPlayingPreview(false)}
                    preload="auto"
                  />

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={togglePlayAudioPreview}
                      className="px-4 py-2 bg-amber-400 hover:bg-amber-500 text-black font-bold rounded-xl text-xs flex items-center gap-2 transition cursor-pointer shadow-md"
                    >
                      {isPlayingPreview ? (
                        <>
                          <Pause className="w-4 h-4" />
                          <span>Pause Preview</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          <span>Play Preview</span>
                        </>
                      )}
                    </button>
                    <span className="text-xs text-zinc-400 truncate flex-1 font-mono">
                      {alarmAudioFile?.name}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-900">
              <button
                type="button"
                onClick={() => {
                  if (audioPreviewRef.current) {
                    audioPreviewRef.current.pause();
                    setIsPlayingPreview(false);
                  }
                  if (savedAudioRef.current) {
                    savedAudioRef.current.pause();
                    setIsPlayingSavedAudio(false);
                  }
                  setIsAlarmModalOpen(false);
                }}
                className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-semibold rounded-xl text-sm transition focus:outline-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUploadingAlarm || !alarmAudioFile}
                onClick={handleSaveAlarmAudio}
                className="px-6 py-2.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold rounded-xl text-sm transition focus:outline-none cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 flex items-center gap-2"
              >
                {isUploadingAlarm ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Alarm...</span>
                  </>
                ) : (
                  <>
                    <Bell className="w-4 h-4" />
                    <span>Save Alarm</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ================= 10. FULL IMAGE PREVIEW LIGHTBOX ================= */}
      {previewImageUrl && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-fade-in"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh] bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden p-2 shadow-2xl" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              className="absolute top-4 right-4 bg-black/80 text-white p-2 rounded-full hover:bg-zinc-800 transition z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img src={previewImageUrl} alt="Full Preview" className="w-full h-auto max-h-[80vh] object-contain rounded-xl" />
          </div>
        </div>
      )}

    </div>
  );
};

export default PackagingComponent;
