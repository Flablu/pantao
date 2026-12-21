import { useState } from 'react';
import {
  Battery,
  Check,
  Copy,
  KeyRound,
  Lock,
  MapPin,
  ShieldAlert,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AppLanguage,
  InvitationRecord,
  LocationGrantRecord,
  SharedDeviceRecord,
} from '../../types/pantau';
import { formatCoord, formatRelativeTime } from '../../lib/gpsMath';

interface RecipientsScreenProps {
  language: AppLanguage;
  user: User | null;
  grants: LocationGrantRecord[];
  invitations: InvitationRecord[];
  sharedDevices: SharedDeviceRecord[];
  onOpenAuth: () => void;
  onCreateInvite: (email: string, label: string, expiresHours: number) => Promise<InvitationRecord | null>;
  onRevokeInvite: (code: string) => Promise<void>;
  onAcceptInvite: (code: string) => Promise<void>;
  onToggleGrant: (recipientUid: string, enabled: boolean) => Promise<void>;
  onDeleteGrant: (recipientUid: string) => Promise<void>;
  onLeaveShared: (deviceId: string) => Promise<void>;
  onViewSharedOnMap: (deviceId: string) => void;
}

export function RecipientsScreen({
  language,
  user,
  grants,
  invitations,
  sharedDevices,
  onOpenAuth,
  onCreateInvite,
  onRevokeInvite,
  onAcceptInvite,
  onToggleGrant,
  onDeleteGrant,
  onLeaveShared,
  onViewSharedOnMap,
}: RecipientsScreenProps) {
  const isId = language === 'id';
  const [tab, setTab] = useState<'outgoing' | 'incoming'>('outgoing');
  const [email, setEmail] = useState('');
  const [label, setLabel] = useState('');
  const [expiresHours, setExpiresHours] = useState(24);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="nb-card bg-white dark:bg-[#202020] p-8 max-w-xl mx-auto text-center space-y-4">
        <div className="w-16 h-16 mx-auto bg-[#A78BFA] border-[3px] border-[#111111] flex items-center justify-center shadow-[4px_4px_0px_#111111]">
          <Lock className="w-8 h-8 text-[#111111]" strokeWidth={2.5} />
        </div>
        <h2 className="font-display text-2xl uppercase">
          {isId ? 'Autentikasi Diperlukan' : 'Authentication Required'}
        </h2>
        <p className="text-sm leading-relaxed opacity-85">
          {isId
            ? 'Demi keamanan privasi Anda, Pantau tidak pernah menyediakan tautan lokasi publik. Masuk dengan akun Google untuk mengelola penerima resmi, undangan privat, dan memantau perangkat lain.'
            : 'For your privacy, Pantau never exposes public location links. Sign in with Google to manage authorized recipients, private invitations, and monitor shared devices.'}
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-sm px-6 py-3"
        >
          {isId ? 'Masuk dengan Google' : 'Sign In with Google'}
        </button>
      </div>
    );
  }

  const activeGrantsCount = grants.filter(
    (g) => g.enabled && g.status === 'ACTIVE' && (g.expiresAt === 0 || g.expiresAt > Date.now())
  ).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await onCreateInvite(email, label, expiresHours);
      if (created) {
        setEmail('');
        setLabel('');
        setFeedback({
          type: 'ok',
          msg: isId
            ? `Undangan privat dibuat: ${created.code}`
            : `Private invite created: ${created.code}`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await onAcceptInvite(inviteCodeInput);
      setInviteCodeInput('');
      setFeedback({
        type: 'ok',
        msg: isId ? 'Perangkat berhasil ditambahkan ke daftar pantau!' : 'Device added to monitoring!',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-5">
      {/* Privacy Banner */}
      <div className="nb-card bg-[#DFFF00] text-[#111111] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-6 h-6 shrink-0" strokeWidth={2.5} />
          <div>
            <p className="font-display text-sm uppercase">
              {isId
                ? `${activeGrantsCount} AKUN MEMILIKI AKSES LOKASI ANDA`
                : `${activeGrantsCount} ACCOUNTS CAN VIEW YOUR LOCATION`}
            </p>
            <p className="font-mono text-xs">
              {isId
                ? 'Hanya penerima terverifikasi dengan izin aktif yang dapat membaca koordinat live Anda.'
                : 'Only verified recipients with an active grant can read your live coordinates.'}
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setTab('outgoing')}
          className={`nb-btn font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-2 ${
            tab === 'outgoing' ? 'bg-[#111111] text-[#DFFF00]' : 'bg-white text-[#111111]'
          }`}
        >
          <Users className="w-4 h-4" strokeWidth={2.5} />
          {isId ? `Penerima Akses (${grants.length})` : `Recipients (${grants.length})`}
        </button>
        <button
          type="button"
          onClick={() => setTab('incoming')}
          className={`nb-btn font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-2 ${
            tab === 'incoming' ? 'bg-[#111111] text-[#DFFF00]' : 'bg-white text-[#111111]'
          }`}
        >
          <Smartphone className="w-4 h-4" strokeWidth={2.5} />
          {isId
            ? `Perangkat Dibagikan (${sharedDevices.length})`
            : `Shared Devices (${sharedDevices.length})`}
        </button>
      </div>

      {feedback && (
        <div
          className={`nb-card-sm p-3 font-mono text-xs font-bold ${
            feedback.type === 'ok' ? 'bg-[#DFFF00] text-[#111111]' : 'bg-[#FF5A36] text-[#111111]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {tab === 'outgoing' ? (
        <div className="space-y-5">
          {/* Invite Form */}
          <form onSubmit={handleCreate} className="nb-card bg-white dark:bg-[#202020] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5" strokeWidth={2.5} />
              <h3 className="font-display text-lg uppercase">
                {isId ? 'Buat Undangan Privat' : 'Create Private Invitation'}
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase mb-1">
                  {isId ? 'Email Penerima (Google)' : 'Recipient Email (Google)'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="nb-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase mb-1">
                  {isId ? 'Label / Hubungan' : 'Label / Role'}
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={isId ? 'Mis. Keluarga, Tim' : 'e.g. Family, Team'}
                  className="nb-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase mb-1">
                  {isId ? 'Masa Berlaku' : 'Expiration'}
                </label>
                <select
                  value={expiresHours}
                  onChange={(e) => setExpiresHours(Number(e.target.value))}
                  className="nb-input w-full px-3 py-2 text-sm font-mono"
                >
                  <option value={1}>{isId ? '1 Jam' : '1 Hour'}</option>
                  <option value={24}>{isId ? '24 Jam' : '24 Hours'}</option>
                  <option value={168}>{isId ? '7 Hari' : '7 Days'}</option>
                  <option value={720}>{isId ? '30 Hari' : '30 Days'}</option>
                  <option value={0}>{isId ? 'Tanpa Batas' : 'No Expiration'}</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-5 py-3 inline-flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" strokeWidth={2.5} />
              {submitting
                ? isId
                  ? 'Membuat...'
                  : 'Creating...'
                : isId
                  ? 'Buat Kode Undangan'
                  : 'Generate Invite Code'}
            </button>
          </form>

          {/* Active Authorized Recipients */}
          <section className="nb-card bg-white dark:bg-[#202020] overflow-hidden">
            <div className="p-4 border-b-[3px] border-[#111111] dark:border-white">
              <h3 className="font-display text-base uppercase">
                {isId ? 'Penerima Terotorisasi' : 'Authorized Recipients'}
              </h3>
            </div>
            {grants.length === 0 ? (
              <p className="p-6 text-xs font-mono opacity-75 text-center">
                {isId
                  ? 'Belum ada penerima yang aktif memantau lokasi Anda.'
                  : 'No recipients currently have access to your location.'}
              </p>
            ) : (
              <div className="divide-y-[2px] divide-[#111111] dark:divide-white/30">
                {grants.map((g) => {
                  const expired = g.expiresAt > 0 && g.expiresAt < Date.now();
                  return (
                    <div
                      key={g.recipientUid}
                      className="p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-bold text-sm truncate">
                          {g.recipientName || g.recipientEmail}{' '}
                          {g.label && (
                            <span className="font-mono text-xs opacity-65">· {g.label}</span>
                          )}
                        </p>
                        <p className="font-mono text-xs opacity-75 truncate">{g.recipientEmail}</p>
                        <p className="font-mono text-[11px] uppercase">
                          {expired
                            ? isId
                              ? 'KEDALUWARSA'
                              : 'EXPIRED'
                            : g.enabled && g.status === 'ACTIVE'
                              ? isId
                                ? 'AKTIF'
                                : 'ACTIVE'
                              : isId
                                ? 'DINONAKTIFKAN'
                                : 'DISABLED'}{' '}
                          ·{' '}
                          {g.expiresAt === 0
                            ? isId
                              ? 'Tanpa batas'
                              : 'No expiry'
                            : new Date(g.expiresAt).toLocaleString(isId ? 'id-ID' : 'en-US')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleGrant(g.recipientUid, !g.enabled)}
                          className={`nb-btn text-xs font-bold uppercase px-3 py-2 ${
                            g.enabled ? 'bg-[#A78BFA] text-[#111111]' : 'bg-[#DFFF00] text-[#111111]'
                          }`}
                        >
                          {g.enabled ? (isId ? 'Nonaktifkan' : 'Pause') : isId ? 'Aktifkan' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGrant(g.recipientUid)}
                          className="nb-btn bg-[#FF5A36] text-[#111111] text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={2.5} />
                          {isId ? 'Cabut' : 'Revoke'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pending / Past Invitations */}
          <section className="nb-card bg-white dark:bg-[#202020] overflow-hidden">
            <div className="p-4 border-b-[3px] border-[#111111] dark:border-white">
              <h3 className="font-display text-base uppercase">
                {isId ? 'Daftar Undangan Privat' : 'Private Invitations'}
              </h3>
            </div>
            {invitations.length === 0 ? (
              <p className="p-6 text-xs font-mono opacity-75 text-center">
                {isId ? 'Belum ada undangan yang dibuat.' : 'No invitations created yet.'}
              </p>
            ) : (
              <div className="divide-y-[2px] divide-[#111111] dark:divide-white/30">
                {invitations.map((inv) => (
                  <div
                    key={inv.code}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-sm bg-[#F5F0E8] dark:bg-[#111111] border-[2px] border-[#111111] dark:border-white px-2 py-0.5">
                          {inv.code}
                        </span>
                        <span
                          className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 border-[2px] border-[#111111] ${
                            inv.status === 'PENDING'
                              ? 'bg-[#DFFF00] text-[#111111]'
                              : inv.status === 'ACCEPTED'
                                ? 'bg-[#A78BFA] text-[#111111]'
                                : 'bg-[#FF5A36] text-[#111111]'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </div>
                      <p className="font-mono text-xs opacity-75">
                        {inv.invitedEmail} {inv.label ? `· ${inv.label}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {inv.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => copyCode(inv.code)}
                            className="nb-btn bg-white text-[#111111] text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1"
                          >
                            {copiedCode === inv.code ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedCode === inv.code ? (isId ? 'Disalin' : 'Copied') : isId ? 'Salin' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRevokeInvite(inv.code)}
                            className="nb-btn bg-[#FF5A36] text-[#111111] text-xs font-bold uppercase px-3 py-2"
                          >
                            {isId ? 'Batalkan' : 'Revoke'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Accept Invitation Form */}
          <form onSubmit={handleAccept} className="nb-card bg-white dark:bg-[#202020] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5" strokeWidth={2.5} />
              <h3 className="font-display text-lg uppercase">
                {isId ? 'Terima Kode Undangan' : 'Accept Invitation Code'}
              </h3>
            </div>
            <p className="font-mono text-xs opacity-75">
              {isId
                ? `Masukkan kode undangan privat yang ditujukan ke email ${user.email}.`
                : `Enter a private invitation code issued to ${user.email}.`}
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                placeholder="PNT-XXXX-XXXX"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                className="nb-input flex-1 px-3 py-2.5 font-mono text-sm uppercase font-bold"
              />
              <button
                type="submit"
                disabled={submitting}
                className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-5 py-3 whitespace-nowrap"
              >
                {isId ? 'Terima Akses' : 'Accept Access'}
              </button>
            </div>
          </form>

          {/* Authorized Shared Devices Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sharedDevices.length === 0 ? (
              <div className="md:col-span-2 nb-card bg-white dark:bg-[#202020] p-8 text-center space-y-2">
                <p className="font-display text-base uppercase">
                  {isId ? 'Belum Ada Perangkat Dibagikan' : 'No Shared Devices Yet'}
                </p>
                <p className="text-xs font-mono opacity-75">
                  {isId
                    ? 'Saat pemilik perangkat lain mengundang email Anda, perangkat tersebut akan tampil di sini.'
                    : 'Once another device owner invites your email, their authorized device will appear here.'}
                </p>
              </div>
            ) : (
              sharedDevices.map((dev) => (
                <div key={dev.deviceId} className="nb-card bg-white dark:bg-[#202020] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-base uppercase">{dev.deviceName}</h4>
                      <p className="font-mono text-xs opacity-75">{dev.ownerDisplayName}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 border-[2px] border-[#111111] font-mono text-[10px] font-bold uppercase ${
                        dev.status === 'ACTIVE'
                          ? 'bg-[#DFFF00] text-[#111111]'
                          : dev.status === 'PAUSED'
                            ? 'bg-[#A78BFA] text-[#111111]'
                            : 'bg-[#FF5A36] text-[#111111]'
                      }`}
                    >
                      {dev.status || 'OFFLINE'}
                    </span>
                  </div>

                  {dev.accessError ? (
                    <p className="text-xs font-mono bg-[#FF5A36] text-[#111111] border-[2px] border-[#111111] p-2 font-bold">
                      {dev.accessError}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs bg-[#F5F0E8] dark:bg-[#111111] border-[2px] border-[#111111] dark:border-white p-2.5">
                      <div>
                        <span className="opacity-65 block text-[10px] uppercase">Koordinat</span>
                        <span className="font-bold tabular-nums">
                          {dev.hasFix ? `${formatCoord(dev.lat, 4)}, ${formatCoord(dev.lng, 4)}` : '--'}
                        </span>
                      </div>
                      <div>
                        <span className="opacity-65 block text-[10px] uppercase">
                          {isId ? 'Sinkronisasi' : 'Last Sync'}
                        </span>
                        <span className="font-bold tabular-nums">
                          {formatRelativeTime(dev.lastUpdateAt, language)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Battery className="w-3.5 h-3.5" />
                        <span>{dev.battery !== undefined ? `${Math.round(dev.battery)}%` : '--'}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={Boolean(dev.accessError)}
                      onClick={() => onViewSharedOnMap(dev.deviceId)}
                      className="nb-btn flex-1 bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs py-2 inline-flex items-center justify-center gap-1.5"
                    >
                      <MapPin className="w-3.5 h-3.5" strokeWidth={2.5} />
                      {isId ? 'Lihat di Peta' : 'Open Map'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onLeaveShared(dev.deviceId)}
                      className="nb-btn bg-[#FF5A36] text-[#111111] font-bold uppercase text-xs px-3 py-2"
                    >
                      {isId ? 'Hapus' : 'Remove'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
