import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi, CheckCircle2 } from 'lucide-react';

export const OfflineBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showRestoredToast, setShowRestoredToast] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowRestoredToast(true);
      setTimeout(() => setShowRestoredToast(false), 4500);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowRestoredToast(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <>
      {!isOnline && (
        <div className="bg-amber-600 text-white px-4 py-2 border-b border-amber-700 text-xs flex items-center justify-between gap-3 z-50 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-100" />
            <p className="font-medium truncate">
              <strong className="font-semibold">Mode Offline</strong> — Data presensi dan jurnal tetap tersimpan di perangkat Anda.
            </p>
          </div>
          <span className="text-[11px] font-semibold bg-amber-700/80 px-2 py-0.5 rounded-md shrink-0 hidden sm:inline">
            Penyimpanan Lokal Aktif
          </span>
        </div>
      )}

      {showRestoredToast && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-3 animate-fade-in max-w-sm no-print">
          <div className="p-1.5 bg-emerald-500/20 rounded-lg text-emerald-400 shrink-0">
            <Wifi className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-semibold text-xs text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Koneksi Pulih</span>
            </h4>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Data offline siap disinkronisasikan ke cloud.
            </p>
          </div>
        </div>
      )}
    </>
  );
};
