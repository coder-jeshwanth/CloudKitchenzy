import React, { useState, useEffect } from 'react';
import {
  Laptop,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Loader2,
  Camera,
  X,
  Store,
  ShieldCheck
} from 'lucide-react';
import { 
  fetchDeliveryApps, 
  updateDeliveryApps, 
  uploadDeliveryAppImage,
  fetchCurrentKitchen,
  saveKitchenName,
  type KitchenInfo
} from '../apiConfig';

export interface DeliveryPlatform {
  id: string;
  name: string;
  commission: number;
  profitPercentage?: number;
  imageUrl?: string;
}

export interface SettingsProps {
  triggerToast?: (msg: string) => void;
}

const SettingsComponent: React.FC<SettingsProps> = ({ triggerToast }) => {
  // Kitchen State
  const [kitchenInfo, setKitchenInfo] = useState<KitchenInfo | null>(null);
  const [kitchenName, setKitchenName] = useState<string>('');
  const [isEditingKitchen, setIsEditingKitchen] = useState<boolean>(false);
  const [isSavingKitchen, setIsSavingKitchen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'kitchen' | 'platforms'>('kitchen');

  // Platforms State
  const [platforms, setPlatforms] = useState<DeliveryPlatform[]>([]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  // Saving state
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [localToast, setLocalToast] = useState<string | null>(null);

  const showToastMessage = (msg: string) => {
    if (triggerToast) {
      triggerToast(msg);
    } else {
      setLocalToast(msg);
      setTimeout(() => setLocalToast(null), 3000);
    }
  };

  // Load kitchen and platforms on mount
  useEffect(() => {
    const loadData = async () => {
      // 1. Load Kitchen info
      try {
        const kData = await fetchCurrentKitchen();
        if (kData && kData.name) {
          setKitchenInfo(kData);
          setKitchenName(kData.name);
        } else {
          setKitchenInfo(null);
          setKitchenName('');
        }
      } catch (err: any) {
        console.error("Failed to load kitchen details:", err);
      }

      // 2. Load Platforms
      try {
        const data = await fetchDeliveryApps();
        const formatted = (Array.isArray(data) ? data : []).map((p: any) => ({
          id: String(p.id),
          name: p.name,
          commission: p.commission !== undefined ? p.commission : (p.overallPercentage !== undefined ? p.overallPercentage : (p as any).overallPercentrage),
          profitPercentage: p.profitPercentage !== undefined ? p.profitPercentage : 0,
          imageUrl: p.imageUrl || (p as any).logoUrl || ''
        }));
        setPlatforms(formatted);
      } catch (err: any) {
        console.error("Failed to load platforms from API", err);
        setPlatforms([]);
      }
    };
    loadData();
  }, []);

  // Kitchen Save Action
  const handleSaveKitchen = async () => {
    const trimmed = kitchenName.trim();
    if (!trimmed) {
      showToastMessage('Please enter a kitchen name');
      return;
    }
    setIsSavingKitchen(true);
    try {
      const updated = await saveKitchenName(trimmed);
      setKitchenInfo(updated);
      setKitchenName(updated.name);
      setIsEditingKitchen(false);
      showToastMessage(`Kitchen name saved as "${updated.name}"`);
    } catch (err: any) {
      console.error(err);
      showToastMessage(err.message || 'Failed to update kitchen name');
    } finally {
      setIsSavingKitchen(false);
    }
  };

  // Platform Actions
  const addPlatformRow = () => {
    const newId = Date.now().toString();
    setPlatforms([...platforms, { id: newId, name: '', commission: 0, profitPercentage: 0, imageUrl: '' }]);
  };

  const removePlatformRow = (id: string) => {
    setPlatforms(platforms.filter(p => p.id !== id));
  };

  const updatePlatform = (id: string, field: keyof DeliveryPlatform, val: any) => {
    const updated = platforms.map(p =>
      p.id === id ? { ...p, [field]: val } : p
    );
    setPlatforms(updated);
  };

  // File Upload Action for a platform
  const handleImageFileChange = async (platformId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';

    if (file.size > 100 * 1024 * 1024) {
      showToastMessage('File size exceeds 100MB limit');
      return;
    }

    setUploadingId(platformId);
    try {
      const res = await uploadDeliveryAppImage(file);
      if (res && res.imageUrl) {
        updatePlatform(platformId, 'imageUrl', res.imageUrl);
        showToastMessage('Platform image uploaded successfully');
      }
    } catch (err: any) {
      console.error(err);
      showToastMessage(err.message || 'Failed to upload platform image');
    } finally {
      setUploadingId(null);
    }
  };

  // Save All Changes (Kitchen + Platforms)
  const handleSaveAllChanges = async () => {
    setIsSaving(true);
    try {
      // 1. Save Kitchen Name if modified
      if (kitchenName.trim()) {
        try {
          const updated = await saveKitchenName(kitchenName.trim());
          setKitchenInfo(updated);
        } catch (e) {
          console.warn("Could not sync kitchen name during save all", e);
        }
      }

      // 2. Validate platform names
      for (const p of platforms) {
        if (!p.name.trim()) {
          showToastMessage('Please enter a name for all platforms');
          setIsSaving(false);
          return;
        }
      }

      // Check duplicates
      const names = platforms.map(p => p.name.trim().toLowerCase());
      const hasDuplicates = names.some((name, index) => names.indexOf(name) !== index);
      if (hasDuplicates) {
        showToastMessage('Platform names must be unique');
        setIsSaving(false);
        return;
      }

      // Save to backend
      const payload = platforms.map(p => ({
        id: (!p.id || isNaN(Number(p.id)) || Number(p.id) > 1000000000) ? null : Number(p.id),
        name: p.name,
        overallPercentage: p.commission,
        profitPercentage: p.profitPercentage !== undefined ? p.profitPercentage : 0,
        imageUrl: p.imageUrl || ''
      }));
      await updateDeliveryApps(payload);

      // Re-fetch platforms to get backend-generated IDs
      const data = await fetchDeliveryApps();
      const formatted = (Array.isArray(data) ? data : []).map((p: any) => ({
        id: String(p.id),
        name: p.name,
        commission: p.commission !== undefined ? p.commission : (p.overallPercentage !== undefined ? p.overallPercentage : (p as any).overallPercentrage),
        profitPercentage: p.profitPercentage !== undefined ? p.profitPercentage : 0,
        imageUrl: p.imageUrl || (p as any).logoUrl || ''
      }));
      setPlatforms(formatted);
      showToastMessage('All settings saved successfully');
    } catch (err: any) {
      console.error(err);
      showToastMessage(err.message || 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="relative w-full space-y-6 animate-fade-in pt-4">
      {/* Local Toast Fallback */}
      {localToast && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-zinc-900 border border-yellow-500/30 text-white px-4 py-3 rounded-lg shadow-xl">
          <CheckCircle2 className="w-5 h-5 text-yellow-400" />
          <span className="text-sm font-medium">{localToast}</span>
        </div>
      )}

      {/* Settings Grid Panel */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Settings menu sidebar */}
        <div className="md:col-span-4 bg-zinc-950 border border-zinc-900 rounded-2xl p-4 flex flex-col space-y-1.5">
          <div className="px-3 py-2 text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
            Configuration
          </div>

          {/* Kitchen Details tab button (No kitchen name text) */}
          <button
            type="button"
            onClick={() => setActiveTab('kitchen')}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-xs font-semibold tracking-wide transition cursor-pointer ${
              activeTab === 'kitchen'
                ? 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
            }`}
          >
            <div className="flex items-center gap-3">
              <Store className="w-4 h-4 flex-shrink-0 text-yellow-400" />
              <span>Kitchen Details</span>
            </div>
          </button>
          
          {/* Food Delivery Platforms tab button */}
          <button
            type="button"
            onClick={() => setActiveTab('platforms')}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-xs font-semibold tracking-wide transition cursor-pointer ${
              activeTab === 'platforms'
                ? 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
            }`}
          >
            <div className="flex items-center gap-3">
              <Laptop className="w-4 h-4 flex-shrink-0 text-yellow-400" />
              <span>Food Delivery Platforms</span>
            </div>
            <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full font-mono">
              {platforms.length}
            </span>
          </button>
        </div>

        {/* Right Column: Settings detail panels */}
        <div className="md:col-span-8 space-y-6">

          {/* SECTION 1: Kitchen Details / Kitchen Name */}
          {activeTab === 'kitchen' && (
            <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-6 flex flex-col space-y-5">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                    <Store className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      Kitchen Name
                      {kitchenInfo?.name ? (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium">
                          <ShieldCheck className="w-3 h-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 px-2 py-0.5 rounded-full font-medium">
                          Not Set
                        </span>
                      )}
                    </h3>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      Enter your kitchen name. All orders, inventory, packaging, menu items, and payouts belong to this kitchen.
                    </p>
                  </div>
                </div>

                {!kitchenInfo?.name && !isEditingKitchen && (
                  <button
                    type="button"
                    onClick={() => setIsEditingKitchen(true)}
                    className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1.5 focus:outline-none cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Kitchen Name
                  </button>
                )}
              </div>

              {/* Kitchen Name Input Card or Empty State */}
              {!kitchenInfo?.name && !isEditingKitchen ? (
                <div className="p-6 bg-zinc-900/30 border border-dashed border-zinc-800 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">No Kitchen Name Added</h4>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        You haven't set a kitchen name yet. Click below to add your kitchen name.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingKitchen(true)}
                    className="bg-yellow-400 hover:bg-yellow-500 text-black font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer hover:scale-[1.01] active:scale-[0.99] whitespace-nowrap shadow-md"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Kitchen Name</span>
                  </button>
                </div>
              ) : (
                <div className="p-4 bg-zinc-900/40 border border-zinc-900 rounded-xl space-y-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                      Kitchen Name <span className="text-red-400">*</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={kitchenName}
                          onChange={(e) => setKitchenName(e.target.value)}
                          placeholder="e.g. Thrupthi Home Foods"
                          className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:border-yellow-400/50 transition"
                          autoFocus={!kitchenInfo?.name}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveKitchen}
                        disabled={isSavingKitchen}
                        className="bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer hover:scale-[1.01] active:scale-[0.99] whitespace-nowrap"
                      >
                        {isSavingKitchen ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : !kitchenInfo?.name ? (
                          <Plus className="w-4 h-4" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        <span>{!kitchenInfo?.name ? 'Add Kitchen Name' : 'Save Kitchen Name'}</span>
                      </button>
                      {!kitchenInfo?.name && isEditingKitchen && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingKitchen(false);
                            setKitchenName('');
                          }}
                          className="p-2.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: Food Delivery Platforms */}
          {activeTab === 'platforms' && (
            <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-6 min-h-[350px] flex flex-col justify-between">
              
              <div className="space-y-5 flex-1">
                {/* Header section inside the platform card */}
                <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                      Food Delivery Platforms
                    </h3>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      Define overall delivery commission rates to factor into platform menu pricing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addPlatformRow}
                    className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition flex items-center gap-1.5 focus:outline-none cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Platform
                  </button>
                </div>

                {/* Editable lists */}
                <div className="space-y-3">
                  {platforms.length === 0 ? (
                    <div className="text-center py-8 border border-dashed border-zinc-900 rounded-xl text-zinc-500 text-xs">
                      No platforms added yet. Platform pricing will match default offline pricing.
                    </div>
                  ) : (
                    platforms.map((platform) => (
                      <div
                        key={platform.id}
                        className="flex items-center gap-4 p-3 bg-zinc-900/40 border border-zinc-900 rounded-xl animate-fade-in"
                      >
                        {/* Platform Image / Logo in round circle */}
                        <div className="flex flex-col items-center shrink-0">
                          <label className="block text-[9px] font-semibold text-zinc-500 uppercase tracking-wider mb-1 text-center">
                            Image
                          </label>
                          <div className="relative group">
                            {platform.imageUrl ? (
                              <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-yellow-400/50 bg-zinc-900 shadow-sm flex items-center justify-center text-xs font-bold text-yellow-400">
                                <span className="uppercase select-none text-[11px] font-black">
                                  {platform.name ? platform.name.slice(0, 2) : 'PL'}
                                </span>
                                <img
                                  src={platform.imageUrl}
                                  alt={platform.name || 'Platform'}
                                  className="absolute inset-0 w-full h-full object-cover rounded-full"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = 'none';
                                  }}
                                />
                                {/* Hover overlay to change file */}
                                <label
                                  htmlFor={`platform-img-${platform.id}`}
                                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer text-white"
                                  title="Change file (max 100MB)"
                                >
                                  {uploadingId === platform.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
                                  ) : (
                                    <Camera className="w-4 h-4 text-yellow-400" />
                                  )}
                                </label>
                              </div>
                            ) : (
                              <label
                                htmlFor={`platform-img-${platform.id}`}
                                className="w-11 h-11 rounded-full border border-dashed border-zinc-700 hover:border-yellow-400/60 bg-zinc-900/60 flex items-center justify-center cursor-pointer text-zinc-500 hover:text-yellow-400 transition shadow-sm"
                                title="Upload logo/image (max 100MB)"
                              >
                                {uploadingId === platform.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
                                ) : (
                                  <Camera className="w-4 h-4" />
                                )}
                              </label>
                            )}

                            {/* Hidden file input */}
                            <input
                              type="file"
                              id={`platform-img-${platform.id}`}
                              className="hidden"
                              onChange={(e) => handleImageFileChange(platform.id, e)}
                            />

                            {/* Clear image button if image exists */}
                            {platform.imageUrl && (
                              <button
                                type="button"
                                onClick={() => updatePlatform(platform.id, 'imageUrl', '')}
                                className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center text-[10px] shadow transition cursor-pointer"
                                title="Remove image"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Name Input */}
                        <div className="flex-1">
                          <label className="block text-[9px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                            Platform Name
                          </label>
                          <input
                            type="text"
                            placeholder="Platform Name (e.g. Zomato)"
                            value={platform.name}
                            onChange={(e) => updatePlatform(platform.id, 'name', e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-yellow-400/50"
                          />
                        </div>

                        {/* Overall Commission Input */}
                        <div className="w-32">
                          <label className="block text-[9px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                            Overall %
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              placeholder="0"
                              value={platform.commission !== undefined && platform.commission !== 0 ? platform.commission : (platform.commission === 0 ? '0' : '')}
                              onChange={(e) => updatePlatform(platform.id, 'commission', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:border-yellow-400/50 font-mono"
                            />
                            <span className="text-xs text-zinc-500">%</span>
                          </div>
                        </div>

                        {/* Profit Percentage Input */}
                        <div className="w-32">
                          <label className="block text-[9px] font-semibold text-emerald-400 uppercase tracking-wider mb-1">
                            Profit Percentage %
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              placeholder="e.g. 20"
                              value={platform.profitPercentage !== undefined && platform.profitPercentage !== 0 ? platform.profitPercentage : (platform.profitPercentage === 0 ? '0' : '')}
                              onChange={(e) => updatePlatform(platform.id, 'profitPercentage', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                              className="w-full bg-zinc-900 border border-zinc-800 text-emerald-400 rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:border-emerald-400/50 font-bold font-mono"
                            />
                            <span className="text-xs text-emerald-500 font-bold">%</span>
                          </div>
                        </div>

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => removePlatformRow(platform.id)}
                          className="p-2 hover:bg-zinc-800 text-zinc-500 hover:text-red-400 rounded-lg transition mt-4 cursor-pointer"
                          title="Delete platform"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Save Changes button placed directly inside the details section card at the bottom */}
              <div className="flex justify-end pt-4 border-t border-zinc-900 mt-6">
                <button
                  onClick={handleSaveAllChanges}
                  disabled={isSaving}
                  className="bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Save All Settings</span>
                </button>
              </div>

            </div>
          )}

        </div>

      </div>

    </div>
  );
};

export default SettingsComponent;
