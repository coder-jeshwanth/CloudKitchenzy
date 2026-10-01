import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Check
} from 'lucide-react';
import { updateOrderDateTime } from '../apiConfig';

interface Order {
  id: number;
  orderNumber: string;
  orderMode: string;
  status: string;
  createdAt: string;
  [key: string]: any;
}

interface EditOrderDateTimeModalProps {
  order: Order;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedOrder: Order) => void;
  triggerToast?: (message: string) => void;
}

export const EditOrderDateTimeModal: React.FC<EditOrderDateTimeModalProps> = ({
  order,
  isOpen,
  onClose,
  onSuccess,
  triggerToast
}) => {
  // Parse initial date from order.createdAt
  const initialDate = useMemo(() => {
    if (!order?.createdAt) return new Date();
    const d = new Date(order.createdAt);
    return isNaN(d.getTime()) ? new Date() : d;
  }, [order?.createdAt]);

  // Calendar State
  const [selectedYear, setSelectedYear] = useState<number>(initialDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(initialDate.getMonth()); // 0-11
  const [selectedDay, setSelectedDay] = useState<number>(initialDate.getDate());
  
  // Viewing month/year in calendar
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());

  // Clock State
  const initialHours24 = initialDate.getHours();
  const [period, setPeriod] = useState<'AM' | 'PM'>(initialHours24 >= 12 ? 'PM' : 'AM');
  const [hour12, setHour12] = useState<number>(
    initialHours24 % 12 === 0 ? 12 : initialHours24 % 12
  );
  const [minute, setMinute] = useState<number>(initialDate.getMinutes());
  const [clockMode, setClockMode] = useState<'hour' | 'minute'>('hour');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const clockRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef<boolean>(false);

  // Mobile Scrollable Timer Refs & Lists
  const mobileHourWheelRef = useRef<HTMLDivElement>(null);
  const mobileMinuteWheelRef = useRef<HTMLDivElement>(null);
  const hoursList = useMemo(() => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], []);
  const minutesList = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  // Sync state whenever opened with a new order
  useEffect(() => {
    if (isOpen && order) {
      const d = order.createdAt ? new Date(order.createdAt) : new Date();
      const validD = isNaN(d.getTime()) ? new Date() : d;
      setSelectedYear(validD.getFullYear());
      setSelectedMonth(validD.getMonth());
      setSelectedDay(validD.getDate());
      setViewYear(validD.getFullYear());
      setViewMonth(validD.getMonth());

      const h = validD.getHours();
      const initialH12 = h % 12 === 0 ? 12 : h % 12;
      const initialMin = validD.getMinutes();
      setPeriod(h >= 12 ? 'PM' : 'AM');
      setHour12(initialH12);
      setMinute(initialMin);
      setClockMode('hour');

      // Sync mobile wheels to the initial time
      setTimeout(() => {
        if (mobileHourWheelRef.current) {
          mobileHourWheelRef.current.scrollTop = (initialH12 - 1) * 40;
        }
        if (mobileMinuteWheelRef.current) {
          mobileMinuteWheelRef.current.scrollTop = initialMin * 40;
        }
      }, 60);
    }
  }, [isOpen, order]);

  // Handlers for mobile scrollable timer
  const handleMobileHourScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const idx = Math.round(scrollTop / 40);
    const clamped = Math.max(0, Math.min(11, idx));
    const newH = clamped + 1;
    if (newH !== hour12) {
      setHour12(newH);
    }
  };

  const handleMobileMinuteScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const idx = Math.round(scrollTop / 40);
    const clamped = Math.max(0, Math.min(59, idx));
    if (clamped !== minute) {
      setMinute(clamped);
    }
  };

  const selectMobileHour = (h: number) => {
    setHour12(h);
    if (mobileHourWheelRef.current) {
      mobileHourWheelRef.current.scrollTo({
        top: (h - 1) * 40,
        behavior: 'smooth'
      });
    }
  };

  const selectMobileMinute = (m: number) => {
    setMinute(m);
    if (mobileMinuteWheelRef.current) {
      mobileMinuteWheelRef.current.scrollTo({
        top: m * 40,
        behavior: 'smooth'
      });
    }
  };

  if (!isOpen || !order) return null;

  // Calendar calculations
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const dayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const daysInViewMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sun
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectToday = () => {
    const today = new Date();
    setSelectedYear(today.getFullYear());
    setSelectedMonth(today.getMonth());
    setSelectedDay(today.getDate());
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  // Clock calculations
  // Angles:
  // Hour hand angle: 30 deg per hour + 0.5 deg per minute
  const hourAngle = ((hour12 % 12) + minute / 60) * 30;
  // Minute hand angle: 6 deg per minute
  const minuteAngle = minute * 6;

  // Calculate angle and value from pointer position on clock dial
  const handleClockInteraction = (clientX: number, clientY: number, isFinal: boolean = false) => {
    if (!clockRef.current) return;
    const rect = clockRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = clientX - centerX;
    const dy = clientY - centerY;

    // Angle in degrees clockwise starting from 12 o'clock
    let angleDeg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (angleDeg < 0) angleDeg += 360;

    if (clockMode === 'hour') {
      let h = Math.round(angleDeg / 30);
      if (h === 0) h = 12;
      setHour12(h);
      if (isFinal) {
        // Auto-switch to minute mode for smooth intuitive UX
        setTimeout(() => setClockMode('minute'), 250);
      }
    } else {
      let m = Math.round(angleDeg / 6) % 60;
      setMinute(m);
    }
  };

  const onMouseDownClock = (e: React.MouseEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    handleClockInteraction(e.clientX, e.clientY, false);

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (isDraggingRef.current) {
        handleClockInteraction(moveEvent.clientX, moveEvent.clientY, false);
      }
    };

    const onMouseUp = (upEvent: MouseEvent) => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        handleClockInteraction(upEvent.clientX, upEvent.clientY, true);
      }
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const onTouchStartClock = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length > 0) {
      isDraggingRef.current = true;
      const t = e.touches[0];
      handleClockInteraction(t.clientX, t.clientY, false);
    }
  };

  const onTouchMoveClock = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isDraggingRef.current && e.touches.length > 0) {
      const t = e.touches[0];
      handleClockInteraction(t.clientX, t.clientY, false);
    }
  };

  const onTouchEndClock = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      if (e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        handleClockInteraction(t.clientX, t.clientY, true);
      }
    }
  };

  // Build the 24-hour hour and final Date object
  const finalHour24 = period === 'PM' ? (hour12 % 12) + 12 : hour12 % 12;
  const previewDate = new Date(selectedYear, selectedMonth, selectedDay, finalHour24, minute, 0);

  const formattedPreview = previewDate.toLocaleString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  // Handle Save
  const handleSave = async () => {
    try {
      setIsSubmitting(true);
      // Format as ISO string without timezone drift: YYYY-MM-DDTHH:mm:ss
      const yyyy = selectedYear;
      const mm = String(selectedMonth + 1).padStart(2, '0');
      const dd = String(selectedDay).padStart(2, '0');
      const hh = String(finalHour24).padStart(2, '0');
      const min = String(minute).padStart(2, '0');
      const sec = '00';
      const isoDateTimeString = `${yyyy}-${mm}-${dd}T${hh}:${min}:${sec}`;

      const updated = await updateOrderDateTime(order.id, isoDateTimeString);
      if (triggerToast) {
        triggerToast('Order date & time updated successfully!');
      }
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      if (triggerToast) {
        triggerToast(err.message || 'Failed to update order date and time');
      } else {
        alert(err.message || 'Failed to update order date and time');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Clock numbers layout (1 to 12)
  const dialRadius = 86; // px from center
  const dialCenter = 110; // 220px dial center

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800/90 rounded-3xl p-5 md:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto overscroll-contain">
        
        {/* Header */}
        <div className="flex justify-between items-start pb-4 border-b border-zinc-900">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                <Clock className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-black text-white tracking-tight">
                Edit Order Date & Time
              </h3>
            </div>
            <p className="text-xs text-zinc-400 pl-10">
              Update order timestamp in database for <span className="text-yellow-400 font-mono font-bold">#{order.orderNumber}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-8 h-8 flex items-center justify-center bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition cursor-pointer border border-zinc-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dual Column: Left Calendar & Right Analog Clock */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          
          {/* ================= COLUMN 1: THEMED CALENDAR ================= */}
          <div className="bg-zinc-900/60 rounded-2xl p-4 border border-zinc-800/80 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
              <div className="flex items-center gap-1.5">
                <CalendarIcon className="w-4 h-4 text-yellow-400" />
                <span className="text-sm font-extrabold text-white">
                  {monthNames[viewMonth]} {viewYear}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleSelectToday}
                  className="px-2.5 py-1 text-[11px] font-bold text-yellow-400 hover:text-black hover:bg-yellow-400 rounded-lg transition border border-yellow-400/30 cursor-pointer"
                  title="Jump to today"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="w-7 h-7 flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg transition cursor-pointer"
                  title="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="w-7 h-7 flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg transition cursor-pointer"
                  title="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekdays Header */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {dayNames.map((d) => (
                <span key={d} className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider py-0.5">
                  {d}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {/* Previous month filler days */}
              {Array.from({ length: firstDayIndex }).map((_, idx) => {
                const dayNum = prevMonthDays - firstDayIndex + idx + 1;
                return (
                  <div
                    key={`prev-${idx}`}
                    className="h-8 flex items-center justify-center text-xs text-zinc-700 select-none font-mono"
                  >
                    {dayNum}
                  </div>
                );
              })}

              {/* Current month days */}
              {Array.from({ length: daysInViewMonth }).map((_, idx) => {
                const day = idx + 1;
                const isSelected =
                  selectedYear === viewYear &&
                  selectedMonth === viewMonth &&
                  selectedDay === day;

                const today = new Date();
                const isToday =
                  today.getFullYear() === viewYear &&
                  today.getMonth() === viewMonth &&
                  today.getDate() === day;

                return (
                  <button
                    key={`day-${day}`}
                    type="button"
                    onClick={() => {
                      setSelectedYear(viewYear);
                      setSelectedMonth(viewMonth);
                      setSelectedDay(day);
                    }}
                    className={`h-8 w-full rounded-xl flex items-center justify-center text-xs font-mono font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/30 scale-105 font-black'
                        : isToday
                        ? 'border border-yellow-400/50 text-yellow-400 hover:bg-zinc-800'
                        : 'text-zinc-200 hover:bg-zinc-800 hover:text-white'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-zinc-400 text-center pt-1 border-t border-zinc-800/60 font-mono">
              Selected: <span className="text-yellow-400 font-bold">{String(selectedDay).padStart(2, '0')} {monthNames[selectedMonth].substring(0, 3)} {selectedYear}</span>
            </div>
          </div>


          {/* ================= COLUMN 2: TIME PICKER (Mobile: Static Clock + Scrollable Timer, Desktop: Interactive Clock) ================= */}
          <div className="space-y-4">
            
            {/* 1. MOBILE VIEW (block md:hidden): Non-draggable Clock + Isolated Scrollable Timer */}
            <div className="block md:hidden bg-zinc-900/60 rounded-2xl p-4 border border-zinc-800/80 space-y-3.5">
              {/* Header badge */}
              <div className="flex items-center justify-between pb-1 border-b border-zinc-800/80">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-300">
                  <Clock className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Time</span>
                </div>
                <div className="font-mono text-xs font-extrabold text-yellow-400 bg-yellow-400/10 px-2.5 py-0.5 rounded-full border border-yellow-400/20">
                  {String(hour12).padStart(2, '0')}:{String(minute).padStart(2, '0')} {period}
                </div>
              </div>

              {/* Static Clock Face (Pointer events none: hands cannot be dragged) */}
              <div className="flex justify-center py-0.5">
                <div
                  className="w-[190px] h-[190px] rounded-full border-2 border-zinc-800 bg-zinc-950/95 relative shadow-inner flex items-center justify-center select-none pointer-events-none"
                  title="Clock shows time set by the scrollable timer below"
                >
                  {/* Subtle inner dial circle */}
                  <div className="absolute inset-2 rounded-full border border-zinc-800/60" />

                  {/* 12 Hour Numbers around the clock face */}
                  {hoursList.map((num) => {
                    const angleRad = ((num * 30 - 90) * Math.PI) / 180;
                    const x = 95 + 70 * Math.cos(angleRad);
                    const y = 95 + 70 * Math.sin(angleRad);
                    const isCurrentHour = hour12 === num;

                    return (
                      <div
                        key={num}
                        style={{
                          position: 'absolute',
                          left: `${x}px`,
                          top: `${y}px`,
                          transform: 'translate(-50%, -50%)'
                        }}
                        className={`w-6 h-6 flex items-center justify-center text-xs font-mono transition-all ${
                          isCurrentHour
                            ? 'text-yellow-400 font-black scale-125 z-10 drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]'
                            : 'text-zinc-500 font-semibold'
                        }`}
                      >
                        {num}
                      </div>
                    );
                  })}

                  {/* HOUR HAND */}
                  <div
                    style={{
                      position: 'absolute',
                      width: '3.5px',
                      height: '46px',
                      left: 'calc(50% - 1.75px)',
                      top: 'calc(50% - 46px)',
                      transformOrigin: '50% 100%',
                      transform: `rotate(${hourAngle}deg)`,
                      zIndex: 20
                    }}
                    className="bg-yellow-400 rounded-full shadow-[0_0_8px_rgba(250,204,21,0.6)] transition-transform duration-100"
                  />

                  {/* MINUTE HAND */}
                  <div
                    style={{
                      position: 'absolute',
                      width: '2px',
                      height: '66px',
                      left: 'calc(50% - 1px)',
                      top: 'calc(50% - 66px)',
                      transformOrigin: '50% 100%',
                      transform: `rotate(${minuteAngle}deg)`,
                      zIndex: 21
                    }}
                    className="bg-white rounded-full shadow-[0_0_4px_rgba(255,255,255,0.7)] transition-transform duration-100"
                  />

                  {/* Center Pivot Hub */}
                  <div className="w-3 h-3 rounded-full bg-yellow-400 border-2 border-zinc-950 z-30 shadow-md flex items-center justify-center">
                    <div className="w-1 h-1 rounded-full bg-black" />
                  </div>
                </div>
              </div>

              {/* Scrollable Timer - Isolated so parent modal dialog cannot scroll when interacting */}
              <div
                className="w-full bg-zinc-950 rounded-2xl p-3 border border-zinc-800/90 space-y-2 select-none overscroll-contain"
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                style={{ overscrollBehavior: 'contain', touchAction: 'pan-y' }}
              >
                <div className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider text-center">
                  Scroll Hour & Minute
                </div>

                {/* Column Labels Header */}
                <div className="flex items-center text-[10px] uppercase font-bold text-zinc-500 tracking-wider px-2">
                  <div className="flex-1 text-center">Hour</div>
                  <div className="w-5 text-center"></div>
                  <div className="flex-1 text-center">Minute</div>
                  <div className="w-14 text-center">Period</div>
                </div>

                {/* Wheels Container */}
                <div className="relative flex items-center justify-center gap-2 h-[120px]">
                  {/* Center Highlight Bar across both wheels */}
                  <div className="absolute inset-x-2 top-[40px] h-[40px] bg-yellow-400/10 border-y border-yellow-400/30 rounded-xl pointer-events-none" />

                  {/* Top & Bottom Gradient Fades */}
                  <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-zinc-950 via-zinc-950/80 to-transparent pointer-events-none z-10" />
                  <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-zinc-950 via-zinc-950/80 to-transparent pointer-events-none z-10" />

                  {/* Hour Wheel (1 to 12) */}
                  <div
                    ref={mobileHourWheelRef}
                    onScroll={handleMobileHourScroll}
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onTouchEnd={(e) => e.stopPropagation()}
                    onWheel={(e) => e.stopPropagation()}
                    style={{ overscrollBehavior: 'contain', touchAction: 'pan-y' }}
                    className="flex-1 h-[120px] overflow-y-auto no-scrollbar snap-y snap-mandatory py-[40px] overscroll-contain"
                  >
                    {hoursList.map((h) => {
                      const isSelected = hour12 === h;
                      return (
                        <div
                          key={h}
                          onClick={() => selectMobileHour(h)}
                          className={`h-[40px] snap-center flex items-center justify-center font-mono cursor-pointer transition-all text-center select-none ${
                            isSelected
                              ? 'text-yellow-400 font-black text-xl scale-110'
                              : 'text-zinc-500 text-sm font-semibold hover:text-zinc-300'
                          }`}
                        >
                          {String(h).padStart(2, '0')}
                        </div>
                      );
                    })}
                  </div>

                  {/* Colon separator */}
                  <div className="w-5 flex items-center justify-center h-[120px] text-zinc-500 font-black font-mono text-xl select-none">
                    :
                  </div>

                  {/* Minute Wheel (0 to 59) */}
                  <div
                    ref={mobileMinuteWheelRef}
                    onScroll={handleMobileMinuteScroll}
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onTouchEnd={(e) => e.stopPropagation()}
                    onWheel={(e) => e.stopPropagation()}
                    style={{ overscrollBehavior: 'contain', touchAction: 'pan-y' }}
                    className="flex-1 h-[120px] overflow-y-auto no-scrollbar snap-y snap-mandatory py-[40px] overscroll-contain"
                  >
                    {minutesList.map((m) => {
                      const isSelected = minute === m;
                      return (
                        <div
                          key={m}
                          onClick={() => selectMobileMinute(m)}
                          className={`h-[40px] snap-center flex items-center justify-center font-mono cursor-pointer transition-all text-center select-none ${
                            isSelected
                              ? 'text-yellow-400 font-black text-xl scale-110'
                              : 'text-zinc-500 text-sm font-semibold hover:text-zinc-300'
                          }`}
                        >
                          {String(m).padStart(2, '0')}
                        </div>
                      );
                    })}
                  </div>

                  {/* AM / PM Column */}
                  <div className="w-14 flex flex-col gap-1.5 justify-center h-[120px] z-20">
                    <button
                      type="button"
                      onClick={() => setPeriod('AM')}
                      className={`w-full py-2 rounded-xl font-mono text-xs font-black transition cursor-pointer text-center ${
                        period === 'AM'
                          ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/25'
                          : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                      }`}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      onClick={() => setPeriod('PM')}
                      className={`w-full py-2 rounded-xl font-mono text-xs font-black transition cursor-pointer text-center ${
                        period === 'PM'
                          ? 'bg-yellow-400 text-black shadow-md shadow-yellow-400/25'
                          : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>

                {/* Quick Minute Shortcuts */}
                <div className="flex items-center justify-center gap-1.5 pt-2 border-t border-zinc-900">
                  {[0, 15, 30, 45].map((mVal) => (
                    <button
                      key={mVal}
                      type="button"
                      onClick={() => selectMobileMinute(mVal)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                        minute === mVal
                          ? 'bg-yellow-400/20 text-yellow-400 border border-yellow-400/40'
                          : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800'
                      }`}
                    >
                      :{String(mVal).padStart(2, '0')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. DESKTOP VIEW (hidden md:flex): Interactive Clock Dial */}
            <div className="hidden md:flex bg-zinc-900/60 rounded-2xl p-4 border border-zinc-800/80 flex-col items-center space-y-3.5">
              
              {/* Hour / Minute Mode Switcher Pill */}
              <div className="flex items-center gap-1.5 bg-zinc-950 p-1 rounded-xl border border-zinc-800 w-full justify-center">
                <button
                  type="button"
                  onClick={() => setClockMode('hour')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-mono font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    clockMode === 'hour'
                      ? 'bg-yellow-400 text-black shadow-sm'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <span>Hour</span>
                  <span className="text-sm font-black">{String(hour12).padStart(2, '0')}</span>
                </button>

                <span className="text-zinc-600 font-black font-mono text-sm">:</span>

                <button
                  type="button"
                  onClick={() => setClockMode('minute')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-mono font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    clockMode === 'minute'
                      ? 'bg-yellow-400 text-black shadow-sm'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <span>Min</span>
                  <span className="text-sm font-black">{String(minute).padStart(2, '0')}</span>
                </button>
              </div>

              {/* Analog Round Clock Face */}
              <div
                ref={clockRef}
                onMouseDown={onMouseDownClock}
                onTouchStart={onTouchStartClock}
                onTouchMove={onTouchMoveClock}
                onTouchEnd={onTouchEndClock}
                className="w-[220px] h-[220px] rounded-full border-2 border-zinc-800 bg-zinc-950/95 relative shadow-inner flex items-center justify-center select-none cursor-pointer group hover:border-yellow-400/40 transition-colors"
                title={`Drag or click clock dial to adjust ${clockMode}`}
              >
                {/* Subtle inner dial circle */}
                <div className="absolute inset-2.5 rounded-full border border-zinc-800/60 pointer-events-none" />

                {/* 12 Hour Numbers around the clock face */}
                {Array.from({ length: 12 }).map((_, i) => {
                  const num = i + 1;
                  // Position calculations on circle
                  const angleRad = ((num * 30 - 90) * Math.PI) / 180;
                  const x = dialCenter + dialRadius * Math.cos(angleRad);
                  const y = dialCenter + dialRadius * Math.sin(angleRad);

                  const isCurrentHour = hour12 === num;
                  const isCurrentMinute = minute === (num * 5) % 60;
                  const isTargetSelected = clockMode === 'hour' ? isCurrentHour : isCurrentMinute;

                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (clockMode === 'hour') {
                          setHour12(num);
                          setTimeout(() => setClockMode('minute'), 250);
                        } else {
                          setMinute((num * 5) % 60);
                        }
                      }}
                      style={{
                        position: 'absolute',
                        left: `${x}px`,
                        top: `${y}px`,
                        transform: 'translate(-50%, -50%)'
                      }}
                      className={`w-6 h-6 flex items-center justify-center text-[11px] font-mono font-bold transition-all cursor-pointer ${
                        isTargetSelected
                          ? 'text-yellow-400 font-black scale-125 z-10 drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {clockMode === 'hour' ? num : String((num * 5) % 60).padStart(2, '0')}
                    </button>
                  );
                })}

                {/* ============ HAND 1: HOUR HAND (Thicker, Shorter, Yellow) ============ */}
                <div
                  style={{
                    position: 'absolute',
                    width: '4px',
                    height: '52px',
                    left: 'calc(50% - 2px)',
                    top: 'calc(50% - 52px)',
                    transformOrigin: '50% 100%',
                    transform: `rotate(${hourAngle}deg)`,
                    zIndex: 20
                  }}
                  className="bg-yellow-400 rounded-full shadow-[0_0_8px_rgba(250,204,21,0.6)] pointer-events-none transition-transform duration-75"
                />

                {/* ============ HAND 2: MINUTE HAND (Slimmer, Longer, White) ============ */}
                <div
                  style={{
                    position: 'absolute',
                    width: '2.5px',
                    height: '76px',
                    left: 'calc(50% - 1.25px)',
                    top: 'calc(50% - 76px)',
                    transformOrigin: '50% 100%',
                    transform: `rotate(${minuteAngle}deg)`,
                    zIndex: 21
                  }}
                  className="bg-white rounded-full shadow-[0_0_4px_rgba(255,255,255,0.7)] pointer-events-none transition-transform duration-75"
                />

                {/* Center Pivot Hub */}
                <div className="w-3.5 h-3.5 rounded-full bg-yellow-400 border-2 border-zinc-950 z-30 shadow-md flex items-center justify-center pointer-events-none">
                  <div className="w-1 h-1 rounded-full bg-black" />
                </div>
              </div>

              {/* AM / PM Segmented Selector */}
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-zinc-400 font-semibold mr-1">Period:</span>
                <button
                  type="button"
                  onClick={() => setPeriod('AM')}
                  className={`px-4 py-1.5 rounded-xl font-mono text-xs font-bold transition cursor-pointer ${
                    period === 'AM'
                      ? 'bg-yellow-400 text-black font-extrabold shadow-md shadow-yellow-400/25'
                      : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => setPeriod('PM')}
                  className={`px-4 py-1.5 rounded-xl font-mono text-xs font-bold transition cursor-pointer ${
                    period === 'PM'
                      ? 'bg-yellow-400 text-black font-extrabold shadow-md shadow-yellow-400/25'
                      : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  PM
                </button>
              </div>

              {/* Quick Minute Fine-Tuning */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setMinute((m) => (m <= 0 ? 59 : m - 1))}
                  className="px-2 py-1 bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg text-[11px] font-mono border border-zinc-800 transition cursor-pointer"
                  title="Subtract 1 minute"
                >
                  -1m
                </button>
                {[0, 15, 30, 45].map((mVal) => (
                  <button
                    key={mVal}
                    type="button"
                    onClick={() => {
                      setMinute(mVal);
                      setClockMode('minute');
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer ${
                      minute === mVal
                        ? 'bg-yellow-400/20 text-yellow-400 border border-yellow-400/40'
                        : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800'
                    }`}
                  >
                    :{String(mVal).padStart(2, '0')}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setMinute((m) => (m >= 59 ? 0 : m + 1))}
                  className="px-2 py-1 bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg text-[11px] font-mono border border-zinc-800 transition cursor-pointer"
                  title="Add 1 minute"
                >
                  +1m
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Selected Full Date & Time Preview Banner */}
        <div className="p-3.5 bg-zinc-900/80 rounded-2xl border border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shrink-0">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[11px] text-zinc-400 block font-semibold uppercase tracking-wider">
                New Order Date & Time Preview
              </span>
              <span className="text-sm font-black text-yellow-400 font-mono block">
                {formattedPreview}
              </span>
            </div>
          </div>

          <div className="hidden sm:block text-right text-xs text-zinc-400 font-mono">
            Mode: <span className="text-zinc-200 font-bold">{order.orderMode}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white font-bold rounded-xl text-xs transition cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSave}
            className="flex-1 py-3 bg-yellow-400 hover:bg-yellow-300 text-black font-black rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-yellow-400/20 disabled:opacity-50 active:scale-95"
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 animate-spin text-black" />
            ) : (
              <>
                <Clock className="w-4 h-4" />
                <span>Update Date & Time</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};