"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { resetSimulationData, switchSessionRole } from "@/lib/actions";
import { formatIDRCompact } from "@/lib/format";
import { STAFF_PROFILES } from "@/lib/seed";
import type { StaffProfile, UserRole } from "@/lib/types";
import {
  CloseMarkIcon,
  CollapseRailIcon,
  DualLaneIcon,
  LedgerIcon,
  MenuRailIcon,
  MoonShiftIcon,
  PackagingMark,
  PressBatchIcon,
  ReceivableIcon,
  SealLockIcon,
  SunShiftIcon,
} from "./Icons";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  group: "KAS & B2B" | "PRODUKSI & GUDANG";
  icon: typeof LedgerIcon;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dasbor Misi Kas",
    shortLabel: "Dasbor",
    group: "KAS & B2B",
    icon: LedgerIcon,
  },
  {
    href: "/ar",
    label: "Piutang & Komisi",
    shortLabel: "Piutang",
    group: "KAS & B2B",
    icon: ReceivableIcon,
  },
  {
    href: "/design",
    label: "Kunci Desain Final",
    shortLabel: "Desain",
    group: "PRODUKSI & GUDANG",
    icon: SealLockIcon,
  },
  {
    href: "/production",
    label: "Batch Mesin Cetak",
    shortLabel: "Batch",
    group: "PRODUKSI & GUDANG",
    icon: PressBatchIcon,
  },
  {
    href: "/warehouse",
    label: "Gudang Jalur Ganda",
    shortLabel: "Gudang",
    group: "PRODUKSI & GUDANG",
    icon: DualLaneIcon,
  },
];

export default function AppShell({
  profile,
  currentCash,
  cashTarget,
  overdueOver45,
  children,
}: {
  profile: StaffProfile;
  currentCash: number;
  cashTarget: number;
  overdueOver45: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof document !== "undefined") {
      return document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light";
    }
    return "light";
  });
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileDrawerOpen(false);
        menuTriggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileDrawerOpen]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("kk-theme", next);
    } catch {
      // Storage unavailable
    }
  }

  function handleRoleChange(nextRole: UserRole) {
    startTransition(async () => {
      await switchSessionRole(nextRole);
      const nextProfile = STAFF_PROFILES.find((p) => p.role === nextRole);
      if (nextProfile && !nextProfile.allowedRoutes.includes(pathname)) {
        router.push(nextProfile.defaultRoute);
      } else {
        router.refresh();
      }
      setMobileDrawerOpen(false);
    });
  }

  function handleReset() {
    startTransition(async () => {
      await resetSimulationData();
      router.refresh();
    });
  }

  const cashPct = Math.min(100, Math.round((currentCash / cashTarget) * 100));
  const mobileBottomItems = NAV_ITEMS.filter((item) =>
    profile.allowedRoutes.includes(item.href),
  ).slice(0, 3);

  const grouped: Array<{ title: "KAS & B2B" | "PRODUKSI & GUDANG"; items: NavItem[] }> = [
    { title: "KAS & B2B", items: NAV_ITEMS.filter((i) => i.group === "KAS & B2B") },
    {
      title: "PRODUKSI & GUDANG",
      items: NAV_ITEMS.filter((i) => i.group === "PRODUKSI & GUDANG"),
    },
  ];

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-kraft-bg text-ink">
      {/* Desktop Left Operational Spine */}
      <aside
        aria-label="Navigasi operasional utama"
        className={`hidden lg:flex flex-col shrink-0 border-r-2 border-ink bg-surface sticky top-0 h-dvh transition-[width] duration-150 ${
          collapsed ? "w-20" : "w-68"
        }`}
      >
        <div className="p-3.5 border-b-[1.5px] border-border-sharp flex items-center justify-between gap-2">
          <Link
            href="/"
            className="flex items-center gap-2.5 min-h-11 min-w-0 text-ink"
            aria-label="Kembali ke Gerbang 3D KaryaKemas OS"
          >
            <PackagingMark className="shrink-0" />
            {!collapsed ? (
              <span className="min-w-0">
                <span className="block font-extrabold text-sm leading-tight truncate">
                  KaryaKemas OS
                </span>
                <span className="block text-[11px] text-muted truncate">
                  Gerbang 3D / Ganti Shift
                </span>
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas panel navigasi" : "Ciutkan panel navigasi"}
            className="min-w-11 min-h-11 inline-flex items-center justify-center border border-border-control hover:bg-kraft-recess text-ink shrink-0"
          >
            <CollapseRailIcon width={18} height={18} />
          </button>
        </div>

        {/* Sticky Mini Cash-Rescue Widget (docs/design.md Section 4) */}
        <div className="p-3.5 border-b-[1.5px] border-dashed border-border-control bg-kraft-recess">
          {collapsed ? (
            <Link
              href="/dashboard"
              aria-label={`Progres Misi Kas ${cashPct}% (${formatIDRCompact(currentCash)} dari ${formatIDRCompact(cashTarget)})`}
              className="flex flex-col items-center gap-1 py-1"
            >
              <span className="ledger-num text-xs font-extrabold text-terracotta-ink">
                {cashPct}%
              </span>
              <span className="w-4 h-12 bg-surface border border-ink flex items-end overflow-hidden">
                <span
                  className="w-full bg-terracotta"
                  style={{ height: `${Math.max(8, cashPct)}%` }}
                />
              </span>
            </Link>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-ink">Misi Kas 30 Hari</span>
                <span className="ledger-num font-extrabold text-terracotta-ink">
                  {cashPct}%
                </span>
              </div>
              <p className="ledger-num text-base font-extrabold text-ink leading-none">
                {formatIDRCompact(currentCash)}{" "}
                <span className="text-xs font-semibold text-muted">
                  / {formatIDRCompact(cashTarget)}
                </span>
              </p>
              <div className="h-2.5 w-full bg-surface border border-ink overflow-hidden">
                <div
                  className="h-full bg-terracotta"
                  style={{ width: `${Math.max(4, cashPct)}%` }}
                />
              </div>
              <p className="text-[11px] text-muted">
                Piutang &gt;45h:{" "}
                <span className="ledger-num font-bold text-crimson-alert">
                  {formatIDRCompact(overdueOver45)}
                </span>
              </p>
            </div>
          )}
        </div>

        {/* Grouped Navigation Destinations */}
        <nav aria-label="Modul KaryaKemas OS" className="flex-1 overflow-y-auto p-3 space-y-5">
          {grouped.map((section) => (
            <div key={section.title} className="space-y-1.5">
              {!collapsed ? (
                <p className="px-2 text-[11px] font-bold text-muted">
                  {section.title}
                </p>
              ) : null}
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  const permitted = profile.allowedRoutes.includes(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={`min-h-11 px-2.5 py-2 flex items-center gap-3 text-sm font-bold border transition-colors ${
                          active
                            ? "bg-ink text-kraft-bg border-ink shadow-[2px_2px_0_0_var(--terracotta)]"
                            : "bg-surface text-ink border-transparent hover:border-border-control hover:bg-kraft-recess"
                        } ${collapsed ? "justify-center px-0" : ""}`}
                      >
                        <Icon className="shrink-0" />
                        {!collapsed ? (
                          <span className="flex-1 flex items-center justify-between gap-2 min-w-0">
                            <span className="truncate">{item.label}</span>
                            {!permitted ? (
                              <span className="text-[10px] font-semibold px-1 border border-current opacity-80">
                                Baca
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="sr-only">{item.label}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom Role Indicator */}
        {!collapsed ? (
          <div className="p-3.5 border-t-[1.5px] border-border-sharp bg-kraft-recess space-y-2">
            <label htmlFor="desktop-role-select" className="block text-[11px] font-bold text-muted">
              Peran Shift Aktif ({profile.name})
            </label>
            <select
              id="desktop-role-select"
              value={profile.role}
              disabled={isPending}
              onChange={(e) => handleRoleChange(e.target.value as UserRole)}
              className="spec-input text-xs font-bold"
            >
              {STAFF_PROFILES.map((p) => (
                <option key={p.role} value={p.role}>
                  {p.roleLabel} ({p.teamCount} org)
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Operational Strip */}
        <header className="sticky top-0 z-30 border-b-2 border-ink bg-surface px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-expanded={mobileDrawerOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden min-h-11 px-3 inline-flex items-center gap-1.5 border border-border-control bg-kraft-recess text-ink font-bold text-xs"
            >
              <MenuRailIcon width={18} height={18} />
              <span>Menu</span>
            </button>

            <div className="min-w-0">
              <p className="text-xs font-extrabold text-ink truncate">
                {profile.roleLabel}: {profile.name}
              </p>
              <p className="text-[11px] text-muted truncate">
                Mode Simulasi Data PRD v1.0
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              disabled={isPending}
              className="hidden sm:inline-flex min-h-11 px-3 items-center text-xs font-bold border border-border-control bg-surface text-ink hover:bg-kraft-recess"
            >
              Reset Simulasi
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Aktifkan tema shift siang" : "Aktifkan tema shift malam"}
              className="min-h-11 px-3 inline-flex items-center gap-1.5 text-xs font-bold border border-border-control bg-kraft-recess text-ink hover:bg-surface"
            >
              {theme === "dark" ? (
                <SunShiftIcon width={16} height={16} />
              ) : (
                <MoonShiftIcon width={16} height={16} />
              )}
              <span className="hidden sm:inline">
                {theme === "dark" ? "Siang" : "Malam"}
              </span>
            </button>
          </div>
        </header>

        {/* Page Content (extra bottom padding on mobile so bottom bar never covers content) */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 pb-28 lg:pb-10 max-w-[1400px] w-full mx-auto"
        >
          {children}
        </main>

        <footer className="hidden lg:flex items-center justify-between px-8 py-4 border-t border-border-sharp text-xs text-muted">
          <span>KaryaKemas OS (12 Karyawan Aktif + Pemilik)</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="underline hover:text-ink">
              Gerbang 3D
            </Link>
            <Link href="/approve/kk-spk2603-proof" className="underline hover:text-ink">
              Demo Tautan Klien Publik
            </Link>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation Bar (2-3 primary role destinations, docs/design.md Section 4) */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t-2 border-ink bg-surface px-2 py-1.5 flex items-center justify-around gap-1"
        style={{ paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))" }}
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex-1 min-h-12 px-2 py-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold border ${
                active
                  ? "bg-ink text-kraft-bg border-ink"
                  : "bg-surface text-ink border-transparent"
              }`}
            >
              <Icon width={18} height={18} />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      {/* Mobile Navigation Sheet Drawer */}
      {mobileDrawerOpen ? (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMobileDrawerOpen(false);
              menuTriggerRef.current?.focus();
            }
          }}
        >
          <div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi KaryaKemas OS"
            className="w-80 max-w-[88vw] h-full bg-surface border-r-2 border-ink p-4 flex flex-col gap-4 overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border-sharp">
              <div className="flex items-center gap-2">
                <PackagingMark />
                <span className="font-extrabold text-sm text-ink">KaryaKemas OS</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  menuTriggerRef.current?.focus();
                }}
                aria-label="Tutup menu"
                className="min-w-11 min-h-11 inline-flex items-center justify-center border border-border-control"
              >
                <CloseMarkIcon width={18} height={18} />
              </button>
            </div>

            <div className="p-3 bg-kraft-recess border border-border-control space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span>Misi Kas 30 Hari</span>
                <span className="ledger-num text-terracotta-ink">{cashPct}%</span>
              </div>
              <p className="ledger-num text-sm font-extrabold">
                {formatIDRCompact(currentCash)} / {formatIDRCompact(cashTarget)}
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mobile-role-select" className="block text-xs font-bold text-muted">
                Ganti Peran Shift
              </label>
              <select
                id="mobile-role-select"
                value={profile.role}
                disabled={isPending}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="spec-input text-xs font-bold"
              >
                {STAFF_PROFILES.map((p) => (
                  <option key={p.role} value={p.role}>
                    {p.roleLabel}
                  </option>
                ))}
              </select>
            </div>

            <ul className="space-y-1.5 flex-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileDrawerOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`min-h-11 px-3 flex items-center gap-3 text-sm font-bold border ${
                        active
                          ? "bg-ink text-kraft-bg border-ink"
                          : "bg-surface text-ink border-border-sharp"
                      }`}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="pt-3 border-t border-border-sharp flex flex-col gap-2">
              <Link
                href="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="stamp-btn stamp-btn-surface text-xs"
              >
                Kembali ke Gerbang 3D
              </Link>
              <button
                type="button"
                onClick={handleReset}
                disabled={isPending}
                className="stamp-btn stamp-btn-surface text-xs"
              >
                Reset Data Simulasi PRD
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
