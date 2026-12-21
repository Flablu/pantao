import { LogIn, LogOut, Shield, X } from 'lucide-react';
import type { User } from 'firebase/auth';

interface AuthModalProps {
  open: boolean;
  user: User | null;
  authLoading: boolean;
  authError: string;
  language: 'id' | 'en';
  onClose: () => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
}

export function AuthModal({
  open,
  user,
  authLoading,
  authError,
  language,
  onClose,
  onSignInGoogle,
  onSignOut,
}: AuthModalProps) {
  if (!open) return null;
  const isId = language === 'id';

  return (
    <div className="fixed inset-0 z-[1100] bg-[#111111]/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-label={isId ? 'Akun Pantau' : 'Pantau Account'}
        className="nb-card bg-white dark:bg-[#202020] max-w-md w-full overflow-hidden"
      >
        <div className="bg-[#A78BFA] text-[#111111] border-b-[3px] border-[#111111] p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5" strokeWidth={2.5} />
            <span className="font-display text-lg uppercase">
              {isId ? 'Akun & Sinkronisasi' : 'Account & Sync'}
            </span>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog akun"
            onClick={onClose}
            className="nb-btn bg-white text-[#111111] w-8 h-8 flex items-center justify-center"
          >
            <X className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {user ? (
            <>
              <div className="flex items-center gap-3 nb-card-flat bg-[#F5F0E8] dark:bg-[#111111] p-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 border-[3px] border-[#111111] dark:border-white object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 bg-[#DFFF00] border-[3px] border-[#111111] flex items-center justify-center font-display text-lg text-[#111111]">
                    {(user.displayName || user.email || 'P').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{user.displayName || 'Pengguna Pantau'}</p>
                  <p className="font-mono text-xs truncate text-[#111111]/70 dark:text-white/70">
                    {user.email}
                  </p>
                </div>
              </div>
              <p className="text-xs font-mono text-[#111111]/75 dark:text-white/75">
                {isId
                  ? 'Terhubung ke Cloud Firestore untuk sinkronisasi lokasi real-time, riwayat, geofence, dan berbagi aman ke penerima resmi.'
                  : 'Connected to Cloud Firestore for live location sync, history, geofences, and secure recipient sharing.'}
              </p>
              <button
                type="button"
                onClick={onSignOut}
                className="nb-btn bg-[#FF5A36] text-[#111111] font-bold uppercase text-sm w-full py-3 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" strokeWidth={2.5} />
                {isId ? 'Keluar Akun' : 'Sign Out'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm leading-relaxed">
                {isId
                  ? 'Masuk dengan Google untuk mengaktifkan sinkronisasi Cloud Firestore, cadangan riwayat perjalanan, undangan penerima lokasi, dan pemantauan multi-perangkat.'
                  : 'Sign in with Google to enable Cloud Firestore sync, history backup, recipient invitations, and multi-device monitoring.'}
              </p>
              <div className="nb-card-flat bg-[#F5F0E8] dark:bg-[#111111] p-3 text-xs font-mono">
                {isId
                  ? 'Mode lokal tetap berfungsi tanpa login untuk pelacakan GPS, peta, geofence, dan riwayat offline di perangkat ini.'
                  : 'Local mode still works without signing in for GPS tracking, live map, geofences, and offline history on this device.'}
              </div>
              {authError && (
                <div className="bg-[#FF5A36] text-[#111111] border-[3px] border-[#111111] p-3 text-xs font-mono font-bold">
                  {authError}
                </div>
              )}
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignInGoogle}
                className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-sm w-full py-3 flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" strokeWidth={2.5} />
                {authLoading
                  ? isId
                    ? 'Menghubungkan...'
                    : 'Connecting...'
                  : isId
                    ? 'Masuk dengan Google'
                    : 'Sign In with Google'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
