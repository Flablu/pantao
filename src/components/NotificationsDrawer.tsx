import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import type { AppNotification } from '../types/pantau';
import { formatRelativeTime } from '../lib/gpsMath';

interface NotificationsDrawerProps {
  open: boolean;
  notifications: AppNotification[];
  language: 'id' | 'en';
  onClose: () => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
}

export function NotificationsDrawer({
  open,
  notifications,
  language,
  onClose,
  onMarkAllRead,
  onClearAll,
}: NotificationsDrawerProps) {
  if (!open) return null;

  const badgeColor = (type: AppNotification['type']) => {
    switch (type) {
      case 'TRACKING_STARTED':
      case 'TRANSMITTED':
      case 'NETWORK_RESTORED':
      case 'GEOFENCE_ENTER':
        return 'bg-[#DFFF00] text-[#111111]';
      case 'GPS_ERROR':
      case 'LOW_BATTERY':
      case 'NETWORK_LOST':
      case 'TRACKING_STOPPED':
      case 'GEOFENCE_EXIT':
      case 'SESSION_EXPIRED':
        return 'bg-[#FF5A36] text-[#111111]';
      default:
        return 'bg-[#A78BFA] text-[#111111]';
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-[#111111]/60">
      <div
        role="dialog"
        aria-label={language === 'id' ? 'Log Notifikasi' : 'Notifications Log'}
        className="w-full max-w-md bg-[#F5F0E8] dark:bg-[#111111] border-l-[4px] border-[#111111] dark:border-white h-full flex flex-col"
      >
        <div className="p-4 border-b-[3px] border-[#111111] dark:border-white bg-white dark:bg-[#202020] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5" strokeWidth={2.5} />
            <h2 className="font-display text-lg uppercase">
              {language === 'id' ? 'Notifikasi' : 'Notifications'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={onClose}
            className="nb-btn bg-white text-[#111111] w-9 h-9 flex items-center justify-center"
          >
            <X className="w-5 h-5" strokeWidth={2.5} />
          </button>
        </div>

        <div className="p-3 border-b-[3px] border-[#111111] dark:border-white flex items-center gap-2 bg-[#F5F0E8] dark:bg-[#181818]">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="nb-btn bg-[#DFFF00] text-[#111111] text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-3.5 h-3.5" strokeWidth={2.5} />
            {language === 'id' ? 'Tandai Dibaca' : 'Mark Read'}
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="nb-btn bg-[#FF5A36] text-[#111111] text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={2.5} />
            {language === 'id' ? 'Hapus Semua' : 'Clear All'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="nb-card-flat bg-white dark:bg-[#202020] p-6 text-center space-y-2">
              <p className="font-display text-sm uppercase">
                {language === 'id' ? 'Belum Ada Peringatan' : 'No Alerts Yet'}
              </p>
              <p className="text-xs font-mono text-[#111111]/70 dark:text-white/70">
                {language === 'id'
                  ? 'Peristiwa GPS, geofence, koneksi, dan baterai akan muncul di sini.'
                  : 'GPS, geofence, network, and battery events will appear here.'}
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`nb-card-sm bg-white dark:bg-[#202020] p-3 space-y-1.5 ${
                  item.read ? 'opacity-75' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 border-[2px] border-[#111111] font-mono text-[10px] font-bold uppercase ${badgeColor(
                      item.type
                    )}`}
                  >
                    {item.type.replace(/_/g, ' ')}
                  </span>
                  <span className="font-mono text-[10px] text-[#111111]/65 dark:text-white/65 tabular-nums">
                    {formatRelativeTime(item.timestamp, language)}
                  </span>
                </div>
                <p className="font-bold text-sm">{item.title}</p>
                <p className="text-xs text-[#111111]/80 dark:text-white/80 leading-relaxed">
                  {item.message}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
