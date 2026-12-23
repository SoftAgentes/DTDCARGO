"use client";

/**
 * NotificationBell · campanita in-app del Studio (SDD-0036 Fase 5).
 *
 * Lee el outbox `bug_notifications` del user (RLS lo scopea a auth.uid()),
 * muestra un badge de no-leídos y un dropdown con las últimas notifs. La
 * data inicial la trae el layout (server); `useRealtimeTable` la mantiene
 * viva vía Supabase Realtime (la tabla está en la publicación).
 *
 * Marcar leído: al abrir el dropdown se marca todo lo no-leído
 * (`markBugNotificationsReadAction`). Optimista via `locallyRead` para que
 * el badge baje al instante; el UPDATE de realtime reconcilia `read_at`.
 */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Icon } from "../../_components/icons";
import { useRealtimeTable } from "@/lib/studio/hooks/use-realtime-table";
import { useT, useLocale } from "@/lib/i18n";
import { markBugNotificationsReadAction } from "../bugs/actions";
import { createClient } from "@/lib/db/client";
import type { BugNotification } from "@/lib/studio/bug-types";

interface NotificationBellProps {
  userId: string;
  initial: BugNotification[];
}

function payloadStr(
  payload: Record<string, unknown>,
  key: string,
): string | null {
  const v = payload?.[key];
  return typeof v === "string" && v.length > 0 ? v : null;
}

/**
 * Beep sutil de notificación (WebAudio, ~0.2s, volumen bajo). Sin asset:
 * un oscilador seno con envolvente rápida. Best-effort: si el navegador
 * bloquea el AudioContext (sin gesture del usuario aún) o no lo soporta,
 * queda en silencio sin romper nada.
 */
function playNotifSound(): void {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
    osc.onended = () => void ctx.close();
  } catch {
    // WebAudio no disponible / bloqueado → silencio.
  }
}

/** Tiempo relativo compacto según locale (es-VE / zh-CN) vía Intl. */
function relativeTime(iso: string, locale: string): string {
  const diffSec = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  return rtf.format(Math.round(diffSec / 86400), "day");
}

export function NotificationBell({ userId, initial }: NotificationBellProps) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [locallyRead, setLocallyRead] = useState<Set<string>>(new Set());
  // Sonido: conservador (default OFF) — solo suena si el user tiene fila de
  // prefs con sound_enabled=true. Sin fila = sin beep (no sorprende a todos).
  const [soundEnabled, setSoundEnabled] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [caja, setCaja] = useState<{
    top: number;
    right: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const focoAlAbrir = useRef(false);

  const { data } = useRealtimeTable<BugNotification>({
    table: "bug_notifications",
    filter: `user_id=eq.${userId}`,
    initial,
  });

  // Newest first (defensivo, independiente del orden que devuelva el hook).
  const items = useMemo(
    () =>
      [...data].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    [data],
  );

  const unreadCount = useMemo(
    () => items.filter((n) => !n.read_at && !locallyRead.has(n.id)).length,
    [items, locallyRead],
  );

  // El panel se monta en un portal con posición fija: mide el botón y se
  // mantiene completo dentro del viewport en móvil/tablet sin tapar la campana.
  useLayoutEffect(() => {
    if (!open) return;
    const medir = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(340, Math.max(240, vw - 16));
      const alignRight = vw - rect.right;
      const maxRight = Math.max(8, vw - width - 8);
      const right = Math.min(Math.max(8, alignRight), maxRight);
      const top = Math.min(Math.max(8, rect.bottom + 8), Math.max(8, vh - 168));
      const maxHeight = Math.max(160, Math.min(440, vh - top - 8));
      setCaja({ top, right, width, maxHeight });
    };
    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      focoAlAbrir.current = false;
      return;
    }
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Al abrir, el foco entra al panel (primer control o el contenedor).
  useEffect(() => {
    if (!open || !caja || focoAlAbrir.current) return;
    focoAlAbrir.current = true;
    const panel = panelRef.current;
    if (!panel) return;
    const primero = panel.querySelector<HTMLElement>(
      'button:not([disabled]), a[href]',
    );
    (primero ?? panel).focus();
  }, [open, caja]);

  // Cargar el pref de sonido (conservador: sin fila → off).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await supabase
          .from("user_notification_prefs")
          .select("sound_enabled")
          .eq("user_id", user.id)
          .maybeSingle<{ sound_enabled: boolean }>();
        if (active && data?.sound_enabled === true) setSoundEnabled(true);
      } catch {
        // best-effort: sin sonido si falla la lectura.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Beep al LLEGAR una notif nueva por realtime — NO en el snapshot inicial
  // ni al marcar leído. Detecta ids nuevos no-leídos contra lo ya conocido.
  const knownIds = useRef<Set<string>>(new Set());
  const soundArmed = useRef(false);
  useEffect(() => {
    const ids = new Set(items.map((n) => n.id));
    if (!soundArmed.current) {
      knownIds.current = ids;
      soundArmed.current = true;
      return;
    }
    const hasNewUnread = items.some(
      (n) => !knownIds.current.has(n.id) && !n.read_at,
    );
    knownIds.current = ids;
    if (hasNewUnread && soundEnabled) playNotifSound();
  }, [items, soundEnabled]);

  const markAllRead = () => {
    const unreadIds = items
      .filter((n) => !n.read_at && !locallyRead.has(n.id))
      .map((n) => n.id);
    if (unreadIds.length === 0) return;
    setLocallyRead((prev) => {
      const next = new Set(prev);
      unreadIds.forEach((id) => next.add(id));
      return next;
    });
    // Best-effort: el UPDATE de realtime reconcilia read_at en `data`.
    void markBugNotificationsReadAction(unreadIds);
  };

  const markOneRead = (id: string) => {
    if (locallyRead.has(id)) return;
    setLocallyRead((prev) => new Set(prev).add(id));
    void markBugNotificationsReadAction([id]);
  };

  // NO marcamos al abrir a propósito: así el resaltado de no-leídas es visible
  // mientras el panel está abierto y el botón "marcar todas" queda alcanzable.
  // Se marca por-ítem al hacer click, o todas con el botón.
  const handleToggle = () => setOpen((v) => !v);

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        title={t("chrome.topbar.notifications")}
        aria-label={
          unreadCount > 0
            ? `${t("chrome.topbar.notifications")} · ${t(
                "chrome.notifications.unread_aria",
                { count: unreadCount },
              )}`
            : t("chrome.topbar.notifications")
        }
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="studio-icono-btn"
        style={{ position: "relative" }}
      >
        {Icon.bell(16)}
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="studio-contador-icono"
            data-tono="peligro"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open &&
        caja &&
        typeof document !== "undefined" &&
        createPortal(
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-label={t("chrome.notifications.title")}
          tabIndex={-1}
          style={{
            position: "fixed",
            top: caja.top,
            right: caja.right,
            width: caja.width,
            maxWidth: "calc(100vw - 16px)",
            maxHeight: caja.maxHeight,
            display: "flex",
            flexDirection: "column",
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            boxShadow: "var(--shadow-lg)",
            zIndex: 70,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              borderBottom: "1px solid var(--border)",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                font: "800 13px/1 var(--f-display)",
                color: "var(--ink)",
              }}
            >
              {t("chrome.notifications.title")}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                style={{
                  font: "600 11px/1 var(--f-sans)",
                  color: "var(--ink-soft)",
                  background: "transparent",
                  cursor: "pointer",
                  padding: "3px 6px",
                  borderRadius: "var(--r-sm)",
                }}
              >
                {t("chrome.notifications.mark_all_read")}
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div
              style={{
                padding: "28px 16px",
                textAlign: "center",
                font: "500 12.5px/1.4 var(--f-sans)",
                color: "var(--ink-soft)",
              }}
            >
              {t("chrome.notifications.empty")}
            </div>
          ) : (
            <div style={{ overflowY: "auto" }}>
              {items.map((n) => {
                const label =
                  payloadStr(n.payload, "label") ?? n.type;
                const folio = payloadStr(n.payload, "folio");
                const excerpt = payloadStr(n.payload, "excerpt");
                const url = payloadStr(n.payload, "url") ?? "/studio/bugs";
                const unread = !n.read_at && !locallyRead.has(n.id);
                return (
                  <Link
                    key={n.id}
                    href={url}
                    onClick={() => {
                      markOneRead(n.id);
                      setOpen(false);
                    }}
                    style={{
                      display: "block",
                      padding: "10px 14px",
                      borderBottom: "1px solid var(--border)",
                      background: unread ? "var(--bg-elevated)" : "transparent",
                      textDecoration: "none",
                      transition: "background var(--dur-fast) var(--ease)",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "var(--bg-elevated)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = unread
                        ? "var(--bg-elevated)"
                        : "transparent";
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 6,
                      }}
                    >
                      {unread && (
                        <span
                          aria-hidden="true"
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: "50%",
                            background: "var(--danger)",
                            flexShrink: 0,
                            transform: "translateY(-1px)",
                          }}
                        />
                      )}
                      <span
                        style={{
                          flex: 1,
                          font: `${unread ? 700 : 500} 12.5px/1.35 var(--f-sans)`,
                          color: "var(--ink)",
                        }}
                      >
                        {label}
                      </span>
                    </div>
                    {excerpt && (
                      <div
                        style={{
                          marginTop: 2,
                          font: "500 11.5px/1.4 var(--f-sans)",
                          color: "var(--ink-soft)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {excerpt}
                      </div>
                    )}
                    <div
                      style={{
                        marginTop: 3,
                        display: "flex",
                        gap: 8,
                        font: "600 10.5px/1 var(--f-mono)",
                        color: "var(--ink-soft)",
                      }}
                    >
                      {folio && <span>{folio}</span>}
                      <span>{relativeTime(n.created_at, locale)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
