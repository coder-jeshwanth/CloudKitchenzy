import React, { useState, useEffect } from 'react';
import {
  Laptop,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Loader2,
  Camera,
  X
} from 'lucide-react';
import { fetchDeliveryApps, updateDeliveryApps, uploadDeliveryAppImage } from '../apiConfig';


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
  // Platforms State
  const [platforms, setPlatforms] = useState<DeliveryPlatform[]>([]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  // Load platforms on mount
  useEffect(() => {
    const loadPlatforms = async () => {
      try {
        const data = await fetchDeliveryApps();
        const formatted = data.map((p: any) => ({
          id: String(p.id),
          name: p.name,
          commission: p.commission !== undefined ? p.commission : (p.overallPercentage !== undefined ? p.overallPercentage : p.overallPercentrage),
          profitPercentage: p.profitPercentage !== undefined ? p.profitPercentage : 0,
          imageUrl: p.imageUrl || p.logoUrl || ''
        }));
        setPlatforms(formatted);
      } catch (err: any) {
        console.error("Failed to load platforms from API, trying local storage", err);
        const saved = localStorage.getItem('deliveryPlatforms');
        if (saved) {
          setPlatforms(JSON.parse(saved));
        } else {
          // Initialize with default platforms if nothing is saved
          const defaults = [
            { id: '1', name: 'Zomato', commission: 25, profitPercentage: 0, imageUrl: '' },
            { id: '2', name: 'Swiggy', commission: 25, profitPercentage: 0, imageUrl: '' },
            { id: '3', name: 'Ownly', commission: 0, profitPercentage: 0, imageUrl: '' }
          ];
          setPlatforms(defaults);
          localStorage.setItem('deliveryPlatforms', JSON.stringify(defaults));
        }
      }
    };
    loadPlatforms();
  }, []);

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

  // File Upload Action for a platform (supports any file format up to 100MB)
  const handleImageFileChange = async (platformId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset file input value so user can re-select same file if needed
    e.target.value = '';

    // Max 100MB check
    const MAX_SIZE_BYTES = 100 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      showToastMessage('File exceeds 100MB limit. Please upload a file under 100MB.');
      return;
    }

    try {
      setUploadingId(platformId);
      const res = await uploadDeliveryAppImage(file);
      if (res && res.imageUrl) {
        updatePlatform(platformId, 'imageUrl', res.imageUrl);
        showToastMessage('Platform file uploaded successfully');
      }
    } catch (err: any) {
      console.error('Failed to upload file', err);
      showToastMessage(err.message || 'Failed to upload platform file');
    } finally {
      setUploadingId(null);
    }
  };

  // Save changes action
  const handleSaveAllChanges = async () => {
    setIsSaving(true);
    try {
      const payload = platforms.map(p => ({
        id: p.id,
        name: p.name,
        overallPercentage: p.commission,
        profitPercentage: p.profitPercentage !== undefined ? p.profitPercentage : 0,
        imageUrl: p.imageUrl || ''
      }));
      await updateDeliveryApps(payload);

      // Re-fetch platforms to get backend-generated IDs
      const data = await fetchDeliveryApps();
      const formatted = data.map((p: any) => ({
        id: String(p.id),
        name: p.name,
        commission: p.commission !== undefined ? p.commission : (p.overallPercentage !== undefined ? p.overallPercentage : p.overallPercentrage),
        profitPercentage: p.profitPercentage !== undefined ? p.profitPercentage : 0,
        imageUrl: p.imageUrl || p.logoUrl || ''
      }));
      setPlatforms(formatted);
      localStorage.setItem('deliveryPlatforms', JSON.stringify(formatted));
      showToastMessage('Settings saved successfully');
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
        
        {/* Left Column: Settings menu sidebar (Only keeping Food Delivery Platforms) */}
        <div className="md:col-span-4 bg-zinc-950 border border-zinc-900 rounded-2xl p-4 flex flex-col space-y-1">
          <button
            className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-xs font-semibold tracking-wide bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400 text-left cursor-pointer"
          >
            <Laptop className="w-4 h-4 flex-shrink-0 text-yellow-400" />
            <span>Food Delivery Platforms</span>
          </button>
        </div>

        {/* Right Column: Settings detail panel */}
        <div className="md:col-span-8 bg-zinc-950 border border-zinc-900 rounded-2xl p-6 min-h-[350px] flex flex-col justify-between">
          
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
                            className="w-11 h-11 rounded-full border-2 border-dashed border-zinc-700 hover:border-yellow-400 bg-zinc-900/70 hover:bg-zinc-800 flex items-center justify-center cursor-pointer text-zinc-500 hover:text-yellow-400 transition shadow-inner group"
                            title="Upload file (max 100MB)"
                          >
                            {uploadingId === platform.id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
                            ) : (
                              <Camera className="w-4 h-4 group-hover:scale-110 transition-transform" />
                            )}
                          </label>
                        )}

                        {/* Remove Image/File button if present */}
                        {platform.imageUrl && (
                          <button
                            type="button"
                            onClick={() => updatePlatform(platform.id, 'imageUrl', '')}
                            className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 hover:bg-rose-500 text-white rounded-full flex items-center justify-center shadow-md transition cursor-pointer"
                            title="Remove file"
                          >
                            <X className="w-2.5 h-2.5 stroke-[3]" />
                          </button>
                        )}

                        <input
                          id={`platform-img-${platform.id}`}
                          type="file"
                          className="hidden"
                          onChange={(e) => handleImageFileChange(platform.id, e)}
                          disabled={uploadingId === platform.id}
                        />
                      </div>
                    </div>

                    {/* Name input */}
                    <div className="flex-1">
                      <label className="block text-[9px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                        Food Application Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Swiggy"
                        value={platform.name}
                        onChange={(e) => updatePlatform(platform.id, 'name', e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-yellow-400/50"
                      />
                    </div>

                    {/* Percentage Input */}
                    <div className="w-32">
                      <label className="block text-[9px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                        Overall Commission %
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          required
                          min="0"
                          max="100"
                          placeholder="e.g. 25"
                          value={platform.commission !== undefined && platform.commission !== 0 ? platform.commission : (platform.commission === 0 ? '0' : '')}
                          onChange={(e) => updatePlatform(platform.id, 'commission', e.target.value === '' ? '' : (parseFloat(e.target.value) || 0))}
                          className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:border-yellow-400/50 font-bold font-mono"
                        />
                        <span className="text-xs text-zinc-500 font-bold">%</span>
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
              <span>Save Changes</span>
            </button>
          </div>

        </div>

      </div>

    </div>
  );
};

export default SettingsComponent;
