import React, { useState } from 'react';
import { Check, Copy, ShieldCheck, X } from 'lucide-react';
import { motion } from 'motion/react';
import { dataService, formatBdt } from '../services/dataService';
import { Course, Enrollment, PaymentMethod, SiteSettings, UserAccount } from '../types/edtech';

interface CheckoutModalProps {
  course: Course | null;
  user: UserAccount | null;
  settings: SiteSettings;
  onClose: () => void;
  onSubmitted: (enrollment: Enrollment) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function CheckoutModal({
  course,
  user,
  settings,
  onClose,
  onSubmitted,
  onNotify,
}: CheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountBdt: number;
  } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!course || !user) return null;

  const discountBdt = appliedCoupon?.discountBdt ?? 0;
  const finalPriceBdt = Math.max(0, course.priceBdt - discountBdt);
  const isFree = finalPriceBdt === 0;

  const copyNumber = async (label: string, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\s*\(.*?\)\s*/g, '').trim();
    try {
      await navigator.clipboard.writeText(digitsOnly);
      setCopiedKey(label);
      onNotify('info', `${label} number copied`, `${digitsOnly} copied to clipboard.`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onNotify('info', `${label} payment number`, digitsOnly);
    }
  };

  const handleApplyCoupon = () => {
    setCouponError('');
    try {
      const res = dataService.validateCoupon(couponInput, course.priceBdt);
      setAppliedCoupon({ code: res.coupon.code, discountBdt: res.discountBdt });
      onNotify(
        'success',
        `Coupon ${res.coupon.code} applied`,
        `Discount of ${formatBdt(res.discountBdt)} applied.`
      );
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon code.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isFree) {
      if (senderNumber.trim().length < 11) {
        setError('Enter the 11-digit mobile wallet number used for payment.');
        return;
      }
      if (trxId.trim().length < 5) {
        setError('Enter a valid Transaction ID (TrxID) from your payment receipt.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const enrollment = await dataService.submitEnrollment({
        course,
        user,
        paymentMethod: isFree ? 'Free' : paymentMethod,
        senderNumber,
        trxId,
        couponCode: appliedCoupon?.code,
        discountBdt: appliedCoupon?.discountBdt,
      });
      onSubmitted(enrollment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit enrollment.');
    } finally {
      setSubmitting(false);
    }
  };

  const paymentAccounts = [
    { label: 'bKash', value: settings.bkashNumber },
    { label: 'Nagad', value: settings.nagadNumber },
    { label: 'Rocket', value: settings.rocketNumber },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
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
          aria-label="Close checkout"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="pr-8 mb-5">
          <span className="text-xs font-semibold text-[#1E3A8A]">Course Enrollment</span>
          <h2 id="checkout-modal-title" className="text-xl font-bold text-[#0F172A] mt-0.5">
            {isFree ? 'Confirm Free Enrollment' : 'Local Payment Verification'}
          </h2>
        </div>

        <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 mb-4 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F172A] leading-snug">{course.title}</p>
              <p className="text-xs text-[#475569] mt-1">
                Student: {user.name} ({user.contact})
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-xs text-[#475569]">Payable</span>
              {appliedCoupon && (
                <span className="block text-xs font-mono text-slate-400 line-through tabular-nums">
                  {formatBdt(course.priceBdt)}
                </span>
              )}
              <span className="text-lg font-bold text-[#0F172A] tabular-nums">
                {formatBdt(finalPriceBdt)}
              </span>
            </div>
          </div>

          {course.priceBdt > 0 && (
            <div className="pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. HSC2026)"
                  className="flex-1 px-3 py-1.5 text-xs font-mono uppercase bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                      setCouponError('');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-[#DC2626] bg-white border border-slate-200 rounded-md hover:border-red-300"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-white border border-slate-200 hover:border-slate-300 rounded-md"
                  >
                    Apply
                  </button>
                )}
              </div>
              {couponError && (
                <p className="text-[11px] font-medium text-[#DC2626] mt-1.5">{couponError}</p>
              )}
              {appliedCoupon && (
                <p className="text-[11px] font-medium text-[#059669] mt-1.5">
                  Applied {appliedCoupon.code} (-{formatBdt(appliedCoupon.discountBdt)})
                </p>
              )}
            </div>
          )}
        </div>

        {!isFree && (
          <div className="mb-5 space-y-2.5">
            <p className="text-xs font-semibold text-[#0F172A]">
              Step 1: Send {formatBdt(finalPriceBdt)} to any official wallet below
            </p>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              {paymentAccounts.map((acc) => (
                <div
                  key={acc.label}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#0F172A]">{acc.label}</span>
                    <p className="text-xs font-mono text-[#475569] truncate">{acc.value}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyNumber(acc.label, acc.value)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1E3A8A] border border-slate-200 hover:border-slate-300 bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedKey === acc.label ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Number</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isFree && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Step 2: Select Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['bKash', 'Nagad', 'Rocket'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        paymentMethod === method
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-white text-[#475569] border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                    Sender Number
                  </label>
                  <input
                    type="text"
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                    Transaction ID (TrxID)
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                    placeholder="e.g. BKH8M49Q21"
                    className="w-full px-3.5 py-2.5 text-sm font-mono uppercase bg-white border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
                    required
                  />
                </div>
              </div>
            </>
          )}

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-start gap-2 text-xs text-[#475569] bg-[#F8FAFC] border border-slate-200 rounded-lg p-3">
            <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <span>
              {isFree
                ? 'Open-access course: instant enrollment will unlock all video lectures and lecture sheets immediately.'
                : 'Once submitted, your enrollment enters Pending status. Course access unlocks automatically as soon as an admin verifies your TrxID.'}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Submitting...'
              : isFree
              ? 'Activate Free Course'
              : 'Submit TrxID for Verification'}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}
