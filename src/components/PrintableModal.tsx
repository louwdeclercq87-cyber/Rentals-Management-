import React, { useEffect } from 'react';
import { Printer, X, Building2 } from 'lucide-react';

export function PrintableModal({
  open,
  onClose,
  title,
  docRef,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  docRef?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 no-print">
          <div>
            <p className="text-sm font-bold text-slate-900">{title}</p>
            {docRef && <p className="text-xs text-slate-500">Reference: {docRef}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 overflow-y-auto printable-sheet bg-white text-slate-900">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900">PropPulse Property Management (Pty) Ltd</h2>
                <p className="text-xs text-slate-500">PPRA Registered Trust Agency • FFC-2026-88412 • Cape Town & Johannesburg</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold uppercase tracking-wider text-slate-900">{title}</p>
              {docRef && <p className="text-xs font-mono text-slate-600 mt-0.5">{docRef}</p>}
              <p className="text-xs text-slate-500 mt-0.5">Generated: {new Date().toLocaleDateString('en-ZA')}</p>
            </div>
          </div>

          {children}

          <div className="mt-8 pt-4 border-t border-slate-200 text-[11px] text-slate-500 flex justify-between">
            <span>Trust Account: FNB PPRA Section 54 Trust • VAT Reg 4091827364</span>
            <span>Rental Housing Act 50 of 1999 & CPA Compliant</span>
          </div>
        </div>
      </div>
    </div>
  );
}
