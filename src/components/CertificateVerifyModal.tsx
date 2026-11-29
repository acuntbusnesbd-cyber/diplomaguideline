import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Search, X, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { dataService } from '../services/dataService';
import { CertificateLookupResult, SiteSettings } from '../types/edtech';

interface CertificateVerifyModalProps {
  isOpen: boolean;
  settings: SiteSettings;
  onClose: () => void;
  initialCode?: string;
}

export function CertificateVerifyModal({
  isOpen,
  settings,
  onClose,
  initialCode = '',
}: CertificateVerifyModalProps) {
  const [code, setCode] = useState(initialCode);
  const [searchedCode, setSearchedCode] = useState(initialCode);
  const [result, setResult] = useState<CertificateLookupResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setCode(initialCode);
    setSearchedCode(initialCode);
  }, [initialCode]);

  useEffect(() => {
    if (!isOpen || !searchedCode) {
      setResult(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    dataService
      .verifyCertificateCloud(searchedCode)
      .then((res) => {
        if (!cancelled) setResult(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, searchedCode]);

  if (!isOpen) return null;

  const prefix = settings.certificatePrefix || 'PP-2026';

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchedCode(code.trim());
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-cert-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 relative shadow-sm"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close certificate verifier"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A] mb-1">
          <Award className="w-4 h-4" />
          <span>Academic Registry</span>
        </div>
        <h2 id="verify-cert-title" className="text-xl font-bold text-[#0F172A]">
          Verify Course Certificate
        </h2>
        <p className="text-sm text-[#475569] mt-1 mb-5">
          Enter a {settings.siteName} certificate ID to confirm student enrollment and completion
          records.
        </p>

        <form onSubmit={handleVerify} className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={`e.g. ${prefix}-8412`}
              className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono uppercase bg-white border border-slate-200 rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Verify
          </button>
        </form>

        <div className="flex items-center gap-2 text-xs text-[#475569] mb-5">
          <span>Sample IDs:</span>
          {['PP-2026-8412', 'PP-2026-9104'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setCode(sample);
                setSearchedCode(sample);
              }}
              className="font-mono text-[#1E3A8A] hover:underline"
            >
              {sample}
            </button>
          ))}
        </div>

        {loading && (
          <p className="text-xs text-[#475569] py-2">Checking registry...</p>
        )}

        {!loading && searchedCode && result && (
          <div className="border border-emerald-200 bg-emerald-50/50 rounded-lg p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#059669]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Verified Authentic Record</span>
            </div>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs pt-1 border-t border-emerald-200/70">
              <div>
                <span className="text-[#475569] block">Student Name</span>
                <span className="font-semibold text-[#0F172A]">{result.studentName}</span>
              </div>
              <div>
                <span className="text-[#475569] block">Certificate ID</span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  {result.certificateCode}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-[#475569] block">Course Title</span>
                <span className="font-semibold text-[#0F172A]">{result.courseTitle}</span>
              </div>
              <div>
                <span className="text-[#475569] block">Approved Date</span>
                <span className="font-mono text-[#0F172A]">
                  {new Date(result.issuedAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              {result.totalLessons !== undefined && (
                <div>
                  <span className="text-[#475569] block">Lessons Completed</span>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {result.completedCount ?? 0} / {result.totalLessons}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {!loading && searchedCode && !result && (
          <div className="border border-red-200 bg-red-50/60 rounded-lg p-4 flex items-start gap-2.5">
            <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#DC2626]">No verified record found</p>
              <p className="text-xs text-[#475569] mt-0.5">
                Certificate ID <span className="font-mono">{searchedCode}</span> does not match an
                approved enrollment.
              </p>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
