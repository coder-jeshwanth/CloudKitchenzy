import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Package,
  UtensilsCrossed,
  History,
  CreditCard,
  Flame,
  Settings,
  LogOut,
  User,
  ChevronDown,
  Mail,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Building2,
  Shield,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Boxes,
  ShoppingBag,
  BarChart3,
  Receipt,
  Sparkles,
  Calendar,
  Store,
  ChefHat,
  Briefcase,
  Users,
  Sun,
  Moon
} from 'lucide-react';
import Inventory from './component/Inventory';
import MenuComponent from './component/Menu';
import PackagingComponent from './component/Packaging';
import RecipeEngineComponent from './component/RecipeEngine';
import SettingsComponent from './component/Settings';
import OrdersComponent from './component/Orders';
import PayoutsComponent from './component/Payouts';
import ReportingComponent from './component/Reporting';
import InvestMoreComponent from './component/InvestMore';
import FoodPayStreakComponent from './component/FoodPayStreak';
import DailyExpensesComponent from './component/DailyExpenses';
import StaffComponent from './component/Staff';
import OrderHistoryComponent from './component/OrderHistory';
import PackagingAlarmNotificationModal from './component/PackagingAlarmNotificationModal';
import { sendOtp, verifyOtp, completeOnboarding, fetchCurrentKitchen } from './apiConfig';

// Type definitions
type PageName = 'Dashboard' | 'Orders' | 'Inventory' | 'Packaging' | 'Recipe Engine' | 'Menu' | 'Staff' | 'Reporting' | 'Invest More' | 'Order history' | 'Payouts' | 'Food Pay Streak' | 'Daily Expenses' | 'Settings';

interface MenuItem {
  name: PageName;
  icon: React.ComponentType<{ className?: string }>;
}



function App() {
  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [loginStep, setLoginStep] = useState<'email' | 'otp' | 'onboarding'>('email');
  const [email, setEmail] = useState<string>('');
  const [emailError, setEmailError] = useState<string>('');
  const [otp, setOtp] = useState<string[]>(new Array(6).fill(''));
  const [otpError, setOtpError] = useState<string>('');
  
  // Onboarding State
  const [onboardingName, setOnboardingName] = useState<string>('');
  const [onboardingGender, setOnboardingGender] = useState<string>('Female');
  const [onboardingDob, setOnboardingDob] = useState<string>('');
  const [onboardingKitchenName, setOnboardingKitchenName] = useState<string>('');
  const [onboardingError, setOnboardingError] = useState<string>('');
  const [isOnboardingLoading, setIsOnboardingLoading] = useState<boolean>(false);

  // Loading & Timer States
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [resendTimer, setResendTimer] = useState<number>(30);
  const [showToast, setShowToast] = useState<string | null>(null);

  // Layout State - Persist on reload (desktop & mobile)
  const [activePage, setActivePage] = useState<PageName>(() => {
    const saved = localStorage.getItem('activePage') as PageName | null;
    const validPages: PageName[] = [
      'Dashboard', 'Orders', 'Inventory', 'Packaging', 'Recipe Engine',
      'Menu', 'Staff', 'Reporting', 'Invest More', 'Order history', 'Payouts',
      'Food Pay Streak', 'Daily Expenses', 'Settings'
    ];
    if (saved && validPages.includes(saved)) {
      return saved;
    }
    return 'Orders';
  });

  // Ref for the main scrollable container
  const mainScrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    localStorage.setItem('activePage', activePage);
    // Reset scroll position to top whenever switching modules
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activePage]);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Theme State (sidebar light / dark mode)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('hungryyard_theme');
    return (saved === 'light' || saved === 'dark') ? saved : 'dark';
  });

  useEffect(() => {
    localStorage.setItem('hungryyard_theme', theme);
  }, [theme]);

  // Refs for OTP inputs, Dropdowns
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Timer countdown for OTP resend
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (loginStep === 'otp' && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [loginStep, resendTimer]);

  // Click outside listener for profile dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Kitchen Context
  const [_kitchenName, setKitchenName] = useState<string>('');

  // Check if already logged in on mount
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const savedEmail = localStorage.getItem('adminEmail');
    const needsOnboarding = localStorage.getItem('needsOnboarding');
    if (token && savedEmail) {
      if (needsOnboarding === 'true') {
        setEmail(savedEmail);
        setLoginStep('onboarding');
        setIsLoggedIn(false);
      } else {
        setIsLoggedIn(true);
        setEmail(savedEmail);
      }
    }
  }, []);

  // Fetch kitchen name when logged in
  useEffect(() => {
    if (isLoggedIn) {
      fetchCurrentKitchen()
        .then((k) => {
          if (k && k.name) {
            setKitchenName(k.name);
          }
        })
        .catch((e) => console.warn('Navbar kitchen load:', e));
    }
  }, [isLoggedIn]);

  // Email Validation & OTP Request
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) {
      setEmailError('Email address is required');
      return;
    }
    if (!emailRegex.test(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    try {
      const data = await sendOtp(email.trim());
      setLoginStep('otp');
      setResendTimer(30);
      triggerToast(data.message || 'OTP code sent successfully!');
      setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 50);
    } catch (error: any) {
      setEmailError(error.message || 'Something went wrong while sending OTP');
    } finally {
      setIsLoading(false);
    }
  };

  // OTP Box Change Handler
  const handleOtpChange = (element: HTMLInputElement, index: number) => {
    const value = element.value.replace(/[^0-9]/g, '');
    
    const newOtp = [...otp];
    if (value.length > 1) {
      const pastedData = value.slice(0, 6 - index).split('');
      pastedData.forEach((char, idx) => {
        if (index + idx < 6) {
          newOtp[index + idx] = char;
        }
      });
      setOtp(newOtp);
      const nextFocus = Math.min(index + pastedData.length, 5);
      otpRefs.current[nextFocus]?.focus();
      return;
    }

    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  // OTP Box Keydown Handler
  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
        otpRefs.current[index - 1]?.focus();
      }
      return;
    }

    // Allow control/navigation keys & clipboard shortcuts
    if (
      e.key === 'Tab' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'Delete' ||
      e.key === 'Enter' ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }

    // Strictly disallow alphabets and non-digits (including 'e', '+', '-', '.')
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setIsLoading(true);
    try {
      const data = await sendOtp(email.trim());
      setResendTimer(30);
      setOtp(new Array(6).fill(''));
      triggerToast(data.message || 'A new 6-digit OTP code has been sent!');
      otpRefs.current[0]?.focus();
    } catch (error: any) {
      triggerToast(error.message || 'Failed to resend OTP');
    } finally {
      setIsLoading(false);
    }
  };

  // Verify OTP & Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');

    const code = otp.join('');
    if (code.length < 6) {
      setOtpError('Please enter all 6 digits');
      return;
    }

    setIsLoading(true);
    try {
      const data = await verifyOtp(email.trim(), code);

      // Save token, name and email in localStorage
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('adminEmail', email.trim());
      if (data.name) localStorage.setItem('adminName', data.name);
      if (data.kitchenName) {
        localStorage.setItem('kitchenName', data.kitchenName);
        setKitchenName(data.kitchenName);
      }

      if (data.needsOnboarding) {
        localStorage.setItem('needsOnboarding', 'true');
        if (data.name) setOnboardingName(data.name);
        setLoginStep('onboarding');
        triggerToast('Account verified! Please set up your kitchen profile.');
      } else {
        localStorage.removeItem('needsOnboarding');
        setIsLoggedIn(true);
        triggerToast(data.message || 'Logged in successfully!');
      }
    } catch (error: any) {
      setOtpError(error.message || 'Failed to verify OTP');
    } finally {
      setIsLoading(false);
    }
  };

  // Complete Onboarding & Enter Dashboard
  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardingError('');

    if (!onboardingName.trim()) {
      setOnboardingError('Please enter your full name');
      return;
    }
    if (!onboardingGender) {
      setOnboardingError('Please select your gender');
      return;
    }
    if (!onboardingDob) {
      setOnboardingError('Please select your date of birth');
      return;
    }
    if (!onboardingKitchenName.trim()) {
      setOnboardingError('Please enter your kitchen name');
      return;
    }

    setIsOnboardingLoading(true);
    try {
      const res = await completeOnboarding({
        name: onboardingName.trim(),
        gender: onboardingGender,
        dob: onboardingDob,
        kitchenName: onboardingKitchenName.trim()
      });

      localStorage.removeItem('needsOnboarding');
      localStorage.setItem('adminName', onboardingName.trim());
      localStorage.setItem('kitchenName', onboardingKitchenName.trim());
      setKitchenName(onboardingKitchenName.trim());
      setIsLoggedIn(true);
      triggerToast(res.message || 'Welcome to Hungry Yard! Your kitchen is ready.');
    } catch (err: any) {
      setOnboardingError(err.message || 'Failed to complete onboarding. Please try again.');
    } finally {
      setIsOnboardingLoading(false);
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('adminName');
    localStorage.removeItem('adminEmail');
    localStorage.removeItem('needsOnboarding');
    localStorage.removeItem('kitchenName');
    localStorage.removeItem('activePage');
    setIsLoggedIn(false);
    setLoginStep('email');
    setEmail('');
    setOtp(new Array(6).fill(''));
    setOnboardingName('');
    setOnboardingGender('Female');
    setOnboardingDob('');
    setOnboardingKitchenName('');
    setOnboardingError('');
    setIsProfileOpen(false);
    setIsProfileModalOpen(false);
    triggerToast('Logged out successfully.');
  };

  // Toast Helper
  const triggerToast = (message: string) => {
    setShowToast(message);
    setTimeout(() => {
      setShowToast(null);
    }, 3000);
  };



  // Sidebar Menu Configuration
  const menuItems: MenuItem[] = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Orders', icon: ShoppingBag },
    { name: 'Inventory', icon: Package },
    { name: 'Packaging', icon: Boxes },
    { name: 'Recipe Engine', icon: ChefHat },
    { name: 'Menu', icon: UtensilsCrossed },
    { name: 'Staff', icon: Users },
    { name: 'Reporting', icon: BarChart3 },
    { name: 'Invest More', icon: Briefcase },
    { name: 'Order history', icon: History },
    { name: 'Payouts', icon: CreditCard },
    { name: 'Food Pay Streak', icon: Flame },
    { name: 'Daily Expenses', icon: Receipt },
    { name: 'Settings', icon: Settings },
  ];

  // Helper to extract username from email
  const getUsername = () => {
    const savedName = localStorage.getItem('adminName');
    if (savedName) return savedName;
    if (!email) return 'Admin User';
    const part = email.split('@')[0];
    return part.charAt(0).toUpperCase() + part.slice(1);
  };



  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-yellow-400 selection:text-black">
      
      {/* Toast Notification */}
      {showToast && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-zinc-900 border border-yellow-500/30 text-white px-4 py-3 rounded-lg shadow-xl animate-fade-in-down">
          <CheckCircle2 className="w-5 h-5 text-yellow-400" />
          <span className="text-sm font-medium">{showToast}</span>
        </div>
      )}

      {!isLoggedIn ? (
        /* ================= LOGIN INTERFACE ================= */
        <div className="flex flex-col min-h-screen justify-center items-center px-4 py-12 relative overflow-hidden bg-black">
          
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-yellow-500/10 rounded-full blur-[120px] pointer-events-none" />

          {/* Logo */}
          <div className="flex flex-col items-center mb-8 text-center z-10">
            <img 
              src="/login page logo.png" 
              alt="Hungry Yard Logo" 
              className="h-28 w-auto object-contain" 
            />
          </div>

          {/* Card Container */}
          <div className={`w-full ${loginStep === 'onboarding' ? 'max-w-lg' : 'max-w-md'} bg-zinc-950/70 backdrop-blur-md rounded-2xl border border-zinc-800/80 p-8 shadow-2xl z-10 transition-all duration-300`}>
            
            {/* Step 1: Email Form */}
            {loginStep === 'email' && (
              <form onSubmit={handleSendOtp} className="space-y-6">
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Enter Registered Email ID
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-zinc-500" />
                    </div>
                    <input
                      type="text"
                      id="email"
                      className={`block w-full pl-10 pr-3 py-3 bg-zinc-900 border ${
                        emailError ? 'border-red-500/60 focus:border-red-500' : 'border-zinc-800 focus:border-yellow-400/70'
                      } text-white rounded-xl placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition-all text-sm`}
                      placeholder="partner@hungryyard.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError('');
                      }}
                      disabled={isLoading}
                    />
                  </div>
                  {emailError && (
                    <p className="mt-2 text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {emailError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center py-3.5 px-4 bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 text-black font-semibold rounded-xl text-sm transition-all focus:outline-none focus:ring-2 focus:ring-yellow-400/50 disabled:text-zinc-500 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    'Send OTP Code'
                  )}
                </button>
              </form>
            )}

            {/* Step 2: OTP Verification Form */}
            {loginStep === 'otp' && (
              <form onSubmit={handleLogin} className="space-y-6">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginStep('email');
                      setOtp(new Array(6).fill(''));
                      setOtpError('');
                    }}
                    className="inline-flex items-center text-xs font-semibold text-zinc-400 hover:text-yellow-400 transition-colors gap-1 mb-4 focus:outline-none cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to email
                  </button>

                  <h2 className="text-sm text-zinc-300">
                    Verification code sent to:
                  </h2>
                  <p className="text-sm font-semibold text-white mt-0.5 break-all">
                    {email}
                  </p>

                  <div className="mt-6">
                    <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
                      Enter 6-Digit OTP Code
                    </label>
                    <div className="flex gap-2 justify-between">
                      {otp.map((digit, idx) => (
                        <input
                          key={idx}
                          type="number"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          min={0}
                          max={9}
                          value={digit}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          onChange={(e) => handleOtpChange(e.target, idx)}
                          onKeyDown={(e) => handleOtpKeyDown(e, idx)}
                          disabled={isLoading}
                          className="w-12 h-14 bg-zinc-900 border border-zinc-800 focus:border-yellow-400 rounded-xl text-center text-xl font-bold text-white focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      ))}
                    </div>
                    {otpError && (
                      <p className="mt-2 text-xs text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {otpError}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center py-3.5 px-4 bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 text-black font-semibold rounded-xl text-sm transition-all focus:outline-none focus:ring-2 focus:ring-yellow-400/50 disabled:text-zinc-500 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    'Verify & Login'
                  )}
                </button>

                <div className="text-center pt-2">
                  {resendTimer > 0 ? (
                    <p className="text-xs text-zinc-500">
                      Resend code in <span className="text-zinc-400 font-semibold">{resendTimer}s</span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={isLoading}
                      className="text-xs font-semibold text-yellow-400 hover:text-yellow-300 transition-colors focus:outline-none cursor-pointer"
                    >
                      Resend OTP Code
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Step 3: Onboarding Form */}
            {loginStep === 'onboarding' && (
              <form onSubmit={handleCompleteOnboarding} className="space-y-5">
                <div className="text-center pb-2 border-b border-zinc-900">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 mb-3 shadow-lg shadow-yellow-500/10">
                    <Store className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-bold text-white tracking-tight">
                    Welcome to Hungry Yard!
                  </h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Set up your partner profile and kitchen details to get started.
                  </p>
                </div>

                {onboardingError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{onboardingError}</span>
                  </div>
                )}

                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Full Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <User className="h-4 w-4 text-zinc-500" />
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Jeshwanth Annamalai"
                      value={onboardingName}
                      onChange={(e) => {
                        setOnboardingName(e.target.value);
                        if (onboardingError) setOnboardingError('');
                      }}
                      disabled={isOnboardingLoading}
                      className="block w-full pl-10 pr-3 py-2.5 bg-zinc-900 border border-zinc-800 focus:border-yellow-400/70 text-white rounded-xl placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition-all text-sm"
                    />
                  </div>
                </div>

                {/* Gender Selection */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Gender *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {['Female', 'Male', 'Other'].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setOnboardingGender(g)}
                        disabled={isOnboardingLoading}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-center focus:outline-none cursor-pointer ${
                          onboardingGender === g
                            ? 'bg-yellow-400/15 border-yellow-400 text-yellow-400 ring-1 ring-yellow-400/40 shadow-sm'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date of Birth */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Date of Birth *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Calendar className="h-4 w-4 text-zinc-500" />
                    </div>
                    <input
                      type="date"
                      required
                      max={new Date().toISOString().split('T')[0]}
                      value={onboardingDob}
                      onChange={(e) => {
                        setOnboardingDob(e.target.value);
                        if (onboardingError) setOnboardingError('');
                      }}
                      disabled={isOnboardingLoading}
                      className="block w-full pl-10 pr-3 py-2.5 bg-zinc-900 border border-zinc-800 focus:border-yellow-400/70 text-white rounded-xl placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition-all text-sm [color-scheme:dark]"
                    />
                  </div>
                </div>

                {/* Kitchen Name */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Kitchen Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Store className="h-4 w-4 text-zinc-500" />
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Thrupthi Home Foods"
                      value={onboardingKitchenName}
                      onChange={(e) => {
                        setOnboardingKitchenName(e.target.value);
                        if (onboardingError) setOnboardingError('');
                      }}
                      disabled={isOnboardingLoading}
                      className="block w-full pl-10 pr-3 py-2.5 bg-zinc-900 border border-zinc-800 focus:border-yellow-400/70 text-white rounded-xl placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition-all text-sm"
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    This will be your primary cloud kitchen brand name.
                  </p>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isOnboardingLoading}
                  className="w-full flex items-center justify-center py-3.5 px-4 bg-yellow-400 hover:bg-yellow-500 disabled:bg-zinc-800 text-black font-bold rounded-xl text-sm transition-all focus:outline-none focus:ring-2 focus:ring-yellow-400/50 disabled:text-zinc-500 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-lg shadow-yellow-500/20 mt-2"
                >
                  {isOnboardingLoading ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating Your Kitchen...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      Complete Setup & Launch Kitchen
                    </span>
                  )}
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isOnboardingLoading}
                    className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors focus:outline-none cursor-pointer"
                  >
                    Switch Account / Logout
                  </button>
                </div>
              </form>
            )}

          </div>

          <p className="text-zinc-600 text-xs mt-12 z-10">
            &copy; {new Date().getFullYear()} Hungry Yard. All rights reserved.
          </p>
        </div>
      ) : (
        /* ================= AUTHENTICATED PANEL LAYOUT ================= */
        <div className="flex h-screen bg-black overflow-hidden">
          
          {/* Mobile Sidebar Overlay */}
          {isMobileSidebarOpen && (
            <div 
              className="fixed inset-0 bg-black/60 z-40 md:hidden animate-fade-in"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
          )}

          {/* Mobile Sidebar Drawer */}
          <aside className={`fixed inset-y-0 left-0 w-64 flex flex-col z-50 transform transition-transform duration-300 md:hidden ${
            isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } ${
            theme === 'light'
              ? 'bg-white border-r border-zinc-200 text-zinc-800 shadow-2xl sidebar-light'
              : 'bg-zinc-950 border-r border-zinc-900 text-white'
          }`}>
            {/* Sidebar Top: Logo centered and big */}
            <div className={`py-6 px-4 flex flex-col items-center justify-center relative ${
              theme === 'light' ? 'border-b border-zinc-200' : 'border-b border-zinc-900'
            }`}>
              <button
                onClick={() => setIsMobileSidebarOpen(false)}
                className={`absolute top-3.5 right-3.5 p-1.5 rounded-lg transition focus:outline-none cursor-pointer ${
                  theme === 'light'
                    ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
              <img 
                src="/logo.png" 
                alt="Logo" 
                className="h-24 max-w-[85%] w-auto object-contain"
              />
            </div>

            {/* Sidebar Middle: Menu Items */}
            <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
              {menuItems.map((item) => {
                const IconComponent = item.icon;
                const isActive = activePage === item.name;
                return (
                  <button
                    key={item.name}
                    onClick={() => {
                      setActivePage(item.name);
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-150 focus:outline-none cursor-pointer ${
                      isActive
                        ? theme === 'light'
                          ? 'bg-yellow-400/20 text-zinc-900 border-l-4 border-yellow-500 font-bold shadow-xs'
                          : 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                        : theme === 'light'
                          ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-900/40'
                    }`}
                  >
                    <IconComponent className={`w-5 h-5 flex-shrink-0 ${
                      isActive
                        ? theme === 'light'
                          ? 'text-yellow-600'
                          : 'text-yellow-400'
                        : theme === 'light'
                          ? 'text-zinc-500'
                          : 'text-zinc-400'
                    }`} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Bottom: Logout */}
            <div className={`p-4 ${
              theme === 'light' ? 'border-t border-zinc-200' : 'border-t border-zinc-900'
            }`}>
              <button
                onClick={() => {
                  setIsMobileSidebarOpen(false);
                  handleLogout();
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all focus:outline-none cursor-pointer ${
                  theme === 'light'
                    ? 'text-red-600 hover:bg-red-50 hover:text-red-700'
                    : 'text-red-400 hover:bg-red-500/10 hover:text-red-300'
                }`}
              >
                <LogOut className="w-5 h-5 flex-shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>

          {/* Desktop Sidebar Panel */}
          <aside className={`hidden md:flex flex-col flex-shrink-0 z-20 transition-all duration-300 relative ${
            isSidebarCollapsed ? 'w-20' : 'w-64'
          } ${
            theme === 'light'
              ? 'bg-white border-r border-zinc-200 text-zinc-800 shadow-sm sidebar-light'
              : 'bg-zinc-950 border-r border-zinc-900 text-white'
          }`}>
            
            {/* Collapse Toggle Button */}
            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className={`absolute top-5 right-[-14px] bg-yellow-400 hover:bg-yellow-500 text-black rounded-full p-1 shadow-md hover:scale-110 transition z-30 cursor-pointer focus:outline-none ${
                theme === 'light' ? 'border border-zinc-300 shadow-sm' : 'border border-zinc-800'
              }`}
              title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              {isSidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            {/* Sidebar Top: Logo centered and big */}
            <div className={`py-6 px-4 flex flex-col items-center justify-center transition-all duration-300 ${
              theme === 'light' ? 'border-b border-zinc-200' : 'border-b border-zinc-900'
            }`}>
              <img 
                src="/logo.png" 
                alt="Logo" 
                className={`object-contain transition-all duration-300 ${
                  isSidebarCollapsed ? 'h-12 w-12' : 'h-28 max-w-[85%] w-auto'
                }`}
              />
            </div>

            {/* Sidebar Middle: Menu Items */}
            <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
              {menuItems.map((item) => {
                const IconComponent = item.icon;
                const isActive = activePage === item.name;
                return (
                  <button
                    key={item.name}
                    onClick={() => setActivePage(item.name)}
                    title={isSidebarCollapsed ? item.name : undefined}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-150 focus:outline-none cursor-pointer ${
                      isSidebarCollapsed ? 'justify-center px-0' : ''
                    } ${
                      isActive
                        ? theme === 'light'
                          ? 'bg-yellow-400/20 text-zinc-900 border-l-4 border-yellow-500 font-bold shadow-xs'
                          : 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                        : theme === 'light'
                          ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-900/40'
                    }`}
                  >
                    <IconComponent className={`w-5 h-5 flex-shrink-0 ${
                      isActive
                        ? theme === 'light'
                          ? 'text-yellow-600'
                          : 'text-yellow-400'
                        : theme === 'light'
                          ? 'text-zinc-500'
                          : 'text-zinc-400'
                    }`} />
                    {!isSidebarCollapsed && <span>{item.name}</span>}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Bottom: Logout */}
            <div className={`p-4 ${
              theme === 'light' ? 'border-t border-zinc-200' : 'border-t border-zinc-900'
            }`}>
              <button
                onClick={handleLogout}
                title={isSidebarCollapsed ? "Logout" : undefined}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all focus:outline-none cursor-pointer ${
                  isSidebarCollapsed ? 'justify-center px-0' : ''
                } ${
                  theme === 'light'
                    ? 'text-red-600 hover:bg-red-50 hover:text-red-700'
                    : 'text-red-400 hover:bg-red-500/10 hover:text-red-300'
                }`}
              >
                <LogOut className="w-5 h-5 flex-shrink-0" />
                {!isSidebarCollapsed && <span>Logout</span>}
              </button>
            </div>
          </aside>

          {/* 2. MAIN CONTAINER PANEL */}
          <div className={`flex-1 flex flex-col min-w-0 transition-colors duration-200 ${theme === 'light' ? 'bg-zinc-50' : 'bg-black'}`}>
            
            {/* Top Navbar */}
            <header className={`h-16 flex items-center justify-between px-4 md:px-6 z-10 transition-colors duration-200 ${
              theme === 'light' ? 'bg-white border-b border-zinc-200 shadow-xs' : 'bg-zinc-950 border-b border-zinc-900'
            }`}>
              
              {/* Left Side: Hamburger button (mobile) + Page Title */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className={`md:hidden p-1 rounded-lg transition focus:outline-none cursor-pointer ${
                    theme === 'light'
                      ? 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <Menu className="w-6 h-6" />
                </button>
                <div className="flex items-center gap-3">
                  <h1 className={`text-xl font-bold tracking-tight transition-colors ${
                    theme === 'light' ? 'text-zinc-900' : 'text-white'
                  }`}>
                    {activePage}
                  </h1>
                </div>
              </div>

              {/* Right Side: Theme Toggle + Profile Dropdown */}
              <div className="flex items-center gap-3">
                {/* Theme Toggle Button (Moon & Sun) */}
                <button
                  type="button"
                  onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                  title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  className={`relative flex items-center p-1 rounded-full transition-all cursor-pointer shadow-inner focus:outline-none ${
                    theme === 'light'
                      ? 'bg-zinc-100 border border-zinc-300 hover:border-zinc-400'
                      : 'bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  {/* Sliding pill indicator */}
                  <div
                    className={`absolute top-1 bottom-1 w-7 rounded-full bg-yellow-400 transition-transform duration-200 ease-in-out shadow-sm ${
                      theme === 'light' ? 'translate-x-0' : 'translate-x-7'
                    }`}
                  />
                  {/* Sun Icon */}
                  <div
                    className={`relative z-10 flex items-center justify-center w-7 h-7 rounded-full transition-colors duration-200 ${
                      theme === 'light' ? 'text-black font-bold' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                  </div>
                  {/* Moon Icon */}
                  <div
                    className={`relative z-10 flex items-center justify-center w-7 h-7 rounded-full transition-colors duration-200 ${
                      theme === 'dark' ? 'text-black font-bold' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                  </div>
                </button>

                {/* Profile Dropdown */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                    className={`flex items-center gap-3 rounded-full pl-2 pr-4 py-1.5 transition-all text-left focus:outline-none cursor-pointer ${
                      theme === 'light'
                        ? 'bg-zinc-100 hover:bg-zinc-200/80 border border-zinc-300 text-zinc-900'
                        : 'bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-yellow-400 text-black font-extrabold flex items-center justify-center text-sm shadow-md">
                      {getUsername().substring(0, 2).toUpperCase()}
                    </div>
                    
                    <div className="hidden sm:block">
                      <p className={`text-sm font-semibold transition-colors ${
                        theme === 'light' ? 'text-zinc-900' : 'text-white'
                      }`}>
                        {getUsername()}
                      </p>
                    </div>

                    <ChevronDown className={`w-4 h-4 transition-transform ${isProfileOpen ? 'rotate-180' : ''} ${
                      theme === 'light' ? 'text-zinc-500' : 'text-zinc-400'
                    }`} />
                  </button>

                  {isProfileOpen && (
                    <div className={`absolute right-0 mt-2 w-56 rounded-xl shadow-2xl py-2 z-30 animate-fade-in ${
                      theme === 'light'
                        ? 'bg-white border border-zinc-200 text-zinc-900 shadow-xl'
                        : 'bg-zinc-950 border border-zinc-800 text-white'
                    }`}>
                      
                      <div className={`px-4 py-2 border-b ${theme === 'light' ? 'border-zinc-100' : 'border-zinc-900'}`}>
                        <p className={`text-xs font-medium ${theme === 'light' ? 'text-zinc-500' : 'text-zinc-400'}`}>Logged in as</p>
                        <p className={`text-sm font-semibold truncate ${theme === 'light' ? 'text-zinc-900' : 'text-white'}`}>{email}</p>
                      </div>

                      <button
                        onClick={() => {
                          setIsProfileOpen(false);
                          setIsProfileModalOpen(true);
                        }}
                        className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors text-left focus:outline-none cursor-pointer ${
                          theme === 'light'
                            ? 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950'
                            : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                        }`}
                      >
                        <User className="w-4 h-4 text-zinc-500" />
                        <span>My Profile</span>
                      </button>

                      <hr className={`my-1 ${theme === 'light' ? 'border-zinc-100' : 'border-zinc-900'}`} />

                      <button
                        onClick={handleLogout}
                        className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors text-left focus:outline-none cursor-pointer ${
                          theme === 'light'
                            ? 'text-red-600 hover:bg-red-50 hover:text-red-700'
                            : 'text-red-400 hover:bg-red-500/10 hover:text-red-300'
                        }`}
                      >
                        <LogOut className={`w-4 h-4 ${theme === 'light' ? 'text-red-600' : 'text-red-500/70'}`} />
                        <span>Logout</span>
                      </button>

                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* 3. SCROLLABLE CONTENT BODY (Stretched horizontally) */}
            <main ref={mainScrollRef} className={`flex-1 overflow-y-auto relative z-20 transition-colors duration-200 ${
              theme === 'light' ? 'bg-zinc-50 text-zinc-900' : 'bg-black text-white'
            } ${activePage === 'Orders' ? 'p-0 md:p-6' : 'p-4 md:p-6'}`}>
              <div className={`w-full ${activePage === 'Orders' ? '' : 'space-y-6'}`}>
                
                {activePage === 'Orders' ? (
                  <OrdersComponent triggerToast={triggerToast} theme={theme} />
                ) : activePage === 'Inventory' ? (
                  <Inventory />
                ) : activePage === 'Packaging' ? (
                  <PackagingComponent />
                ) : activePage === 'Recipe Engine' ? (
                  <RecipeEngineComponent triggerToast={triggerToast} />
                ) : activePage === 'Menu' ? (
                  <MenuComponent />
                ) : activePage === 'Staff' ? (
                  <StaffComponent triggerToast={triggerToast} />
                ) : activePage === 'Reporting' ? (
                  <ReportingComponent triggerToast={triggerToast} />
                ) : activePage === 'Invest More' ? (
                  <InvestMoreComponent triggerToast={triggerToast} />
                ) : activePage === 'Order history' ? (
                  <OrderHistoryComponent triggerToast={triggerToast} />
                ) : activePage === 'Payouts' ? (
                  <PayoutsComponent triggerToast={triggerToast} />
                ) : activePage === 'Food Pay Streak' ? (
                  <FoodPayStreakComponent triggerToast={triggerToast} />
                ) : activePage === 'Daily Expenses' ? (
                  <DailyExpensesComponent triggerToast={triggerToast} />
                ) : activePage === 'Settings' ? (
                  <SettingsComponent triggerToast={triggerToast} />
                ) : (
                  /* ================= EMPTY CONTENT PLACEHOLDER ================= */
                  <div className="relative group overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/5 to-transparent rounded-2xl opacity-50 pointer-events-none" />
                    <div className="relative border border-dashed border-zinc-800/80 rounded-2xl p-16 flex flex-col items-center justify-center text-center bg-zinc-950/20 backdrop-blur-sm min-h-[400px]">
                      <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-yellow-400 mb-4 group-hover:scale-110 transition duration-300">
                        {React.createElement(menuItems.find(m => m.name === activePage)?.icon || LayoutDashboard, { className: 'w-8 h-8' })}
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">
                        {activePage} Workspace
                      </h3>
                      <p className="text-xs text-zinc-500 max-w-sm leading-relaxed">
                        This workspace is intentionally left blank for customization. Content relating to {activePage.toLowerCase()} management will display here.
                      </p>
                    </div>
                  </div>
                )}

              </div>
            </main>

          </div>
        </div>
      )}

      {/* 4. MY PROFILE MODAL OVERLAY */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className={`relative w-full max-w-md rounded-2xl p-6 shadow-2xl transition-all ${
            theme === 'light' ? 'bg-white border border-zinc-200 text-zinc-900 shadow-xl' : 'bg-zinc-950 border border-zinc-800 text-white'
          }`}>
            
            <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${
              theme === 'light' ? 'text-zinc-900' : 'text-white'
            }`}>
              <Shield className="w-5 h-5 text-yellow-500" />
              Partner Profile Information
            </h3>

            <div className="space-y-4 my-6 text-sm">
              <div className={`flex justify-between items-center py-2 border-b ${
                theme === 'light' ? 'border-zinc-100' : 'border-zinc-900'
              }`}>
                <span className={theme === 'light' ? 'text-zinc-500' : 'text-zinc-400'}>Account Type</span>
                <span className="font-semibold text-yellow-600 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-yellow-500 inline-block animate-pulse"></span>
                  Verified Store Admin
                </span>
              </div>
              <div className={`flex justify-between items-center py-2 border-b ${
                theme === 'light' ? 'border-zinc-100' : 'border-zinc-900'
              }`}>
                <span className={theme === 'light' ? 'text-zinc-500' : 'text-zinc-400'}>Registered Email</span>
                <span className={`font-medium break-all max-w-[200px] text-right ${
                  theme === 'light' ? 'text-zinc-800' : 'text-white'
                }`}>{email}</span>
              </div>
              <div className={`flex justify-between items-center py-2 border-b ${
                theme === 'light' ? 'border-zinc-100' : 'border-zinc-900'
              }`}>
                <span className={theme === 'light' ? 'text-zinc-500' : 'text-zinc-400'}>Merchant Store</span>
                <span className={`font-medium flex items-center gap-1 ${
                  theme === 'light' ? 'text-zinc-800' : 'text-white'
                }`}>
                  <Building2 className="w-4 h-4 text-zinc-500" />
                  Hungry Yard Outlet #4
                </span>
              </div>
              <div className={`flex justify-between items-center py-2 border-b ${
                theme === 'light' ? 'border-zinc-100' : 'border-zinc-900'
              }`}>
                <span className={theme === 'light' ? 'text-zinc-500' : 'text-zinc-400'}>System Role</span>
                <span className={`font-mono text-xs px-2.5 py-1 rounded ${
                  theme === 'light' ? 'bg-zinc-100 text-zinc-700' : 'bg-zinc-900 text-zinc-300'
                }`}>
                  SYSTEM_SUPERUSER
                </span>
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-8">
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className={`px-4 py-2.5 rounded-xl text-xs font-medium transition-colors focus:outline-none cursor-pointer ${
                  theme === 'light'
                    ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200'
                    : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-white'
                }`}
              >
                Close Profile
              </button>
              <button
                onClick={handleLogout}
                className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-medium rounded-xl text-xs transition-colors focus:outline-none cursor-pointer"
              >
                Sign Out
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Global Packaging Low Stock Alarm Modal */}
      {isLoggedIn && <PackagingAlarmNotificationModal />}

    </div>
  );
}

export default App;
