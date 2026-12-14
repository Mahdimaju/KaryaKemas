"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AlertGateIcon, CheckStampIcon, CloseMarkIcon } from "./Icons";

export type StampTone = "neutral" | "safe" | "warn" | "danger";

const toneStyles: Record<StampTone, { cls: string; mark: string }> = {
  neutral: {
    cls: "bg-kraft-recess text-ink border-border-control",
    mark: "■",
  },
  safe: {
    cls: "bg-emerald-soft text-emerald-safe border-emerald-safe",
    mark: "✓",
  },
  warn: {
    cls: "bg-terracotta-soft text-terracotta-ink border-terracotta-ink",
    mark: "▲",
  },
  danger: {
    cls: "bg-crimson-soft text-crimson-alert border-crimson-alert",
    mark: "✕",
  },
};

export function StatusStamp({
  tone,
  children,
}: {
  tone: StampTone;
  children: ReactNode;
}) {
  const { cls, mark } = toneStyles[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-bold border rounded-[2px] leading-tight whitespace-nowrap ${cls}`}
    >
      <span aria-hidden="true" className="text-[11px]">
        {mark}
      </span>
      <span>{children}</span>
    </span>
  );
}

export function HardGateBanner({
  title,
  description,
  code,
  action,
}: {
  title: string;
  description: string;
  code?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="die-sheet-strong bg-crimson-soft border-crimson-alert p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <AlertGateIcon className="shrink-0 text-crimson-alert mt-0.5" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-extrabold text-sm text-crimson-alert">{title}</p>
            {code ? (
              <span className="ledger-num text-xs font-bold px-1.5 py-0.5 bg-surface text-crimson-alert border border-crimson-alert">
                {code}
              </span>
            ) : null}
          </div>
          <p className="text-sm text-ink">{description}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function FeedbackNotice({
  ok,
  message,
  warning,
  onDismiss,
}: {
  ok: boolean;
  message: string;
  warning?: string;
  onDismiss?: () => void;
}) {
  return (
    <div
      role={ok ? "status" : "alert"}
      aria-live={ok ? "polite" : "assertive"}
      className={`die-sheet p-3.5 flex items-start justify-between gap-3 ${
        ok
          ? "bg-emerald-soft border-emerald-safe"
          : "bg-crimson-soft border-crimson-alert"
      }`}
    >
      <div className="flex items-start gap-2.5">
        {ok ? (
          <CheckStampIcon className="shrink-0 text-emerald-safe mt-0.5" />
        ) : (
          <AlertGateIcon className="shrink-0 text-crimson-alert mt-0.5" />
        )}
        <div className="space-y-1 text-sm">
          <p className={ok ? "font-bold text-emerald-safe" : "font-bold text-crimson-alert"}>
            {message}
          </p>
          {warning ? (
            <p className="font-semibold text-terracotta-ink">{warning}</p>
          ) : null}
        </div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pemberitahuan"
          className="min-w-11 min-h-11 inline-flex items-center justify-center text-ink hover:bg-surface border border-transparent hover:border-border-control"
        >
          <CloseMarkIcon width={16} height={16} />
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  cause,
  action,
}: {
  title: string;
  cause: string;
  action?: ReactNode;
}) {
  return (
    <div className="die-sheet p-6 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-kraft-recess">
      <div className="space-y-1">
        <p className="font-bold text-base text-ink">{title}</p>
        <p className="text-sm text-muted max-w-xl">{cause}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function LoadingSheet({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="die-sheet p-6 space-y-4"
    >
      <p className="text-sm font-bold text-ink">{label}</p>
      <div className="space-y-2.5" aria-hidden="true">
        <div className="h-5 w-2/3 bg-kraft-recess border border-border-sharp" />
        <div className="h-12 w-full bg-kraft-recess border border-border-sharp" />
        <div className="h-12 w-5/6 bg-kraft-recess border border-border-sharp" />
      </div>
    </div>
  );
}

export function ErrorState({
  title,
  detail,
  onRetry,
}: {
  title: string;
  detail: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="die-sheet-strong bg-crimson-soft border-crimson-alert p-5 space-y-3">
      <div className="flex items-center gap-2 text-crimson-alert">
        <AlertGateIcon />
        <h2 className="font-extrabold text-base">{title}</h2>
      </div>
      <p className="text-sm text-ink">{detail}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="stamp-btn stamp-btn-surface">
          Muat ulang data
        </button>
      ) : null}
    </div>
  );
}

export function SheetDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;

    const focusables = panel?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusables?.[0]?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const items = panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      prevActive?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-dialog-title"
        className="die-sheet-strong w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-6 bg-surface space-y-4"
      >
        <div className="flex items-start justify-between gap-3 pb-3 perforation-x border-t-0 border-b-[1.5px] border-dashed border-border-control">
          <div>
            <h2 id="sheet-dialog-title" className="text-lg font-extrabold text-ink">
              {title}
            </h2>
            {subtitle ? <p className="text-sm text-muted mt-0.5">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-w-11 min-h-11 inline-flex items-center justify-center border border-border-control text-ink hover:bg-kraft-recess"
          >
            <CloseMarkIcon width={18} height={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
