import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Volume2,
  VolumeX,
  Package,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { fetchActivePackagingAlarms, acknowledgePackagingAlarm, getFullMediaUrl } from '../apiConfig';

export interface PackagingAlarmItem {
  id: number;
  name: string;
  currentStock: number;
  stockReminder: number;
  unitType: string;
  imageUrl?: string;
}

export const PackagingAlarmNotificationModal: React.FC = () => {
  const [alertItems, setAlertItems] = useState<PackagingAlarmItem[]>([]);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isAlarmActive, setIsAlarmActive] = useState<boolean>(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isDismissing, setIsDismissing] = useState<boolean>(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Web Audio fallback synthesizer for emergency beep if no custom audio file is uploaded
  const audioContextRef = useRef<AudioContext | null>(null);
  const synthIntervalRef = useRef<any>(null);

  const startFallbackBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      if (synthIntervalRef.current) clearInterval(synthIntervalRef.current);

      const playBeep = () => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
          osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3); // Drop to A4

          gain.gain.setValueAtTime(0.3, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start();
          osc.stop(ctx.currentTime + 0.35);
        } catch (e) {
          // Ignore
        }
      };

      playBeep();
      synthIntervalRef.current = setInterval(playBeep, 800);
    } catch (e) {
      // AudioContext not allowed without interaction
    }
  };

  const stopFallbackBeep = () => {
    if (synthIntervalRef.current) {
      clearInterval(synthIntervalRef.current);
      synthIntervalRef.current = null;
    }
  };

  // Play audio sound
  const playAlarmSound = (soundUrl?: string | null) => {
    if (soundUrl && soundUrl.trim()) {
      stopFallbackBeep();
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.src = getFullMediaUrl(soundUrl);
      audio.loop = true;
      audio.muted = isMuted;

      audio.play().then(() => {
        setIsAudioPlaying(true);
        setAutoplayBlocked(false);
      }).catch((err) => {
        console.warn('Autoplay blocked by browser policy:', err);
        setAutoplayBlocked(true);
        setIsAudioPlaying(false);
        // Try fallback beep
        startFallbackBeep();
      });
    } else {
      // No custom audio uploaded yet, play synthesis beep
      startFallbackBeep();
      setIsAudioPlaying(true);
    }
  };

  // Stop audio sound
  const stopAlarmSound = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopFallbackBeep();
    setIsAudioPlaying(false);
  };

  // Poll for active unacknowledged packaging alarms
  const checkAlarms = async () => {
    try {
      const data = await fetchActivePackagingAlarms();
      if (data && data.hasAlarm && Array.isArray(data.alertItems) && data.alertItems.length > 0) {
        setAlertItems(data.alertItems);
        setAudioUrl(data.audioUrl || null);
        setIsAlarmActive(true);

        // If not already playing, start the alarm music
        if (!isAudioPlaying) {
          playAlarmSound(data.audioUrl);
        }
      } else {
        // No active alarms
        if (isAlarmActive) {
          setIsAlarmActive(false);
          stopAlarmSound();
        }
      }
    } catch (err) {
      // Background poll error; ignore silently
    }
  };

  useEffect(() => {
    // Initial check on mount
    checkAlarms();

    // Periodic check every 8 seconds
    const intervalId = setInterval(checkAlarms, 8000);

    // Event listener for instant check when stock changes in UI
    const handleStockUpdated = () => {
      checkAlarms();
    };
    window.addEventListener('packaging-stock-updated', handleStockUpdated);
    window.addEventListener('focus', checkAlarms);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('packaging-stock-updated', handleStockUpdated);
      window.removeEventListener('focus', checkAlarms);
      stopAlarmSound();
    };
  }, []);

  // Handle Mute Toggle
  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }
    if (nextMuted) {
      stopFallbackBeep();
    } else if (!audioUrl) {
      startFallbackBeep();
    }
  };

  // Handle User Clicking Autoplay Unmute
  const handleEnableAudio = () => {
    setAutoplayBlocked(false);
    playAlarmSound(audioUrl);
  };

  // Handle "OK Got It" button click
  const handleAcknowledge = async () => {
    setIsDismissing(true);
    stopAlarmSound();
    try {
      const ids = alertItems.map((it) => it.id);
      await acknowledgePackagingAlarm(ids);
      setIsAlarmActive(false);
      setAlertItems([]);
    } catch (err) {
      console.error('Failed to acknowledge packaging alarm:', err);
      // Still close modal to not block user
      setIsAlarmActive(false);
    } finally {
      setIsDismissing(false);
    }
  };

  if (!isAlarmActive || alertItems.length === 0) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg bg-zinc-950 border-2 border-red-500/80 rounded-3xl shadow-2xl p-6 md:p-7 space-y-6 overflow-hidden ring-4 ring-red-500/20 animate-pulse-subtle">
        
        {/* Glow ambient background effect */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-red-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-amber-600/20 rounded-full blur-3xl pointer-events-none" />

        {/* Header with Siren Bell */}
        <div className="flex items-start justify-between gap-3 relative z-10 pb-4 border-b border-zinc-900">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0 shadow-lg shadow-red-500/30 animate-bounce">
              <Bell className="w-6 h-6 text-red-400 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/40 tracking-wider">
                  Critical Reminder
                </span>
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight mt-1 flex items-center gap-2">
                Packaging Low Stock Alarm!
              </h2>
            </div>
          </div>

          {/* Mute button */}
          <button
            type="button"
            onClick={toggleMute}
            className={`p-2.5 rounded-xl border transition cursor-pointer shrink-0 ${
              isMuted
                ? 'bg-zinc-900 text-zinc-500 border-zinc-800 hover:text-white'
                : 'bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20'
            }`}
            title={isMuted ? 'Unmute Alarm Music' : 'Mute Alarm Music'}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5 animate-pulse" />}
          </button>
        </div>

        {/* Autoplay blocked banner */}
        {autoplayBlocked && (
          <div
            onClick={handleEnableAudio}
            className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-300 font-bold flex items-center justify-between cursor-pointer hover:bg-amber-500/20 transition"
          >
            <span className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400" />
              <span>Browser blocked autoplay audio. Tap here to unmute siren.</span>
            </span>
            <span className="underline text-[11px]">Unmute &rarr;</span>
          </div>
        )}

        {/* Alert Description */}
        <p className="text-xs text-zinc-400 font-medium">
          The following packaging container{alertItems.length > 1 ? 's have' : ' has'} reached or fallen below the set <strong>Stock Reminder</strong> threshold:
        </p>

        {/* Alert Items List */}
        <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
          {alertItems.map((item) => {
            const deficit = Math.max(0, item.stockReminder - item.currentStock);
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-zinc-900/90 border border-red-500/40 flex items-center justify-between gap-3 shadow-sm hover:border-red-400 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center overflow-hidden shrink-0">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-5 h-5 text-zinc-400" />
                    )}
                  </div>
                  <div className="truncate">
                    <div className="font-extrabold text-white text-sm truncate">{item.name}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1.5">
                      <AlertCircle className="w-3 h-3 text-red-400 shrink-0" />
                      <span>Reminder Threshold: <strong>{item.stockReminder} {item.unitType}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Current Stock Badge */}
                <div className="text-right shrink-0">
                  <span className="inline-block px-3 py-1 rounded-xl bg-red-500/20 text-red-400 border border-red-500/40 text-xs font-black font-mono animate-pulse">
                    {item.currentStock} {item.unitType}
                  </span>
                  <div className="text-[10px] text-zinc-500 mt-0.5">
                    {deficit > 0 ? `${deficit} below limit` : 'At limit'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Button: "OK Got It" */}
        <div className="space-y-2 pt-2">
          <button
            type="button"
            onClick={handleAcknowledge}
            disabled={isDismissing}
            className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-red-500 via-rose-500 to-amber-500 hover:from-red-600 hover:to-amber-600 text-black font-black text-sm tracking-wide transition shadow-xl shadow-red-500/20 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-50"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>{isDismissing ? 'Saving Acknowledgment...' : 'OK, Got It (Dismiss Alarm)'}</span>
          </button>
          <p className="text-center text-[11px] text-zinc-500">
            Clicking "OK, Got It" saves your acknowledgment in the database so this alarm won't trigger again until new stock is restocked.
          </p>
        </div>

      </div>
    </div>
  );
};

export default PackagingAlarmNotificationModal;
