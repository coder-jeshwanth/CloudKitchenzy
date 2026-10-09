import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Edit2,
  History,
  Trash2,
  Phone,
  CheckCircle2,
  AlertTriangle,
  X,
  CreditCard
} from 'lucide-react';
import {
  fetchStaffAll,
  createStaff,
  updateStaff,
  deleteStaff,
  payStaffSalary,
  fetchStaffSalaryPaymentsByStaffId,
  deleteStaffSalaryPayment
} from '../apiConfig';
import type {
  StaffRecord,
  StaffSalaryPaymentRecord
} from '../apiConfig';

interface StaffProps {
  triggerToast?: (message: string) => void;
}

export const Staff: React.FC<StaffProps> = ({ triggerToast }) => {
  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterWorkingTime, setFilterWorkingTime] = useState<string>('ALL');

  // Modal States
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState<boolean>(false);
  const [editingStaff, setEditingStaff] = useState<StaffRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Form State
  const [formName, setFormName] = useState<string>('');
  const [formPhone, setFormPhone] = useState<string>('');
  const [formDob, setFormDob] = useState<string>('');
  const [formGender, setFormGender] = useState<string>('Male');
  const [formWorkingTime, setFormWorkingTime] = useState<string>('Full Time');
  const [formSalary, setFormSalary] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Details Modal State
  const [selectedStaff, setSelectedStaff] = useState<StaffRecord | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [staffPayments, setStaffPayments] = useState<StaffSalaryPaymentRecord[]>([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState<boolean>(false);

  // Pay Salary Modal State
  const [isPaySalaryModalOpen, setIsPaySalaryModalOpen] = useState<boolean>(false);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [payMonth, setPayMonth] = useState<string>(() => {
    const d = new Date();
    return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  });
  const [payMode, setPayMode] = useState<string>('Cash');
  const [payNotes, setPayNotes] = useState<string>('');
  const [isPaying, setIsPaying] = useState<boolean>(false);

  // History Modal State (from table action)
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [historyStaff, setHistoryStaff] = useState<StaffRecord | null>(null);

  // Delete Confirmation State
  const [deleteStaffId, setDeleteStaffId] = useState<number | null>(null);

  const formatINR = (val: number | undefined) => {
    if (val === undefined || isNaN(val)) return '₹0';
    return '₹' + Number(val).toLocaleString('en-IN', {
      maximumFractionDigits: 2
    });
  };

  // Load Staff Data
  const loadStaff = async () => {
    try {
      setIsLoading(true);
      const data = await fetchStaffAll();
      setStaffList(data);
    } catch (err: any) {
      console.error('Failed to load staff list:', err);
      if (triggerToast) triggerToast('Failed to load staff list');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  // Filtered staff list
  const filteredStaff = useMemo(() => {
    return staffList.filter((s) => {
      const matchSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.phoneNumber.toLowerCase().includes(searchQuery.toLowerCase());
      const matchWorking =
        filterWorkingTime === 'ALL' || s.workingTime === filterWorkingTime;
      return matchSearch && matchWorking;
    });
  }, [staffList, searchQuery, filterWorkingTime]);

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingStaff(null);
    setFormName('');
    setFormPhone('');
    setFormDob('');
    setFormGender('Male');
    setFormWorkingTime('Full Time');
    setFormSalary('');
    setFormError('');
    setIsAddEditModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (staff: StaffRecord, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingStaff(staff);
    setFormName(staff.name || '');
    setFormPhone(staff.phoneNumber || '');
    setFormDob(staff.dateOfBirth || '');
    setFormGender(staff.gender || 'Male');
    setFormWorkingTime(staff.workingTime || 'Full Time');
    setFormSalary(staff.salary !== undefined ? String(staff.salary) : '');
    setFormError('');
    setIsAddEditModalOpen(true);
  };

  // Save Staff (Add or Edit)
  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formName.trim()) {
      setFormError('Please enter staff name');
      return;
    }
    if (!formPhone.trim()) {
      setFormError('Please enter phone number');
      return;
    }
    const salaryNum = parseFloat(formSalary);
    if (isNaN(salaryNum) || salaryNum < 0) {
      setFormError('Please enter a valid salary amount');
      return;
    }

    try {
      setIsSubmitting(true);
      if (editingStaff) {
        await updateStaff(editingStaff.id, {
          name: formName.trim(),
          phoneNumber: formPhone.trim(),
          dateOfBirth: formDob || undefined,
          gender: formGender,
          workingTime: formWorkingTime,
          salary: salaryNum
        });
        if (triggerToast) triggerToast(`Staff ${formName} updated successfully`);
      } else {
        await createStaff({
          name: formName.trim(),
          phoneNumber: formPhone.trim(),
          dateOfBirth: formDob || undefined,
          gender: formGender,
          workingTime: formWorkingTime,
          salary: salaryNum
        });
        if (triggerToast) triggerToast(`Staff ${formName} added successfully`);
      }
      setIsAddEditModalOpen(false);
      loadStaff();
      if (selectedStaff && editingStaff && selectedStaff.id === editingStaff.id) {
        // Update selected staff details in view
        setSelectedStaff({
          ...selectedStaff,
          name: formName.trim(),
          phoneNumber: formPhone.trim(),
          dateOfBirth: formDob,
          gender: formGender,
          workingTime: formWorkingTime,
          salary: salaryNum
        });
      }
    } catch (err: any) {
      setFormError(err.message || 'Failed to save staff record');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Staff
  const handleDeleteStaff = async (id: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await deleteStaff(id);
      if (triggerToast) triggerToast('Staff member deleted successfully');
      setDeleteStaffId(null);
      if (selectedStaff?.id === id) {
        setIsDetailsModalOpen(false);
        setSelectedStaff(null);
      }
      loadStaff();
    } catch (err: any) {
      if (triggerToast) triggerToast(err.message || 'Failed to delete staff member');
    }
  };

  // Open Staff Details View
  const handleOpenDetails = async (staff: StaffRecord) => {
    setSelectedStaff(staff);
    setIsDetailsModalOpen(true);
    loadStaffPayments(staff.id);
  };

  // Load Payments for a Staff Member
  const loadStaffPayments = async (staffId: number) => {
    try {
      setIsLoadingPayments(true);
      const payments = await fetchStaffSalaryPaymentsByStaffId(staffId);
      setStaffPayments(payments);
    } catch (err) {
      console.error('Failed to load salary payment history:', err);
    } finally {
      setIsLoadingPayments(false);
    }
  };

  // Open Direct History Modal (from Table Actions)
  const handleOpenHistory = (staff: StaffRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistoryStaff(staff);
    setIsHistoryModalOpen(true);
    loadStaffPayments(staff.id);
  };

  // Open Pay Salary Modal
  const handleOpenPaySalaryModal = (staff: StaffRecord, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedStaff(staff);
    setPayAmount(String(staff.salary || ''));
    const d = new Date();
    setPayDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    setPayMonth(d.toLocaleString('en-US', { month: 'long', year: 'numeric' }));
    setPayMode('Cash');
    setPayNotes('');
    setIsPaySalaryModalOpen(true);
  };

  // Execute Salary Payment
  const handleConfirmPaySalary = async () => {
    if (!selectedStaff) return;
    const amountNum = parseFloat(payAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      if (triggerToast) triggerToast('Please enter a valid salary payment amount');
      return;
    }

    try {
      setIsPaying(true);
      await payStaffSalary({
        staffId: selectedStaff.id,
        amount: amountNum,
        paymentDate: payDate,
        paymentMonth: payMonth,
        paymentMode: payMode,
        notes: payNotes.trim() || undefined
      });

      if (triggerToast) {
        triggerToast(`Salary of ${formatINR(amountNum)} recorded for ${selectedStaff.name}! Deducted from this month's profit.`);
      }

      setIsPaySalaryModalOpen(false);
      loadStaff();
      if (isDetailsModalOpen) {
        loadStaffPayments(selectedStaff.id);
      }
      if (isHistoryModalOpen && historyStaff?.id === selectedStaff.id) {
        loadStaffPayments(selectedStaff.id);
      }
    } catch (err: any) {
      if (triggerToast) triggerToast(err.message || 'Failed to record salary payment');
    } finally {
      setIsPaying(false);
    }
  };

  // Delete Individual Salary Payment
  const handleDeletePayment = async (paymentId: number) => {
    try {
      await deleteStaffSalaryPayment(paymentId);
      if (triggerToast) triggerToast('Payment transaction deleted');
      if (selectedStaff) loadStaffPayments(selectedStaff.id);
      if (historyStaff) loadStaffPayments(historyStaff.id);
      loadStaff();
    } catch (err: any) {
      if (triggerToast) triggerToast(err.message || 'Failed to delete payment');
    }
  };

  // KPI Calculations
  const totalStaffCount = staffList.length;
  const fullTimeCount = staffList.filter((s) => s.workingTime === 'Full Time').length;
  const partTimeCount = staffList.filter((s) => s.workingTime === 'Part Time').length;
  const totalSalaryBudget = staffList.reduce((sum, s) => sum + (s.salary || 0), 0);

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 shadow-lg shadow-yellow-400/5">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2">
                Staff Management
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-400 border border-yellow-400/30">
                  {totalStaffCount} Members
                </span>
              </h1>
              <p className="text-xs text-zinc-400">
                Manage team directory, attendance schedules, and track monthly salary payouts
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadStaff}
            disabled={isLoading}
            title="Refresh staff records"
            className="p-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-yellow-400 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs md:text-sm rounded-xl transition shadow-lg shadow-yellow-400/20 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-1">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Total Staff</span>
          <div className="text-2xl font-black text-white">{totalStaffCount}</div>
          <span className="text-[11px] text-zinc-500">Active kitchen team</span>
        </div>

        <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-1">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Full Time</span>
          <div className="text-2xl font-black text-yellow-400">{fullTimeCount}</div>
          <span className="text-[11px] text-zinc-500">Regular shift schedule</span>
        </div>

        <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-1">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Part Time</span>
          <div className="text-2xl font-black text-sky-400">{partTimeCount}</div>
          <span className="text-[11px] text-zinc-500">Flexible shift schedule</span>
        </div>

        <div className="p-4 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-1">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Monthly Payroll</span>
          <div className="text-2xl font-black text-emerald-400">{formatINR(totalSalaryBudget)}</div>
          <span className="text-[11px] text-zinc-500">Base salary budget</span>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 md:p-6 shadow-2xl space-y-5">
        {/* Search & Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-900">
          <div className="flex items-center gap-2 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800 w-full sm:w-72">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              type="text"
              placeholder="Search by name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none w-full"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Working Time:</span>
            <select
              value={filterWorkingTime}
              onChange={(e) => setFilterWorkingTime(e.target.value)}
              className="bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold py-2 px-3 rounded-xl border border-zinc-800 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Schedules</option>
              <option value="Full Time">Full Time</option>
              <option value="Part Time">Part Time</option>
            </select>
          </div>
        </div>

        {/* Staff Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800/80 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                <th className="py-3 px-3 text-center w-14">Sl. No</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Gender</th>
                <th className="py-3 px-4">Working Time</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-zinc-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-yellow-400" />
                    Loading staff records...
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-zinc-500">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40 text-zinc-600" />
                    {searchQuery ? 'No staff matching search query' : 'No staff members added yet. Click "+ Add Staff" to get started.'}
                  </td>
                </tr>
              ) : (
                filteredStaff.map((staff, index) => (
                  <tr
                    key={staff.id}
                    onClick={() => handleOpenDetails(staff)}
                    className="hover:bg-zinc-900/60 transition cursor-pointer group"
                  >
                    {/* Sl. No */}
                    <td className="py-3.5 px-3 text-center font-bold text-zinc-500 group-hover:text-yellow-400">
                      {index + 1}
                    </td>

                    {/* Name */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700/60 flex items-center justify-center font-bold text-yellow-400 text-xs shrink-0">
                          {staff.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-white group-hover:text-yellow-400 transition">
                            {staff.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-zinc-500" />
                            {staff.phoneNumber}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Gender */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          staff.gender === 'Female'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : staff.gender === 'Male'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                        }`}
                      >
                        {staff.gender}
                      </span>
                    </td>

                    {/* Working Time */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          staff.workingTime === 'Full Time'
                            ? 'bg-yellow-400/10 text-yellow-400 border border-yellow-400/30'
                            : 'bg-sky-400/10 text-sky-400 border border-sky-400/30'
                        }`}
                      >
                        {staff.workingTime}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div
                        className="flex items-center justify-end gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* History Icon Button */}
                        <button
                          type="button"
                          onClick={(e) => handleOpenHistory(staff, e)}
                          title="Salary Payment History"
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-sky-400 hover:text-sky-300 border border-zinc-800 transition cursor-pointer"
                        >
                          <History className="w-4 h-4" />
                        </button>

                        {/* Edit Icon Button */}
                        <button
                          type="button"
                          onClick={(e) => handleOpenEditModal(staff, e)}
                          title="Edit Staff Member"
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-yellow-400 hover:text-yellow-300 border border-zinc-800 transition cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>

                        {/* Delete Icon Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteStaffId(staff.id);
                          }}
                          title="Delete Staff"
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-rose-400 hover:text-rose-300 border border-zinc-800 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =========================================================================
          STAFF DETAILS MODAL (CLICK ROW)
          ========================================================================= */}
      {isDetailsModalOpen && selectedStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-6">
            
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-zinc-900">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center font-bold text-yellow-400 text-lg">
                  {selectedStaff.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    {selectedStaff.name}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedStaff.workingTime === 'Full Time'
                          ? 'bg-yellow-400/20 text-yellow-400'
                          : 'bg-sky-400/20 text-sky-400'
                      }`}
                    >
                      {selectedStaff.workingTime}
                    </span>
                  </h2>
                  <p className="text-xs text-zinc-400">{selectedStaff.phoneNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDetailsModalOpen(false)}
                  className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Staff Info Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-900">
                <span className="text-[10px] uppercase font-semibold text-zinc-400 block">Phone</span>
                <span className="text-xs font-bold text-white">{selectedStaff.phoneNumber}</span>
              </div>

              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-900">
                <span className="text-[10px] uppercase font-semibold text-zinc-400 block">Gender</span>
                <span className="text-xs font-bold text-white">{selectedStaff.gender}</span>
              </div>

              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-900">
                <span className="text-[10px] uppercase font-semibold text-zinc-400 block">Date of Birth</span>
                <span className="text-xs font-bold text-white">{selectedStaff.dateOfBirth || '—'}</span>
              </div>

              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-900">
                <span className="text-[10px] uppercase font-semibold text-zinc-400 block">Working Time</span>
                <span className="text-xs font-bold text-yellow-400">{selectedStaff.workingTime}</span>
              </div>

              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-900">
                <span className="text-[10px] uppercase font-semibold text-zinc-400 block">Base Salary</span>
                <span className="text-xs font-bold text-emerald-400">{formatINR(selectedStaff.salary)}</span>
              </div>

              <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-900">
                <span className="text-[10px] uppercase font-semibold text-zinc-400 block">Total Paid to Date</span>
                <span className="text-xs font-bold text-white">{formatINR(selectedStaff.totalSalaryPaid || 0)}</span>
              </div>
            </div>

            {/* Pay Salary Action Banner */}
            <div className="p-4 bg-yellow-400/10 border border-yellow-400/20 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-yellow-400" />
                  Issue Salary Payment
                </h4>
                <p className="text-xs text-zinc-400">
                  Record monthly staff salary. Payment will be deducted from this month's reporting profit as an operating expense.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleOpenPaySalaryModal(selectedStaff)}
                className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs rounded-xl shadow-lg shadow-yellow-400/20 transition cursor-pointer shrink-0"
              >
                Pay Salary
              </button>
            </div>

            {/* Recent Payments Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-yellow-400" />
                  Salary Payment History
                </h3>
                <span className="text-xs text-zinc-500">{staffPayments.length} transactions</span>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-xl border border-zinc-900">
                {isLoadingPayments ? (
                  <div className="py-8 text-center text-xs text-zinc-500">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-1 text-yellow-400" />
                    Loading history...
                  </div>
                ) : staffPayments.length === 0 ? (
                  <div className="py-8 text-center text-xs text-zinc-600">
                    No salary payments recorded yet for this staff member.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900 text-zinc-400 text-[10px] font-semibold uppercase">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Month</th>
                        <th className="p-2.5">Mode</th>
                        <th className="p-2.5 text-right">Amount</th>
                        <th className="p-2.5 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900">
                      {staffPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-zinc-900/40">
                          <td className="p-2.5 text-zinc-300">
                            {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString() : '—'}
                          </td>
                          <td className="p-2.5 text-zinc-400">{p.paymentMonth || '—'}</td>
                          <td className="p-2.5 text-zinc-400">{p.paymentMode || 'Cash'}</td>
                          <td className="p-2.5 text-right font-bold text-emerald-400">{formatINR(p.amount)}</td>
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeletePayment(p.id)}
                              className="text-zinc-600 hover:text-rose-400 p-1"
                              title="Delete payment entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-900">
              <button
                type="button"
                onClick={() => handleOpenEditModal(selectedStaff)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold rounded-xl border border-zinc-800 transition"
              >
                Edit Staff Details
              </button>
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold rounded-xl transition"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =========================================================================
          PAY SALARY CONFIRMATION MODAL
          ========================================================================= */}
      {isPaySalaryModalOpen && selectedStaff && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-zinc-950 border border-yellow-500/30 rounded-3xl w-full max-w-md shadow-2xl p-6 space-y-5">
            
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <div className="flex items-center gap-2 text-yellow-400">
                <CreditCard className="w-5 h-5" />
                <h3 className="text-base font-bold text-white">Pay Staff Salary</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPaySalaryModalOpen(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Deduction Warning Box */}
            <div className="p-3.5 bg-yellow-400/10 border border-yellow-400/20 rounded-2xl flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-bold text-yellow-400">Profit Deduction Confirmation</div>
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  Are you sure you want to proceed? <strong>{formatINR(parseFloat(payAmount) || 0)}</strong> will be recorded as an operating expense and deducted from <strong>this month's net profit</strong> in Reporting and Daily Expenses.
                </p>
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                  Staff Member
                </label>
                <input
                  type="text"
                  disabled
                  value={`${selectedStaff.name} (${selectedStaff.workingTime})`}
                  className="w-full bg-zinc-900/60 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-300 cursor-not-allowed font-medium"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                  Salary Amount (₹) <span className="text-yellow-400">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="e.g. 15000"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white font-bold focus:border-yellow-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-white text-xs focus:outline-none cursor-pointer"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-white text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                  Salary Month / Period
                </label>
                <input
                  type="text"
                  value={payMonth}
                  onChange={(e) => setPayMonth(e.target.value)}
                  placeholder="e.g. October 2026"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="e.g. Monthly salary with festival bonus..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-zinc-900">
              <button
                type="button"
                onClick={() => setIsPaySalaryModalOpen(false)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold text-xs rounded-xl transition"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmPaySalary}
                disabled={isPaying}
                className="px-5 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs rounded-xl shadow-lg shadow-yellow-400/20 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isPaying ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm & Deduct
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =========================================================================
          HISTORY MODAL (FROM TABLE ACTIONS)
          ========================================================================= */}
      {isHistoryModalOpen && historyStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-xl max-h-[85vh] overflow-y-auto shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Payment History</h3>
                  <p className="text-xs text-zinc-400">{historyStaff.name} ({historyStaff.workingTime})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {isLoadingPayments ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-yellow-400" />
                  Loading payment history...
                </div>
              ) : staffPayments.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  No payment records found for {historyStaff.name}.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-900">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900 text-zinc-400 text-[10px] uppercase font-bold">
                      <tr>
                        <th className="p-3">Date</th>
                        <th className="p-3">Month</th>
                        <th className="p-3">Mode</th>
                        <th className="p-3 text-right">Amount</th>
                        <th className="p-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900">
                      {staffPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-zinc-900/40">
                          <td className="p-3 text-zinc-300">
                            {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString() : '—'}
                          </td>
                          <td className="p-3 text-zinc-300">{p.paymentMonth || '—'}</td>
                          <td className="p-3 text-zinc-400">{p.paymentMode || 'Cash'}</td>
                          <td className="p-3 text-right font-bold text-emerald-400">{formatINR(p.amount)}</td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeletePayment(p.id)}
                              className="text-zinc-600 hover:text-rose-400 p-1"
                              title="Delete payment entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-zinc-900">
              <button
                type="button"
                onClick={() => handleOpenPaySalaryModal(historyStaff)}
                className="px-4 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs rounded-xl shadow transition"
              >
                + Issue New Payment
              </button>
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ADD / EDIT STAFF MODAL
          ========================================================================= */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md shadow-2xl p-6 space-y-5">
            
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-yellow-400" />
                {editingStaff ? 'Edit Staff Member' : 'Add New Staff Member'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddEditModalOpen(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveStaff} className="space-y-4 text-xs">
              {/* Name */}
              <div>
                <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                  Name <span className="text-yellow-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>

              {/* Phone Number */}
              <div>
                <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                  Phone Number <span className="text-yellow-400">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>

              {/* Date of Birth & Gender Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={formDob}
                    onChange={(e) => setFormDob(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                    Gender <span className="text-yellow-400">*</span>
                  </label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Working Time & Salary Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                    Working Time <span className="text-yellow-400">*</span>
                  </label>
                  <select
                    value={formWorkingTime}
                    onChange={(e) => setFormWorkingTime(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
                  >
                    <option value="Full Time">Full Time</option>
                    <option value="Part Time">Part Time</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
                    Salary (₹) <span className="text-yellow-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 18000"
                    value={formSalary}
                    onChange={(e) => setFormSalary(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white font-bold focus:border-yellow-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold text-xs rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs rounded-xl shadow-lg shadow-yellow-400/20 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {editingStaff ? 'Update Staff' : 'Add Staff'}
                    </>
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Delete Staff Confirmation Dialog */}
      {deleteStaffId && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-rose-500/30 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>Confirm Delete Staff Member</span>
            </div>
            <p className="text-xs text-zinc-300">
              Are you sure you want to delete this staff member? This will remove their record from active staff directory.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteStaffId(null)}
                className="px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs rounded-xl font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteStaff(deleteStaffId)}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs rounded-xl font-bold transition shadow-lg shadow-rose-600/20 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Staff;
