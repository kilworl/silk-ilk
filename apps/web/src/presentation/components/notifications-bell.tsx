'use client';

import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

type NotificationSeverity = 'info' | 'success' | 'warning' | 'error';

interface LiveNotification {
  id: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  category: string | null;
  read: boolean;
  createdAt: string | null;
}

const POLL_INTERVAL_MS = 8_000;

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const readString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

const normalizeSeverity = (raw: unknown): NotificationSeverity => {
  const value = (readString(raw) ?? 'info').toLowerCase();
  if (value === 'error' || value === 'critical' || value === 'danger' || value === 'alta') {
    return 'error';
  }
  if (value === 'warning' || value === 'warn' || value === 'alerta' || value === 'media') {
    return 'warning';
  }
  if (value === 'success' || value === 'ok' || value === 'completado') {
    return 'success';
  }
  return 'info';
};

const normalizeNotification = (raw: Record<string, unknown>, idx: number): LiveNotification => {
  const id = readString(raw.id) ?? readString(raw.notificationId) ?? `notif-${idx}`;
  const title = readString(raw.title) ?? readString(raw.subject) ?? 'Actualización operativa';
  const message =
    readString(raw.message) ?? readString(raw.body) ?? readString(raw.description) ?? '';
  const readBool =
    typeof raw.read === 'boolean'
      ? raw.read
      : typeof raw.isRead === 'boolean'
        ? raw.isRead
        : Boolean(readString(raw.readAt));

  return {
    id,
    title,
    message,
    severity: normalizeSeverity(raw.severity ?? raw.level ?? raw.type),
    category: readString(raw.category) ?? readString(raw.module) ?? null,
    read: readBool,
    createdAt: readString(raw.createdAt) ?? readString(raw.timestamp) ?? null,
  };
};

const normalizeNotificationsPayload = (payload: unknown): LiveNotification[] => {
  if (Array.isArray(payload)) {
    return payload
      .map((item) => asRecord(item))
      .filter((item): item is Record<string, unknown> => item !== null)
      .map(normalizeNotification);
  }
  const obj = asRecord(payload);
  if (!obj) return [];

  const list = obj.notifications ?? obj.items ?? obj.data;
  if (Array.isArray(list)) {
    return list
      .map((item) => asRecord(item))
      .filter((item): item is Record<string, unknown> => item !== null)
      .map(normalizeNotification);
  }
  return [];
};

const formatRelativeTime = (iso: string | null, nowMs: number): string => {
  if (!iso) return 'Reciente';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 15) return 'Ahora';
  if (diffSec < 60) return `Hace ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Hace ${diffHr} h`;
  return new Date(ts).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
};

const SEVERITY_META: Record<
  NotificationSeverity,
  {
    icon: typeof Info;
    iconClass: string;
    bgClass: string;
  }
> = {
  info: {
    icon: Info,
    iconClass: 'text-blue-600',
    bgClass: 'bg-blue-50',
  },
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
    bgClass: 'bg-emerald-50',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-amber-600',
    bgClass: 'bg-amber-50',
  },
  error: {
    icon: ShieldAlert,
    iconClass: 'text-rose-600',
    bgClass: 'bg-rose-50',
  },
};

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
  const [markingAll, setMarkingAll] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const containerRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' });
      if (!response.ok) return;
      const payload = (await response.json().catch(() => null)) as unknown;
      const items = normalizeNotificationsPayload(payload);

      if (!initializedRef.current) {
        items.forEach((item) => seenIdsRef.current.add(item.id));
        initializedRef.current = true;
      } else {
        const freshUnread = items.filter((item) => !item.read && !seenIdsRef.current.has(item.id));
        items.forEach((item) => seenIdsRef.current.add(item.id));

        freshUnread.slice(0, 3).forEach((item) => {
          const opts = item.message ? { description: item.message } : undefined;
          if (item.severity === 'error') {
            toast.error(item.title, opts);
          } else if (item.severity === 'warning') {
            toast.warning(item.title, opts);
          } else if (item.severity === 'success') {
            toast.success(item.title, opts);
          } else {
            toast.info(item.title, opts);
          }
        });
      }

      setNotifications(items);
      setNowMs(Date.now());
    } catch {
      // Silently ignore transient network issues during background polling
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);
    const pollId = window.setInterval(() => {
      void fetchNotifications();
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(pollId);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));

    try {
      const response = await fetch('/api/notifications', { method: 'POST' });
      if (response.ok) {
        toast.success('Notificaciones marcadas como leídas');
      }
    } catch {
      // Keep optimistic state
    } finally {
      setMarkingAll(false);
    }
  };

  const handleMarkOneRead = async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    if (!target || target.read) return;

    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );

    try {
      await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
    } catch {
      // Keep optimistic state
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setNowMs(Date.now());
        }}
        aria-label={unreadCount > 0 ? `Notificaciones (${unreadCount} sin leer)` : 'Notificaciones'}
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 md:h-10 md:w-10"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Centro de notificaciones"
          className="fixed inset-x-4 top-16 z-50 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/15 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">Notificaciones</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                  {unreadCount} nuevas
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                Marcar todo leído
              </button>
            )}
          </div>

          <div className="max-h-[70vh] overflow-y-auto divide-y divide-slate-100 sm:max-h-96">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Sparkles className="h-5 w-5" aria-hidden />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">Todo al día</p>
                <p className="mt-1 text-xs text-slate-500">
                  Aquí verás alertas en vivo de despachos GPS, entregas, alquileres y FEFO.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const meta = SEVERITY_META[item.severity];
                const Icon = meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleMarkOneRead(item.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      item.read ? 'opacity-70' : 'bg-blue-50/25'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.bgClass} ${meta.iconClass}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                        <span className="shrink-0 text-[10.5px] text-slate-400">
                          {formatRelativeTime(item.createdAt, nowMs)}
                        </span>
                      </div>
                      {item.message && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.message}</p>
                      )}
                      {!item.read && (
                        <span className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-blue-600">
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-600" aria-hidden />
                          Sin leer
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
