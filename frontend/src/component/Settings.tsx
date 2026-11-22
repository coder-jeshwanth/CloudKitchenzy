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
  ShieldCheck,
  User,
  Building2,
  LogOut,
  Edit2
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
  theme?: 'dark' | 'light';
  email?: string;
  onLogout?: () => void;
}

const SettingsComponent: React.FC<SettingsProps> = ({ 
  triggerToast, 
  theme = 'dark',
  email: propEmail,
  onLogout 
}) => {
  const isLight = theme === 'light';

  // Admin Profile State
  const [adminEmail, setAdminEmail] = useState<string>(() => {
    return propEmail || localStorage.getItem('adminEmail') || '';
  });

  const [adminName, setAdminName] = useState<string>(() => {
    const saved = localStorage.getItem('adminName');
    if (saved && saved.trim()) return saved;
    const em = propEmail || localStorage.getItem('adminEmail') || '';
    if (em) {
      const part = em.split('@')[0];
      return part.charAt(0).toUpperCase() + part.slice(1);
    }
    return 'Admin User';
  });

  const [isEditingAdminName, setIsEditingAdminName] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>(adminName);

  useEffect(() => {
    if (propEmail) setAdminEmail(propEmail);
  }, [propEmail]);

  const handleSaveAdminName = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      showToastMessage('Name cannot be empty');
      return;
    }
    setAdminName(trimmed);
    localStorage.setItem('adminName', trimmed);
    setIsEditingAdminName(false);
    showToastMessage(`Profile name updated to "${trimmed}"`);
  };

  const handleSignOut = () => {
    if (onLogout) {
      onLogout();
    } else {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('adminEmail');
      localStorage.removeItem('adminName');
      localStorage.removeItem('kitchenName');
      window.location.reload();
    }
  };

  const getInitials = () => {
    if (adminName && adminName.trim()) {
      const parts = adminName.trim().split(' ').filter(Boolean);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return adminName.slice(0, 2).toUpperCase();
    }
    if (adminEmail) {
      return adminEmail.slice(0, 2).toUpperCase();
    }
    return 'AD';
  };

  // Kitchen State
  const [kitchenInfo, setKitchenInfo] = useState<KitchenInfo | null>(null);
  const [kitchenName, setKitchenName] = useState<string>('');
  const [isEditingKitchen, setIsEditingKitchen] = useState<boolean>(false);
  const [isSavingKitchen, setIsSavingKitchen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'kitchen' | 'platforms'>('profile');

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
      showToastMessage(`Kitchen name updated to "${updated.name}"`);
    } catch (err: any) {
      console.error(err);
      showToastMessage(err.message || 'Failed to update kitchen name');
    } finally {
      setIsSavingKitchen(false);
    }
  };

  // Check if kitchen name was modified
  const isNewKitchen = !kitchenInfo?.name;
  const hasNameChanged = isNewKitchen
    ? kitchenName.trim().length > 0
    : kitchenName.trim() !== (kitchenInfo?.name || '').trim() && kitchenName.trim().length > 0;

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
    <div className={`relative w-full space-y-6 animate-fade-in pt-4 ${isLight ? 'settings-light' : ''}`}>
      {/* Local Toast Fallback */}
      {localToast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-xl ${
          isLight
            ? 'bg-white border border-zinc-200 text-zinc-900'
            : 'bg-zinc-900 border border-yellow-500/30 text-white'
        }`}>
          <CheckCircle2 className={`w-5 h-5 ${isLight ? 'text-amber-500' : 'text-yellow-400'}`} />
          <span className="text-sm font-medium">{localToast}</span>
        </div>
      )}

      {/* Settings Grid Panel */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Settings menu sidebar */}
        <div className={`md:col-span-4 rounded-2xl p-4 flex flex-col space-y-1.5 transition-colors ${
          isLight ? 'bg-white border border-zinc-200 shadow-sm' : 'bg-zinc-950 border border-zinc-900'
        }`}>
          <div className="px-3 py-2 text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
            Configuration
          </div>

          {/* Profile tab button */}
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-xs font-semibold tracking-wide transition cursor-pointer ${
              activeTab === 'profile'
                ? isLight
                  ? 'bg-amber-50 text-amber-900 border-l-4 border-amber-500 font-bold shadow-sm'
                  : 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                : isLight
                  ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
            }`}
          >
            <div className="flex items-center gap-3">
              <User className={`w-4 h-4 flex-shrink-0 ${
                activeTab === 'profile'
                  ? isLight ? 'text-amber-600' : 'text-yellow-400'
                  : isLight ? 'text-zinc-400' : 'text-zinc-500'
              }`} />
              <span>Profile</span>
            </div>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
              isLight ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
            }`}>
              Active
            </span>
          </button>

          {/* Kitchen Details tab button (No kitchen name text) */}
          <button
            type="button"
            onClick={() => setActiveTab('kitchen')}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-xs font-semibold tracking-wide transition cursor-pointer ${
              activeTab === 'kitchen'
                ? isLight
                  ? 'bg-amber-50 text-amber-900 border-l-4 border-amber-500 font-bold shadow-sm'
                  : 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                : isLight
                  ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
            }`}
          >
            <div className="flex items-center gap-3">
              <Store className={`w-4 h-4 flex-shrink-0 ${
                activeTab === 'kitchen'
                  ? isLight ? 'text-amber-600' : 'text-yellow-400'
                  : isLight ? 'text-zinc-400' : 'text-zinc-500'
              }`} />
              <span>Kitchen Details</span>
            </div>
          </button>
          
          {/* Food Delivery Platforms tab button */}
          <button
            type="button"
            onClick={() => setActiveTab('platforms')}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-xs font-semibold tracking-wide transition cursor-pointer ${
              activeTab === 'platforms'
                ? isLight
                  ? 'bg-amber-50 text-amber-900 border-l-4 border-amber-500 font-bold shadow-sm'
                  : 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                : isLight
                  ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'
            }`}
          >
            <div className="flex items-center gap-3">
              <Laptop className={`w-4 h-4 flex-shrink-0 ${
                activeTab === 'platforms'
                  ? isLight ? 'text-amber-600' : 'text-yellow-400'
                  : isLight ? 'text-zinc-400' : 'text-zinc-500'
              }`} />
              <span>Food Delivery Platforms</span>
            </div>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
              isLight ? 'bg-zinc-100 text-zinc-700 border border-zinc-200' : 'bg-zinc-800 text-zinc-400'
            }`}>
              {platforms.length}
            </span>
          </button>
        </div>

        {/* Right Column: Settings detail panels */}
        <div className="md:col-span-8 space-y-6">

          {/* SECTION 0: Profile Configuration */}
          {activeTab === 'profile' && (
            <div className={`rounded-2xl p-6 flex flex-col space-y-6 transition-colors ${
              isLight ? 'bg-white border border-zinc-200 shadow-sm' : 'bg-zinc-950 border border-zinc-900'
            }`}>
              {/* Header */}
              <div className={`flex items-center justify-between pb-4 border-b ${
                isLight ? 'border-zinc-200' : 'border-zinc-900'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    isLight ? 'bg-amber-50 border border-amber-200 text-amber-600' : 'bg-yellow-400/10 border border-yellow-400/20 text-yellow-400'
                  }`}>
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${
                      isLight ? 'text-zinc-900' : 'text-white'
                    }`}>
                      Profile Details
                      <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        isLight
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      }`}>
                        <ShieldCheck className="w-3 h-3" /> Active
                      </span>
                    </h3>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      View and manage your administrator identity, authenticated email, and session.
                    </p>
                  </div>
                </div>
              </div>

              {/* Profile Hero Card */}
              <div className={`p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border transition-colors ${
                isLight ? 'bg-zinc-50/80 border-zinc-200' : 'bg-zinc-900/40 border-zinc-900'
              }`}>
                <div className="flex items-center gap-4 min-w-0">
                  {/* Large Avatar */}
                  <div className="w-16 h-16 rounded-2xl bg-yellow-400 text-black font-black text-xl flex items-center justify-center shadow-lg shadow-yellow-400/10 shrink-0 select-none">
                    {getInitials()}
                  </div>

                  <div className="min-w-0">
                    {isEditingAdminName ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="Your Name"
                          className={`px-3 py-1.5 text-sm font-bold rounded-lg focus:outline-none ${
                            isLight
                              ? 'bg-white border border-zinc-300 text-zinc-900 focus:border-amber-500'
                              : 'bg-zinc-900 border border-zinc-700 text-white focus:border-yellow-400'
                          }`}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleSaveAdminName}
                          className="px-3 py-1.5 bg-yellow-400 hover:bg-yellow-500 text-black font-bold text-xs rounded-lg transition cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingAdminName(false);
                            setNameInput(adminName);
                          }}
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            isLight ? 'hover:bg-zinc-200 text-zinc-500' : 'hover:bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h4 className={`text-base font-bold truncate ${isLight ? 'text-zinc-900' : 'text-white'}`}>
                          {adminName}
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setNameInput(adminName);
                            setIsEditingAdminName(true);
                          }}
                          className={`p-1 rounded-md transition cursor-pointer ${
                            isLight ? 'text-zinc-400 hover:text-amber-600 hover:bg-zinc-200/60' : 'text-zinc-500 hover:text-yellow-400 hover:bg-zinc-800'
                          }`}
                          title="Edit Display Name"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <p className={`text-xs mt-0.5 truncate max-w-[280px] sm:max-w-md ${
                      isLight ? 'text-zinc-600' : 'text-zinc-400'
                    }`}>
                      {adminEmail || 'admin@hungryyard.com'}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="font-semibold text-xs text-yellow-600 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-yellow-500 inline-block animate-pulse"></span>
                        Verified Store Admin
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Profile Details List */}
              <div className={`divide-y rounded-2xl border overflow-hidden ${
                isLight ? 'divide-zinc-200 border-zinc-200 bg-white' : 'divide-zinc-900 border-zinc-900 bg-zinc-900/20'
              }`}>
                {/* Account Type */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-1">
                  <span className={`text-xs font-semibold ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    Account Type
                  </span>
                  <span className="font-semibold text-xs text-yellow-600 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-yellow-500 inline-block animate-pulse"></span>
                    Verified Store Admin
                  </span>
                </div>

                {/* Registered Email */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-1">
                  <span className={`text-xs font-semibold ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    Registered Email
                  </span>
                  <span className={`text-xs font-mono font-medium ${isLight ? 'text-zinc-800' : 'text-zinc-200'}`}>
                    {adminEmail || 'admin@hungryyard.com'}
                  </span>
                </div>

                {/* Merchant Store / Kitchen */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-1">
                  <span className={`text-xs font-semibold ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    Merchant Store
                  </span>
                  <span className={`text-xs font-semibold flex items-center gap-1.5 ${isLight ? 'text-zinc-900' : 'text-white'}`}>
                    <Building2 className={`w-3.5 h-3.5 ${isLight ? 'text-amber-600' : 'text-yellow-400'}`} />
                    {kitchenInfo?.name || 'Hungry Yard Outlet #4'}
                  </span>
                </div>

                {/* System Role */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-1">
                  <span className={`text-xs font-semibold ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    System Role
                  </span>
                  <span className={`font-mono text-xs px-2.5 py-1 rounded inline-block w-fit ${
                    isLight ? 'bg-zinc-100 text-zinc-700 border border-zinc-200' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                  }`}>
                    SYSTEM_SUPERUSER
                  </span>
                </div>

                {/* Session Security */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-1">
                  <span className={`text-xs font-semibold ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    Authentication Status
                  </span>
                  <span className="text-xs font-semibold text-emerald-500 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Authenticated (OTP Verified)
                  </span>
                </div>
              </div>

              {/* Logout Section */}
              <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                isLight ? 'bg-red-50/50 border-red-200/80' : 'bg-red-950/10 border-red-900/30'
              }`}>
                <div>
                  <h5 className={`text-xs font-bold ${isLight ? 'text-red-900' : 'text-red-400'}`}>
                    Session & Security
                  </h5>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-red-700/80' : 'text-zinc-400'}`}>
                    Signing out will clear your session credentials from this browser.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-4 py-2.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer shadow-md shadow-red-600/20 whitespace-nowrap self-start sm:self-auto"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>

            </div>
          )}

          {/* SECTION 1: Kitchen Details / Kitchen Name */}
          {activeTab === 'kitchen' && (
            <div className={`rounded-2xl p-6 flex flex-col space-y-5 transition-colors ${
              isLight ? 'bg-white border border-zinc-200 shadow-sm' : 'bg-zinc-950 border border-zinc-900'
            }`}>
              {/* Header */}
              <div className={`flex items-center justify-between pb-3 border-b ${
                isLight ? 'border-zinc-200' : 'border-zinc-900'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    isLight ? 'bg-amber-50 border border-amber-200 text-amber-600' : 'bg-yellow-400/10 border border-yellow-400/20 text-yellow-400'
                  }`}>
                    <Store className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${
                      isLight ? 'text-zinc-900' : 'text-white'
                    }`}>
                      Kitchen Name
                      {kitchenInfo?.name ? (
                        <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          isLight
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}>
                          <ShieldCheck className="w-3 h-3" /> Active
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          isLight
                            ? 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                            : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                        }`}>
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
                    className={`text-xs font-bold transition flex items-center gap-1.5 focus:outline-none cursor-pointer ${
                      isLight ? 'text-amber-600 hover:text-amber-700' : 'text-yellow-400 hover:text-yellow-300'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Kitchen Name
                  </button>
                )}
              </div>

              {/* Kitchen Name Input Card or Empty State */}
              {!kitchenInfo?.name && !isEditingKitchen ? (
                <div className={`p-6 border border-dashed rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                  isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900/30 border-zinc-800'
                }`}>
                  <div className="flex items-center gap-3.5">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isLight ? 'bg-amber-50 border border-amber-200 text-amber-600' : 'bg-yellow-400/10 border border-yellow-400/20 text-yellow-400'
                    }`}>
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className={`text-sm font-bold ${isLight ? 'text-zinc-900' : 'text-white'}`}>No Kitchen Name Added</h4>
                      <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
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
                <div className={`p-4 rounded-xl space-y-3 transition-colors ${
                  isLight ? 'bg-zinc-50/80 border border-zinc-200' : 'bg-zinc-900/40 border border-zinc-900'
                }`}>
                  <div>
                    <label className={`block text-[10px] font-semibold uppercase tracking-wider mb-1.5 ${
                      isLight ? 'text-zinc-600' : 'text-zinc-400'
                    }`}>
                      Kitchen Name <span className="text-red-400">*</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={kitchenName}
                          onChange={(e) => setKitchenName(e.target.value)}
                          placeholder="e.g. Thrupthi Home Foods"
                          className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none transition ${
                            isLight
                              ? 'bg-white border border-zinc-300 text-zinc-900 placeholder-zinc-400 focus:border-amber-500 shadow-sm'
                              : 'bg-zinc-900 border border-zinc-800 text-white placeholder-zinc-500 focus:border-yellow-400/50'
                          }`}
                          autoFocus={!kitchenInfo?.name}
                        />
                      </div>
                      {/* Button is visible ONLY when user changes kitchen name (or adding initial name) */}
                      {hasNameChanged && (
                        <button
                          type="button"
                          onClick={handleSaveKitchen}
                          disabled={isSavingKitchen}
                          className="bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer hover:scale-[1.01] active:scale-[0.99] whitespace-nowrap shadow-sm"
                        >
                          {isSavingKitchen ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isNewKitchen ? (
                            <Plus className="w-4 h-4" />
                          ) : (
                            <Save className="w-4 h-4" />
                          )}
                          <span>{isNewKitchen ? 'Add Kitchen Name' : 'Update Name'}</span>
                        </button>
                      )}
                      {!kitchenInfo?.name && isEditingKitchen && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingKitchen(false);
                            setKitchenName('');
                          }}
                          className={`p-2.5 rounded-xl transition cursor-pointer ${
                            isLight ? 'hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900' : 'hover:bg-zinc-800 text-zinc-400 hover:text-white'
                          }`}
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
            <div className={`rounded-2xl p-6 min-h-[350px] flex flex-col justify-between transition-colors ${
              isLight ? 'bg-white border border-zinc-200 shadow-sm' : 'bg-zinc-950 border border-zinc-900'
            }`}>
              
              <div className="space-y-5 flex-1">
                {/* Header section inside the platform card */}
                <div className={`flex items-center justify-between pb-3 border-b ${
                  isLight ? 'border-zinc-200' : 'border-zinc-900'
                }`}>
                  <div>
                    <h3 className={`text-sm font-bold uppercase tracking-wider ${
                      isLight ? 'text-zinc-900' : 'text-white'
                    }`}>
                      Food Delivery Platforms
                    </h3>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      Define overall delivery commission rates to factor into platform menu pricing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addPlatformRow}
                    className={`text-xs font-bold transition flex items-center gap-1.5 focus:outline-none cursor-pointer ${
                      isLight ? 'text-amber-600 hover:text-amber-700' : 'text-yellow-400 hover:text-yellow-300'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Platform
                  </button>
                </div>

                {/* Editable lists */}
                <div className="space-y-3">
                  {platforms.length === 0 ? (
                    <div className={`text-center py-8 border border-dashed rounded-xl text-xs ${
                      isLight ? 'border-zinc-200 text-zinc-400 bg-zinc-50/50' : 'border-zinc-900 text-zinc-500'
                    }`}>
                      No platforms added yet. Platform pricing will match default offline pricing.
                    </div>
                  ) : (
                    platforms.map((platform) => (
                      <div
                        key={platform.id}
                        className={`flex items-center gap-4 p-3 rounded-xl animate-fade-in border transition-colors ${
                          isLight ? 'bg-zinc-50/80 border-zinc-200 hover:border-zinc-300' : 'bg-zinc-900/40 border-zinc-900'
                        }`}
                      >
                        {/* Platform Image / Logo in round circle */}
                        <div className="flex flex-col items-center shrink-0">
                          <label className="block text-[9px] font-semibold text-zinc-500 uppercase tracking-wider mb-1 text-center">
                            Image
                          </label>
                          <div className="relative group">
                            {platform.imageUrl ? (
                              <div className={`relative w-11 h-11 rounded-full overflow-hidden border-2 shadow-sm flex items-center justify-center text-xs font-bold ${
                                isLight ? 'border-amber-400 bg-white text-amber-700' : 'border-yellow-400/50 bg-zinc-900 text-yellow-400'
                              }`}>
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
                                className={`w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer transition shadow-sm ${
                                  isLight
                                    ? 'border-dashed border-zinc-300 hover:border-amber-500 bg-white text-zinc-400 hover:text-amber-600'
                                    : 'border-dashed border-zinc-700 hover:border-yellow-400/60 bg-zinc-900/60 text-zinc-500 hover:text-yellow-400'
                                }`}
                                title="Upload logo/image (max 100MB)"
                              >
                                {uploadingId === platform.id ? (
                                  <Loader2 className={`w-4 h-4 animate-spin ${isLight ? 'text-amber-600' : 'text-yellow-400'}`} />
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
                          <label className={`block text-[9px] font-semibold uppercase tracking-wider mb-1 ${
                            isLight ? 'text-zinc-600' : 'text-zinc-500'
                          }`}>
                            Platform Name
                          </label>
                          <input
                            type="text"
                            placeholder="Platform Name (e.g. Zomato)"
                            value={platform.name}
                            onChange={(e) => updatePlatform(platform.id, 'name', e.target.value)}
                            className={`w-full rounded-lg px-3 py-1.5 text-xs focus:outline-none transition ${
                              isLight
                                ? 'bg-white border border-zinc-300 text-zinc-900 placeholder-zinc-400 focus:border-amber-500 shadow-sm'
                                : 'bg-zinc-900 border border-zinc-800 text-white focus:border-yellow-400/50'
                            }`}
                          />
                        </div>

                        {/* Overall Commission Input */}
                        <div className="w-32">
                          <label className={`block text-[9px] font-semibold uppercase tracking-wider mb-1 ${
                            isLight ? 'text-zinc-600' : 'text-zinc-500'
                          }`}>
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
                              className={`w-full rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none font-mono transition ${
                                isLight
                                  ? 'bg-white border border-zinc-300 text-zinc-900 focus:border-amber-500 shadow-sm'
                                  : 'bg-zinc-900 border border-zinc-800 text-white focus:border-yellow-400/50'
                              }`}
                            />
                            <span className="text-xs text-zinc-500">%</span>
                          </div>
                        </div>

                        {/* Profit Percentage Input */}
                        <div className="w-32">
                          <label className={`block text-[9px] font-semibold uppercase tracking-wider mb-1 ${
                            isLight ? 'text-emerald-700' : 'text-emerald-400'
                          }`}>
                            Profit Percentage %
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              placeholder="e.g. 20"
                              value={platform.profitPercentage !== undefined && platform.profitPercentage !== 0 ? platform.profitPercentage : (platform.profitPercentage === 0 ? '0' : '')}
                              onChange={(e) => updatePlatform(platform.id, 'profitPercentage', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                              className={`w-full rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none font-bold font-mono transition ${
                                isLight
                                  ? 'bg-white border border-zinc-300 text-emerald-700 focus:border-emerald-500 shadow-sm'
                                  : 'bg-zinc-900 border border-zinc-800 text-emerald-400 focus:border-emerald-400/50'
                              }`}
                            />
                            <span className={`text-xs font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-500'}`}>%</span>
                          </div>
                        </div>

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => removePlatformRow(platform.id)}
                          className={`p-2 rounded-lg transition mt-4 cursor-pointer ${
                            isLight
                              ? 'hover:bg-red-50 text-zinc-400 hover:text-red-600'
                              : 'hover:bg-zinc-800 text-zinc-500 hover:text-red-400'
                          }`}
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
              <div className={`flex justify-end pt-4 border-t mt-6 ${
                isLight ? 'border-zinc-200' : 'border-zinc-900'
              }`}>
                <button
                  onClick={handleSaveAllChanges}
                  disabled={isSaving}
                  className="bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer hover:scale-[1.01] active:scale-[0.99] shadow-sm"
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
