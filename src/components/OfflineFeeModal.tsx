import React, { useState } from 'react';
import { Check, CheckCircle2, Clock, Copy, Search, X, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { dataService, formatBdt } from '../services/dataService';
import { OfflinePaymentMethod, OfflineStudent, SiteSettings } from '../types/edtech';

interface OfflineFeeModalProps {
  isOpen: boolean;
  settings: SiteSettings;
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function OfflineFeeModal({
  isOpen,
  settings,
  onClose,
  onNotify,
}: OfflineFeeModalProps) {
  const [query, setQuery] = useState('');
  const [matchedStudent, setMatchedStudent] = useState<OfflineStudent | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [billingMonth, setBillingMonth] = useState('2026-11');
  const [method, setMethod] = useState<OfflinePaymentMethod>('bKash');
  const [trxIdOrReceipt, setTrxIdOrReceipt] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const payments = dataService.getOfflinePaymentsSync();
  const existingForMonth = matchedStudent
    ? payments.find(
        (p) => p.studentId === matchedStudent.id && p.billingMonth === billingMonth
      )
    : undefined;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    const found = await dataService.lookupOfflineStudentByQuery(query);
    if (!found) {
      setMatchedStudent(null);
      setLookupError('No offline student found with that Roll No. or mobile number.');
      return;
    }
    setMatchedStudent(found);
  };

  const copyWallet = async (label: string, raw: string) => {
    const digits = raw.replace(/\s*\(.*?\)\s*/g, '').trim();
    try {
      await navigator.clipboard.writeText(digits);
      setCopiedKey(label);
      onNotify('info', `${label} number copied`, digits);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onNotify('info', `${label} number`, digits);
    }
  };

  const handleSubmitFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedStudent) return;
    if (trxIdOrReceipt.trim().length < 4) {
      onNotify('error', 'Enter a valid TrxID or Cash Receipt number');
      return;
    }

    setSubmitting(true);
    try {
      await dataService.submitOfflinePayment({
        student: matchedStudent,
        billingMonth,
        paymentMethod: method,
        trxIdOrReceipt,
        autoVerify: false,
      });
      setTrxIdOrReceipt('');
      onNotify(
        'success',
        'Monthly fee submitted for verification',
        `${matchedStudent.rollNo} · ${billingMonth}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-fee-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 relative my-auto shadow-sm"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close offline fee modal"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <span className="text-xs font-semibold text-[#1E3A8A]">Offline Batch Tuition</span>
        <h2 id="offline-fee-title" className="text-xl font-bold text-[#0F172A] mt-0.5">
          Submit & Verify Monthly Fee
        </h2>
        <p className="text-xs text-[#475569] mt-1 mb-4">
          Enter your Roll Number (e.g. <span className="font-mono">OFF-2605</span>) or registered
          mobile number to check monthly fee status or submit your TrxID.
        </p>

        <form onSubmit={handleLookup} className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Roll No (OFF-2605) or Phone"
              className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg whitespace-nowrap"
          >
            Find Student
          </button>
        </form>

        <div className="flex items-center gap-2 text-[11px] text-[#475569] mb-4">
          <span>Sample Rolls:</span>
          {['OFF-2601', 'OFF-2602', 'OFF-2605'].map((roll) => (
            <button
              key={roll}
              type="button"
              onClick={() => {
                setQuery(roll);
                const found = dataService
                  .getOfflineStudentsSync()
                  .find((s) => s.rollNo === roll);
                if (found) {
                  setMatchedStudent(found);
                  setLookupError('');
                }
              }}
              className="font-mono text-[#1E3A8A] hover:underline"
            >
              {roll}
            </button>
          ))}
        </div>

        {lookupError && (
          <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2 mb-4">
            {lookupError}
          </p>
        )}

        {matchedStudent && (
          <div className="space-y-4 border-t border-slate-200 pt-4">
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#0F172A]">
                  {matchedStudent.name}{' '}
                  <span className="font-mono text-xs text-[#1E3A8A] ml-1">
                    ({matchedStudent.rollNo})
                  </span>
                </p>
                <p className="text-xs text-[#475569] mt-0.5">{matchedStudent.batchName}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="block text-[11px] text-[#475569]">Monthly Fee</span>
                <span className="text-base font-bold font-mono text-[#0F172A] tabular-nums">
                  {formatBdt(matchedStudent.monthlyFeeBdt)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#0F172A]">Select Month:</label>
              <input
                type="month"
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            {existingForMonth && existingForMonth.status !== 'Rejected' ? (
              <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Status for {billingMonth}
                  </span>
                  {existingForMonth.status === 'Verified' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706]">
                      <Clock className="w-3.5 h-3.5" />
                      Pending Admin Verification
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#475569] font-mono">
                  {existingForMonth.paymentMethod} · Ref: {existingForMonth.trxIdOrReceipt}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitFee} className="space-y-3">
                {existingForMonth?.status === 'Rejected' && (
                  <div className="border border-red-200 bg-red-50 rounded-lg p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Previous submission ({existingForMonth.trxIdOrReceipt}) was rejected</span>
                    </div>
                    <p className="text-[11px] text-[#475569]">
                      Please verify your transaction reference and submit again below.
                    </p>
                  </div>
                )}
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  {[
                    { label: 'bKash', value: settings.bkashNumber },
                    { label: 'Nagad', value: settings.nagadNumber },
                  ].map((w) => (
                    <div
                      key={w.label}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-[#0F172A]">{w.label}: </span>
                        <span className="font-mono text-[#475569]">{w.value}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyWallet(w.label, w.value)}
                        className="inline-flex items-center gap-1 text-[#1E3A8A] font-medium"
                      >
                        {copiedKey === w.label ? (
                          <Check className="w-3.5 h-3.5 text-[#059669]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === w.label ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['bKash', 'Nagad', 'Cash'] as OfflinePaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        method === m
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-white text-[#475569] border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={trxIdOrReceipt}
                  onChange={(e) => setTrxIdOrReceipt(e.target.value.toUpperCase())}
                  placeholder={
                    method === 'Cash'
                      ? 'Enter Desk Receipt Number (e.g. RCP-1180)'
                      : 'Enter TrxID (e.g. BKH71M40P)'
                  }
                  className="w-full px-3.5 py-2.5 text-xs font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  required
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors"
                >
                  {submitting ? 'Submitting...' : 'Submit Monthly Payment for Verification'}
                </button>
              </form>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
