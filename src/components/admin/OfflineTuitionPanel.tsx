import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Download,
  Edit3,
  Plus,
  Receipt,
  Search,
  Square,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { dataService, exportCsv, formatBdt } from '../../services/dataService';
import {
  OfflineMonthlyPayment,
  OfflinePaymentMethod,
  OfflineStudent,
} from '../../types/edtech';

interface OfflineTuitionPanelProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

type OfflineSubTab = 'ledger' | 'roster';
type LedgerStatusFilter = 'All' | 'Pending' | 'Unpaid' | 'Verified' | 'Rejected';

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
}

export function OfflineTuitionPanel({ onNotify }: OfflineTuitionPanelProps) {
  const [subTab, setSubTab] = useState<OfflineSubTab>('ledger');
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [batchFilter, setBatchFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<LedgerStatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<string[]>([]);

  // Record payment modal for an unpaid/rejected student
  const [recordingStudent, setRecordingStudent] = useState<OfflineStudent | null>(null);
  const [payMethod, setPayMethod] = useState<OfflinePaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [autoVerify, setAutoVerify] = useState(true);

  // Add / Edit offline student modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<OfflineStudent | null>(null);
  const [stuRoll, setStuRoll] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuPhone, setStuPhone] = useState('');
  const [stuGuardian, setStuGuardian] = useState('');
  const [stuBatch, setStuBatch] = useState('HSC 2026 Science — Morning Batch');
  const [stuFee, setStuFee] = useState('2500');
  const [stuError, setStuError] = useState('');
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<string | null>(null);

  const students = dataService.getOfflineStudentsSync();
  const payments = dataService.getOfflinePaymentsSync();

  const batches = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.batchName)));
    return ['All', ...unique];
  }, [students]);

  // Unified monthly rows combining every active student with their payment record for selectedMonth
  const monthlyRows = useMemo(() => {
    const activeStudents = students.filter((s) => s.active);
    return activeStudents.map((student) => {
      const payment = payments.find(
        (p) => p.studentId === student.id && p.billingMonth === selectedMonth
      );
      const effectiveStatus: 'Verified' | 'Pending' | 'Rejected' | 'Unpaid' = payment
        ? payment.status
        : 'Unpaid';
      return {
        student,
        payment,
        effectiveStatus,
      };
    });
  }, [payments, selectedMonth, students]);

  const monthMetrics = useMemo(() => {
    const verifiedRows = monthlyRows.filter((r) => r.effectiveStatus === 'Verified');
    const collectedBdt = verifiedRows.reduce(
      (sum, r) => sum + (r.payment?.amountBdt ?? 0),
      0
    );
    const pendingCount = monthlyRows.filter((r) => r.effectiveStatus === 'Pending').length;
    const unpaidCount = monthlyRows.filter((r) => r.effectiveStatus === 'Unpaid').length;
    return {
      collectedBdt,
      verifiedCount: verifiedRows.length,
      totalActive: monthlyRows.length,
      pendingCount,
      unpaidCount,
    };
  }, [monthlyRows]);

  const filteredLedgerRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthlyRows.filter((row) => {
      const matchesBatch = batchFilter === 'All' || row.student.batchName === batchFilter;
      const matchesStatus =
        statusFilter === 'All' || row.effectiveStatus === statusFilter;
      const matchesQuery =
        !q ||
        row.student.name.toLowerCase().includes(q) ||
        row.student.rollNo.toLowerCase().includes(q) ||
        row.student.phone.toLowerCase().includes(q) ||
        (row.payment?.trxIdOrReceipt.toLowerCase().includes(q) ?? false);
      return matchesBatch && matchesStatus && matchesQuery;
    });
  }, [batchFilter, monthlyRows, searchQuery, statusFilter]);

  const filteredRosterStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesBatch = batchFilter === 'All' || s.batchName === batchFilter;
      const matchesQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.guardianPhone.toLowerCase().includes(q);
      return matchesBatch && matchesQuery;
    });
  }, [batchFilter, searchQuery, students]);

  const openRecordPayment = (student: OfflineStudent) => {
    setRecordingStudent(student);
    setPayMethod('Cash');
    setPayRef(`RCP-${Date.now().toString().slice(-4)}`);
    setPayAmount(String(student.monthlyFeeBdt));
    setPayNote('');
    setAutoVerify(true);
  };

  const handleSubmitRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordingStudent) return;
    if (payRef.trim().length < 3) {
      onNotify('error', 'Enter a valid Receipt No. or TrxID');
      return;
    }

    await dataService.submitOfflinePayment({
      student: recordingStudent,
      billingMonth: selectedMonth,
      paymentMethod: payMethod,
      trxIdOrReceipt: payRef,
      amountBdt: Math.max(0, Number(payAmount) || recordingStudent.monthlyFeeBdt),
      note: payNote,
      autoVerify,
    });

    onNotify(
      'success',
      autoVerify ? 'Monthly payment verified' : 'Payment recorded as pending',
      `${recordingStudent.rollNo} · ${formatMonthLabel(selectedMonth)}`
    );
    setRecordingStudent(null);
  };

  const handleVerifyDecision = async (
    payment: OfflineMonthlyPayment,
    status: 'Verified' | 'Rejected'
  ) => {
    await dataService.updateOfflinePaymentStatus(payment.id, status);
    setSelectedPaymentIds((prev) => prev.filter((id) => id !== payment.id));
    onNotify(
      status === 'Verified' ? 'success' : 'info',
      status === 'Verified' ? 'Offline payment verified' : 'Offline payment rejected',
      `${payment.rollNo} · ${payment.studentName}`
    );
  };

  const handleBulkVerify = async () => {
    const count = await dataService.bulkVerifyOfflinePayments(selectedPaymentIds);
    setSelectedPaymentIds([]);
    if (count > 0) {
      onNotify('success', `${count} offline payments verified`);
    }
  };

  const downloadReceipt = (payment: OfflineMonthlyPayment) => {
    const siteName = dataService.getSettingsSync().siteName || 'Pathshala Pro';
    const content = [
      `${siteName.toUpperCase()} — OFFLINE BATCH TUITION RECEIPT`,
      '============================================================',
      `Receipt / TrxID : ${payment.trxIdOrReceipt}`,
      `Billing Month   : ${formatMonthLabel(payment.billingMonth)} (${payment.billingMonth})`,
      `Status          : ${payment.status.toUpperCase()}`,
      '------------------------------------------------------------',
      `Roll No         : ${payment.rollNo}`,
      `Student Name    : ${payment.studentName}`,
      `Phone           : ${payment.phone}`,
      `Batch           : ${payment.batchName}`,
      `Payment Method  : ${payment.paymentMethod}`,
      `Amount Paid     : BDT ${payment.amountBdt.toLocaleString('en-BD')}`,
      `Verified At     : ${
        payment.verifiedAt
          ? new Date(payment.verifiedAt).toLocaleString('en-GB')
          : 'Pending Verification'
      }`,
      '============================================================',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${payment.rollNo}-${payment.billingMonth}-receipt.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('info', 'Payment receipt downloaded', payment.trxIdOrReceipt);
  };

  const openAddStudent = (existing?: OfflineStudent) => {
    setStuError('');
    if (existing) {
      setEditingStudent(existing);
      setStuRoll(existing.rollNo);
      setStuName(existing.name);
      setStuPhone(existing.phone);
      setStuGuardian(existing.guardianPhone);
      setStuBatch(existing.batchName);
      setStuFee(String(existing.monthlyFeeBdt));
    } else {
      setEditingStudent(null);
      setStuRoll(`OFF-260${students.length + 1}`);
      setStuName('');
      setStuPhone('');
      setStuGuardian('');
      setStuBatch('HSC 2026 Science — Morning Batch');
      setStuFee('2500');
    }
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStuError('');
    try {
      await dataService.saveOfflineStudent({
        id: editingStudent?.id || `off-stu-${Date.now()}`,
        rollNo: stuRoll,
        name: stuName,
        phone: stuPhone,
        guardianPhone: stuGuardian,
        batchName: stuBatch,
        monthlyFeeBdt: Math.max(0, Number(stuFee) || 0),
        active: editingStudent?.active ?? true,
        joinedAt: editingStudent?.joinedAt || new Date().toISOString(),
      });
      setStudentModalOpen(false);
      onNotify(
        'success',
        editingStudent ? 'Offline student updated' : 'Offline student added',
        `${stuRoll.toUpperCase()} · ${stuName}`
      );
    } catch (err) {
      setStuError(err instanceof Error ? err.message : 'Unable to save student.');
    }
  };

  const handleExportMonthCsv = () => {
    exportCsv(
      `offline-tuition-${selectedMonth}.csv`,
      [
        'Billing Month',
        'Roll No',
        'Student Name',
        'Phone',
        'Batch',
        'Monthly Fee (BDT)',
        'Status',
        'Method',
        'Receipt / TrxID',
      ],
      filteredLedgerRows.map((r) => [
        selectedMonth,
        r.student.rollNo,
        r.student.name,
        r.student.phone,
        r.student.batchName,
        r.payment?.amountBdt ?? r.student.monthlyFeeBdt,
        r.effectiveStatus,
        r.payment?.paymentMethod ?? '—',
        r.payment?.trxIdOrReceipt ?? '—',
      ])
    );
    onNotify('info', `Exported ${selectedMonth} offline tuition CSV`);
  };

  const pendingVisibleIds = filteredLedgerRows
    .filter((r) => r.payment && r.payment.status === 'Pending')
    .map((r) => r.payment!.id);

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('ledger')}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === 'ledger' ? 'text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {subTab === 'ledger' && (
                <motion.span
                  layoutId="offline-subtab"
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 bg-white border border-slate-200 rounded-md"
                />
              )}
              <span className="relative z-10">Monthly Ledger & Verification</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('roster')}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === 'roster' ? 'text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {subTab === 'roster' && (
                <motion.span
                  layoutId="offline-subtab"
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 bg-white border border-slate-200 rounded-md"
                />
              )}
              <span className="relative z-10">
                Offline Student Roster ({students.length})
              </span>
            </button>
          </div>

          {subTab === 'ledger' && (
            <div className="flex items-center gap-2">
              <label htmlFor="offline-month" className="text-xs font-medium text-[#475569]">
                Month:
              </label>
              <input
                id="offline-month"
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setSelectedPaymentIds([]);
                }}
                className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportMonthCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#475569]" />
            <span>Export Month CSV</span>
          </button>
          <button
            type="button"
            onClick={() => openAddStudent()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Offline Student</span>
          </button>
        </div>
      </div>

      {/* 4 Monthly Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-[#475569]">
            Collected ({formatMonthLabel(selectedMonth)})
          </p>
          <p className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
            {formatBdt(monthMetrics.collectedBdt)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-[#475569]">Verified Paid Students</p>
          <p className="text-2xl font-bold text-[#059669] mt-2 font-mono tabular-nums">
            {monthMetrics.verifiedCount} / {monthMetrics.totalActive}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-[#475569]">Pending Verification</p>
          <p className="text-2xl font-bold text-[#D97706] mt-2 font-mono tabular-nums">
            {monthMetrics.pendingCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-[#475569]">Unpaid / Due This Month</p>
          <p className="text-2xl font-bold text-[#DC2626] mt-2 font-mono tabular-nums">
            {monthMetrics.unpaidCount}
          </p>
        </div>
      </div>

      {/* TAB 1: MONTHLY LEDGER & PAYMENT VERIFICATION */}
      {subTab === 'ledger' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', 'Pending', 'Unpaid', 'Verified', 'Rejected'] as LedgerStatusFilter[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                        : 'bg-white text-[#475569] border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              >
                {batches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'All' ? 'All Batches' : b}
                  </option>
                ))}
              </select>

              <div className="relative w-full sm:w-60">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Roll, name, phone, TrxID..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>
            </div>
          </div>

          {selectedPaymentIds.length > 0 && (
            <div className="px-5 py-2.5 bg-[#1E3A8A]/5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-[#1E3A8A] tabular-nums">
                {selectedPaymentIds.length} pending payment(s) selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBulkVerify}
                  className="px-3 py-1.5 font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-md transition-colors"
                >
                  Verify Selected
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPaymentIds([])}
                  className="px-2.5 py-1.5 text-[#475569] hover:text-[#0F172A]"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {filteredLedgerRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#475569]">
              No offline student records match the selected filters for{' '}
              {formatMonthLabel(selectedMonth)}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                    <th className="py-3 px-4 w-10">
                      <button
                        type="button"
                        onClick={() => {
                          const allChecked =
                            pendingVisibleIds.length > 0 &&
                            pendingVisibleIds.every((id) => selectedPaymentIds.includes(id));
                          setSelectedPaymentIds(allChecked ? [] : pendingVisibleIds);
                        }}
                        aria-label="Select all pending payments"
                        className="text-slate-500 hover:text-[#0F172A]"
                      >
                        {pendingVisibleIds.length > 0 &&
                        pendingVisibleIds.every((id) => selectedPaymentIds.includes(id)) ? (
                          <CheckSquare className="w-4 h-4 text-[#1E3A8A]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4">Roll No</th>
                    <th className="py-3 px-4">Student & Contact</th>
                    <th className="py-3 px-4">Offline Batch</th>
                    <th className="py-3 px-4 text-right">Fee</th>
                    <th className="py-3 px-4">Method & Receipt / TrxID</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredLedgerRows.map(({ student, payment, effectiveStatus }) => {
                    const isPending = Boolean(payment && payment.status === 'Pending');
                    const isChecked = Boolean(payment && selectedPaymentIds.includes(payment.id));

                    return (
                      <tr
                        key={student.id}
                        className={isChecked ? 'bg-[#1E3A8A]/[0.03]' : 'hover:bg-[#F8FAFC]'}
                      >
                        <td className="py-3 px-4">
                          {isPending && payment ? (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedPaymentIds((prev) =>
                                  prev.includes(payment.id)
                                    ? prev.filter((id) => id !== payment.id)
                                    : [...prev, payment.id]
                                )
                              }
                              aria-label={`Select ${student.name}`}
                              className="text-slate-400 hover:text-[#1E3A8A]"
                            >
                              {isChecked ? (
                                <CheckSquare className="w-4 h-4 text-[#1E3A8A]" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-[#0F172A] whitespace-nowrap">
                          {student.rollNo}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0F172A] whitespace-nowrap">
                            {student.name}
                          </p>
                          <p className="font-mono text-[#475569]">{student.phone}</p>
                        </td>
                        <td className="py-3 px-4 text-[#475569] max-w-[200px] truncate">
                          {student.batchName}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                          {formatBdt(payment?.amountBdt ?? student.monthlyFeeBdt)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {payment ? (
                            <div>
                              <span className="font-semibold text-[#0F172A]">
                                {payment.paymentMethod}
                              </span>
                              <span className="block font-mono text-[#1E3A8A]">
                                {payment.trxIdOrReceipt}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">No submission yet</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {effectiveStatus === 'Verified' && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#059669]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Verified</span>
                            </span>
                          )}
                          {effectiveStatus === 'Pending' && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#D97706]">
                              <Clock className="w-3.5 h-3.5" />
                              <span>Pending</span>
                            </span>
                          )}
                          {effectiveStatus === 'Unpaid' && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#DC2626]">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>Unpaid</span>
                            </span>
                          )}
                          {effectiveStatus === 'Rejected' && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#DC2626]">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Rejected</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {effectiveStatus === 'Pending' && payment && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleVerifyDecision(payment, 'Verified')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#059669] hover:bg-emerald-700 rounded-md transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Verify</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerifyDecision(payment, 'Rejected')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] bg-white border border-slate-200 hover:border-red-300 rounded-md transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          )}

                          {(effectiveStatus === 'Unpaid' || effectiveStatus === 'Rejected') && (
                            <button
                              type="button"
                              onClick={() => openRecordPayment(student)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-white border border-slate-200 hover:border-[#1E3A8A] rounded-md transition-colors"
                            >
                              Record Payment
                            </button>
                          )}

                          {effectiveStatus === 'Verified' && payment && (
                            <button
                              type="button"
                              onClick={() => downloadReceipt(payment)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] border border-slate-200 hover:border-slate-300 rounded-md transition-colors"
                            >
                              <Receipt className="w-3.5 h-3.5 text-[#1E3A8A]" />
                              <span>Receipt</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OFFLINE STUDENT ROSTER MANAGEMENT */}
      {subTab === 'roster' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Registered Offline Coaching Students
              </h2>
              <p className="text-xs text-[#475569]">
                Manage batch assignments, guardian contacts, and monthly fee rates.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              >
                {batches.map((b) => (
                  <option key={b} value={b}>
                    {b === 'All' ? 'All Batches' : b}
                  </option>
                ))}
              </select>
              <div className="relative w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search roll, name, phone..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                  <th className="py-3 px-4">Roll No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Student & Guardian Phone</th>
                  <th className="py-3 px-4">Batch</th>
                  <th className="py-3 px-4 text-right">Monthly Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredRosterStudents.map((stu) => (
                  <tr key={stu.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#1E3A8A] whitespace-nowrap">
                      {stu.rollNo}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                      {stu.name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#475569]">
                      <span className="block text-[#0F172A]">{stu.phone}</span>
                      <span className="text-[11px]">Guardian: {stu.guardianPhone}</span>
                    </td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{stu.batchName}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatBdt(stu.monthlyFeeBdt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = await dataService.toggleOfflineStudentActive(stu.id);
                          if (updated) {
                            onNotify(
                              'info',
                              updated.active ? 'Student marked active' : 'Student paused',
                              updated.name
                            );
                          }
                        }}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                          stu.active
                            ? 'text-[#059669] bg-emerald-50 border-emerald-200'
                            : 'text-[#475569] bg-slate-100 border-slate-200'
                        }`}
                      >
                        {stu.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {confirmDeleteStudentId === stu.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await dataService.deleteOfflineStudent(stu.id);
                              setConfirmDeleteStudentId(null);
                              onNotify('info', 'Offline student removed');
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#DC2626] rounded-md"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudentId(null)}
                            className="px-2 py-1 text-xs text-[#475569] border border-slate-200 rounded-md"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAddStudent(stu)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 rounded-md"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudentId(stu.id)}
                            aria-label={`Remove ${stu.name}`}
                            className="p-1.5 text-slate-400 hover:text-[#DC2626] border border-slate-200 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Record Cash / Wallet Payment for Unpaid Student */}
      {recordingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 relative shadow-sm">
            <button
              type="button"
              onClick={() => setRecordingStudent(null)}
              aria-label="Close payment entry"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1"
            >
              <X className="w-4 h-4" />
            </button>

            <span className="text-xs font-semibold text-[#1E3A8A]">
              {formatMonthLabel(selectedMonth)}
            </span>
            <h3 className="text-lg font-bold text-[#0F172A] mt-0.5">
              Record Offline Monthly Fee
            </h3>
            <p className="text-xs text-[#475569] mt-1 mb-4">
              {recordingStudent.rollNo} · {recordingStudent.name} ({recordingStudent.batchName})
            </p>

            <form onSubmit={handleSubmitRecordPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Cash', 'bKash', 'Nagad', 'Rocket'] as OfflinePaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setPayMethod(m);
                        if (m === 'Cash' && !payRef.startsWith('RCP-')) {
                          setPayRef(`RCP-${Date.now().toString().slice(-4)}`);
                        }
                      }}
                      className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        payMethod === m
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-white text-[#475569] border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {payMethod === 'Cash' ? 'Desk Receipt No.' : 'TrxID'}
                  </label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value.toUpperCase())}
                    placeholder="RCP-1142 or TrxID"
                    className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Amount (BDT ৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g. Received by office coordinator"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoVerify}
                  onChange={(e) => setAutoVerify(e.target.checked)}
                  className="accent-[#059669]"
                />
                <span>Mark immediately as Verified</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRecordingStudent(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#475569] border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Offline Student */}
      {studentModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 relative shadow-sm">
            <button
              type="button"
              onClick={() => setStudentModalOpen(false)}
              aria-label="Close student form"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-lg font-bold text-[#0F172A] mb-4">
              {editingStudent ? 'Edit Offline Student' : 'Register Offline Coaching Student'}
            </h3>

            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Roll Number
                  </label>
                  <input
                    type="text"
                    value={stuRoll}
                    onChange={(e) => setStuRoll(e.target.value.toUpperCase())}
                    placeholder="OFF-2607"
                    className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    value={stuName}
                    onChange={(e) => setStuName(e.target.value)}
                    placeholder="e.g. Mahfuzur Rahman"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Student Mobile
                  </label>
                  <input
                    type="text"
                    value={stuPhone}
                    onChange={(e) => setStuPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Guardian Mobile
                  </label>
                  <input
                    type="text"
                    value={stuGuardian}
                    onChange={(e) => setStuGuardian(e.target.value)}
                    placeholder="018XXXXXXXX"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Batch Name
                  </label>
                  <input
                    type="text"
                    value={stuBatch}
                    onChange={(e) => setStuBatch(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Monthly Fee (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stuFee}
                    onChange={(e) => setStuFee(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
              </div>

              {stuError && (
                <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {stuError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#475569] border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg"
                >
                  {editingStudent ? 'Save Changes' : 'Register Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
