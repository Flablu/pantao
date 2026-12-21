import { useState } from 'react';
import { BellRing, Check, MapPin, ShieldCheck, Smartphone, X } from 'lucide-react';
import type { PermissionConsentState } from '../types/pantau';

interface OnboardingModalProps {
  open: boolean;
  consent: PermissionConsentState;
  language: 'id' | 'en';
  onClose: () => void;
  onComplete: (updated: PermissionConsentState, startTrackingNow: boolean) => void;
}

export function OnboardingModal({
  open,
  consent,
  language,
  onClose,
  onComplete,
}: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const [agreed, setAgreed] = useState(consent.consentAccepted);
  const [notifStatus, setNotifStatus] = useState<PermissionConsentState['notificationPermission']>(
    consent.notificationPermission
  );
  const [locStatus, setLocStatus] = useState<PermissionConsentState['locationPermission']>(
    consent.locationPermission
  );
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const isId = language === 'id';

  const requestLocation = () => {
    setErrorMsg('');
    if (!('geolocation' in navigator)) {
      setLocStatus('denied');
      setErrorMsg(
        isId
          ? 'Browser ini tidak mendukung Geolocation API.'
          : 'This browser does not support the Geolocation API.'
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocStatus('granted');
      },
      (err) => {
        setLocStatus('denied');
        setErrorMsg(
          err.code === err.PERMISSION_DENIED
            ? isId
              ? 'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser Anda lalu coba lagi.'
              : 'Location permission denied. Enable location access in your browser settings and retry.'
            : isId
              ? 'Gagal mengambil sinyal GPS sementara waktu. Pastikan GPS aktif.'
              : 'Could not acquire GPS signal right now. Ensure GPS is enabled.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const requestNotif = async () => {
    if (!('Notification' in window)) {
      setNotifStatus('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
    } catch {
      setNotifStatus('denied');
    }
  };

  const finish = (startNow: boolean) => {
    onComplete(
      {
        consentAccepted: agreed,
        locationPermission: locStatus,
        notificationPermission: notifStatus,
        onboardingCompleted: true,
      },
      startNow
    );
  };

  const steps = [
    {
      icon: MapPin,
      color: 'bg-[#DFFF00]',
      title: isId ? '1. Izin Akses Lokasi GPS' : '1. GPS Location Access',
      body: isId
        ? 'Pantau menggunakan GPS asli perangkat Anda untuk membaca lintang, bujur, kecepatan, ketinggian, dan akurasi secara real-time. Pantau tidak pernah membuat koordinat palsu.'
        : 'Pantau uses your device GPS to read real-time latitude, longitude, speed, altitude, and accuracy. Pantau never fabricates fake coordinates.',
      action: (
        <div className="space-y-2">
          <button
            type="button"
            onClick={requestLocation}
            className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-2"
          >
            <MapPin className="w-4 h-4" strokeWidth={2.5} />
            {locStatus === 'granted'
              ? isId
                ? 'Izin Lokasi Diberikan'
                : 'Location Granted'
              : isId
                ? 'Izinkan Akses Lokasi'
                : 'Grant Location Access'}
          </button>
          {locStatus === 'granted' && (
            <p className="text-xs font-mono font-bold text-[#111111] dark:text-[#DFFF00]">
              OK — {isId ? 'GPS siap digunakan.' : 'GPS is ready.'}
            </p>
          )}
          {errorMsg && (
            <p className="text-xs font-mono bg-[#FF5A36] text-[#111111] border-[2px] border-[#111111] p-2">
              {errorMsg}
            </p>
          )}
        </div>
      ),
    },
    {
      icon: Smartphone,
      color: 'bg-[#A78BFA]',
      title: isId ? '2. Pemantauan Latar & Daya' : '2. Background & Battery Behavior',
      body: isId
        ? 'Pada browser web/mobile, pemantauan berjalan optimal saat halaman Pantau terbuka atau aktif. Beberapa sistem operasi dan penghemat baterai dapat menjeda pelacakan saat layar terkunci. Pantau selalu jujur menampilkan status ACTIVE, PAUSED, atau OFFLINE.'
        : 'In web/mobile browsers, tracking runs best while Pantau is open and active. Operating systems and battery savers may pause updates when the screen locks. Pantau honestly displays ACTIVE, PAUSED, or OFFLINE states.',
      action: (
        <div className="nb-card-flat bg-[#F5F0E8] dark:bg-[#111111] p-3 text-xs font-mono">
          {isId
            ? 'TIP: Gunakan profil BALANCED untuk keseimbangan akurasi dan hemat baterai, atau HIGH ACCURACY saat bernavigasi.'
            : 'TIP: Use BALANCED for everyday accuracy and battery life, or HIGH ACCURACY while actively navigating.'}
        </div>
      ),
    },
    {
      icon: BellRing,
      color: 'bg-[#DFFF00]',
      title: isId ? '3. Izin Notifikasi Peringatan' : '3. Alert Notifications',
      body: isId
        ? 'Aktifkan notifikasi untuk menerima peringatan saat masuk/keluar zona geofence, pelacakan dimulai/dihentikan, koneksi terputus, atau baterai kritis.'
        : 'Enable notifications to receive alerts on geofence entry/exit, tracking start/stop, network loss, or critically low battery.',
      action: (
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={requestNotif}
            className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-2"
          >
            <BellRing className="w-4 h-4" strokeWidth={2.5} />
            {notifStatus === 'granted'
              ? isId
                ? 'Notifikasi Aktif'
                : 'Notifications Enabled'
              : isId
                ? 'Aktifkan Notifikasi'
                : 'Enable Notifications'}
          </button>
          <span className="font-mono text-xs uppercase">
            Status: {notifStatus}
          </span>
        </div>
      ),
    },
    {
      icon: ShieldCheck,
      color: 'bg-[#FF5A36]',
      title: isId ? '4. Persetujuan Privasi & Berbagi' : '4. Privacy & Sharing Consent',
      body: isId
        ? 'Pelacakan selalu transparan dan di bawah kendali Anda. Tidak ada tautan lokasi publik. Hanya penerima yang Anda undang dan terverifikasi yang dapat melihat lokasi live Anda, dan akses dapat dicabut kapan saja.'
        : 'Tracking is strictly transparent and owner-controlled. There are no public location endpoints. Only explicitly invited, authenticated recipients can view your live location, and access can be revoked instantly.',
      action: (
        <label className="flex items-start gap-3 cursor-pointer nb-card-flat bg-[#F5F0E8] dark:bg-[#111111] p-3">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 w-5 h-5 accent-[#111111]"
          />
          <span className="text-xs font-bold leading-relaxed">
            {isId
              ? 'Saya memahami bahwa Pantau melacak lokasi perangkat saya sendiri atas izin saya dan hanya membagikan lokasi ke penerima resmi yang saya pilih.'
              : 'I understand Pantau tracks my own device location with my permission and only shares it with recipients I explicitly authorize.'}
          </span>
        </label>
      ),
    },
  ];

  const active = steps[step];
  const Icon = active.icon;

  return (
    <div className="fixed inset-0 z-[1100] bg-[#111111]/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-label={isId ? 'Panduan Izin Pantau' : 'Pantau Permission Onboarding'}
        className="nb-card bg-white dark:bg-[#202020] max-w-lg w-full overflow-hidden"
      >
        <div className={`${active.color} text-[#111111] border-b-[3px] border-[#111111] p-4 flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2.5">
            <Icon className="w-6 h-6" strokeWidth={2.5} />
            <span className="font-display text-base uppercase">
              {isId ? 'Persiapan Izin Pantau' : 'Pantau Permission Setup'}
            </span>
          </div>
          <button
            type="button"
            aria-label="Tutup panduan izin"
            onClick={onClose}
            className="nb-btn bg-white text-[#111111] w-8 h-8 flex items-center justify-center"
          >
            <X className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Step progress bar */}
        <div className="grid grid-cols-4 border-b-[3px] border-[#111111] dark:border-white">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={`h-2 ${
                idx <= step ? 'bg-[#111111] dark:bg-[#DFFF00]' : 'bg-[#F5F0E8] dark:bg-[#333333]'
              } ${idx < 3 ? 'border-r-[2px] border-[#111111] dark:border-white' : ''}`}
            />
          ))}
        </div>

        <div className="p-5 space-y-4">
          <h3 className="font-display text-xl">{active.title}</h3>
          <p className="text-sm leading-relaxed text-[#111111]/85 dark:text-white/85">
            {active.body}
          </p>
          {active.action}
        </div>

        <div className="p-4 border-t-[3px] border-[#111111] dark:border-white bg-[#F5F0E8] dark:bg-[#181818] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="nb-btn bg-white text-[#111111] font-bold uppercase text-xs px-4 py-2.5"
          >
            {isId ? 'Kembali' : 'Back'}
          </button>

          {step < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="nb-btn bg-[#111111] text-white dark:bg-[#DFFF00] dark:text-[#111111] font-bold uppercase text-xs px-5 py-2.5"
            >
              {isId ? 'Lanjut' : 'Next'}
            </button>
          ) : (
            <button
              type="button"
              disabled={!agreed}
              onClick={() => finish(locStatus === 'granted')}
              className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-5 py-2.5 inline-flex items-center gap-2"
            >
              <Check className="w-4 h-4" strokeWidth={3} />
              {isId ? 'Selesai & Mulai' : 'Finish & Start'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
