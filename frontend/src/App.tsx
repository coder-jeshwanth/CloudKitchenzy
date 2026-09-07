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
  Receipt
} from 'lucide-react';
import Inventory from './component/Inventory';
import MenuComponent from './component/Menu';
import PackagingComponent from './component/Packaging';
import SettingsComponent from './component/Settings';
import OrdersComponent from './component/Orders';
import PayoutsComponent from './component/Payouts';
import ReportingComponent from './component/Reporting';
import FoodPayStreakComponent from './component/FoodPayStreak';
import DailyExpensesComponent from './component/DailyExpenses';
import { sendOtp, verifyOtp } from './apiConfig';

// Type definitions
type PageName = 'Dashboard' | 'Orders' | 'Inventory' | 'Packaging' | 'Menu' | 'Reporting' | 'Order history' | 'Payouts' | 'Food Pay Streak' | 'Daily Expenses' | 'Settings';

interface MenuItem {
  name: PageName;
  icon: React.ComponentType<{ className?: string }>;
}



function App() {
  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [loginStep, setLoginStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState<string>('');
  const [emailError, setEmailError] = useState<string>('');
  const [otp, setOtp] = useState<string[]>(new Array(6).fill(''));
  const [otpError, setOtpError] = useState<string>('');
  
  // Loading & Timer States
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [resendTimer, setResendTimer] = useState<number>(30);
  const [showToast, setShowToast] = useState<string | null>(null);

  // Layout State
  const [activePage, setActivePage] = useState<PageName>('Inventory');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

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

  // Check if already logged in on mount
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const savedEmail = localStorage.getItem('adminEmail');
    if (token && savedEmail) {
      setIsLoggedIn(true);
      setEmail(savedEmail);
    }
  }, []);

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
      localStorage.setItem('adminName', data.name);
      localStorage.setItem('adminEmail', email.trim());

      setIsLoggedIn(true);
      triggerToast(data.message || 'Logged in successfully!');
    } catch (error: any) {
      setOtpError(error.message || 'Failed to verify OTP');
    } finally {
      setIsLoading(false);
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('adminName');
    localStorage.removeItem('adminEmail');
    setIsLoggedIn(false);
    setLoginStep('email');
    setEmail('');
    setOtp(new Array(6).fill(''));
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
    { name: 'Menu', icon: UtensilsCrossed },
    { name: 'Reporting', icon: BarChart3 },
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
          <div className="w-full max-w-md bg-zinc-950/70 backdrop-blur-md rounded-2xl border border-zinc-800/80 p-8 shadow-2xl z-10">
            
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
                          type="text"
                          maxLength={6}
                          value={digit}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          onChange={(e) => handleOtpChange(e.target, idx)}
                          onKeyDown={(e) => handleOtpKeyDown(e, idx)}
                          disabled={isLoading}
                          className="w-12 h-14 bg-zinc-900 border border-zinc-800 focus:border-yellow-400 rounded-xl text-center text-xl font-bold text-white focus:outline-none focus:ring-1 focus:ring-yellow-400/50 transition-all"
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
          <aside className={`fixed inset-y-0 left-0 w-64 bg-zinc-950 border-r border-zinc-900 flex flex-col z-50 transform transition-transform duration-300 md:hidden ${
            isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}>
            {/* Sidebar Top: Logo with Close Button */}
            <div className="py-5 px-4 border-b border-zinc-900 flex items-center justify-between">
              <img 
                src="/logo.png" 
                alt="Logo" 
                className="h-12 w-auto object-contain"
              />
              <button
                onClick={() => setIsMobileSidebarOpen(false)}
                className="text-zinc-400 hover:text-white p-1 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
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
                        ? 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-900/40'
                    }`}
                  >
                    <IconComponent className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-yellow-400' : 'text-zinc-400'}`} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Bottom: Logout */}
            <div className="p-4 border-t border-zinc-900">
              <button
                onClick={() => {
                  setIsMobileSidebarOpen(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all focus:outline-none cursor-pointer"
              >
                <LogOut className="w-5 h-5 flex-shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>

          {/* Desktop Sidebar Panel */}
          <aside className={`hidden md:flex bg-zinc-950 border-r border-zinc-900 flex-col flex-shrink-0 z-20 transition-all duration-300 relative ${
            isSidebarCollapsed ? 'w-20' : 'w-64'
          }`}>
            
            {/* Collapse Toggle Button */}
            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="absolute top-5 right-[-14px] bg-yellow-400 hover:bg-yellow-500 text-black border border-zinc-800 rounded-full p-1 shadow-md hover:scale-110 transition z-30 cursor-pointer focus:outline-none"
              title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              {isSidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            {/* Sidebar Top: Logo centered and big */}
            <div className="py-6 px-4 border-b border-zinc-900 flex flex-col items-center justify-center transition-all duration-300">
              <img 
                src="/logo.png" 
                alt="Logo" 
                className={`object-contain transition-all duration-300 ${
                  isSidebarCollapsed ? 'h-10 w-10' : 'h-24 w-auto'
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
                        ? 'bg-zinc-900 text-yellow-400 border-l-2 border-yellow-400'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-900/40'
                    }`}
                  >
                    <IconComponent className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-yellow-400' : 'text-zinc-400'}`} />
                    {!isSidebarCollapsed && <span>{item.name}</span>}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Bottom: Logout */}
            <div className="p-4 border-t border-zinc-900">
              <button
                onClick={handleLogout}
                title={isSidebarCollapsed ? "Logout" : undefined}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all focus:outline-none cursor-pointer ${
                  isSidebarCollapsed ? 'justify-center px-0' : ''
                }`}
              >
                <LogOut className="w-5 h-5 flex-shrink-0" />
                {!isSidebarCollapsed && <span>Logout</span>}
              </button>
            </div>
          </aside>

          {/* 2. MAIN CONTAINER PANEL */}
          <div className="flex-1 flex flex-col min-w-0 bg-black">
            
            {/* Top Navbar */}
            <header className="h-16 bg-zinc-950 border-b border-zinc-900 flex items-center justify-between px-4 md:px-6 z-10">
              
              {/* Left Side: Hamburger button (mobile) + Page Title */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="md:hidden text-zinc-400 hover:text-white p-1 hover:bg-zinc-900 rounded-lg transition focus:outline-none cursor-pointer"
                >
                  <Menu className="w-6 h-6" />
                </button>
                <h1 className="text-xl font-bold text-white tracking-tight">
                  {activePage}
                </h1>
              </div>

              {/* Right Side: Profile Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-3 bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800 rounded-full pl-2 pr-4 py-1.5 transition-all text-left focus:outline-none cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-yellow-400 text-black font-extrabold flex items-center justify-center text-sm shadow-md">
                    {getUsername().substring(0, 2).toUpperCase()}
                  </div>
                  
                  <div className="hidden sm:block">
                    <p className="text-sm font-semibold text-white">
                      {getUsername()}
                    </p>
                  </div>

                  <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
                </button>

                {isProfileOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl py-2 z-30 animate-fade-in">
                    
                    <div className="px-4 py-2 border-b border-zinc-900">
                      <p className="text-xs text-zinc-400 font-medium">Logged in as</p>
                      <p className="text-sm font-semibold text-white truncate">{email}</p>
                    </div>

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        setIsProfileModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-900 hover:text-white transition-colors text-left focus:outline-none cursor-pointer"
                    >
                      <User className="w-4 h-4 text-zinc-500" />
                      <span>My Profile</span>
                    </button>

                    <hr className="border-zinc-900 my-1" />

                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors text-left focus:outline-none cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-red-500/70" />
                      <span>Logout</span>
                    </button>

                  </div>
                )}
              </div>
            </header>

            {/* 3. SCROLLABLE CONTENT BODY (Stretched horizontally) */}
            <main className="flex-1 p-6 overflow-y-auto bg-black relative z-20">
              <div className="w-full space-y-6">
                
                {activePage === 'Orders' ? (
                  <OrdersComponent triggerToast={triggerToast} />
                ) : activePage === 'Inventory' ? (
                  <Inventory />
                ) : activePage === 'Packaging' ? (
                  <PackagingComponent />
                ) : activePage === 'Menu' ? (
                  <MenuComponent />
                ) : activePage === 'Reporting' ? (
                  <ReportingComponent triggerToast={triggerToast} />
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
          <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
            
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-yellow-400" />
              Partner Profile Information
            </h3>

            <div className="space-y-4 my-6 text-sm">
              <div className="flex justify-between items-center py-2 border-b border-zinc-900">
                <span className="text-zinc-400">Account Type</span>
                <span className="font-semibold text-yellow-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block animate-pulse"></span>
                  Verified Store Admin
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-zinc-900">
                <span className="text-zinc-400">Registered Email</span>
                <span className="font-medium text-white break-all max-w-[200px] text-right">{email}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-zinc-900">
                <span className="text-zinc-400">Merchant Store</span>
                <span className="font-medium text-white flex items-center gap-1">
                  <Building2 className="w-4 h-4 text-zinc-500" />
                  Hungry Yard Outlet #4
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-zinc-900">
                <span className="text-zinc-400">System Role</span>
                <span className="font-mono text-xs bg-zinc-900 px-2.5 py-1 rounded text-zinc-300">
                  SYSTEM_SUPERUSER
                </span>
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-8">
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-white font-medium rounded-xl text-xs transition-colors focus:outline-none cursor-pointer"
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

    </div>
  );
}

export default App;
