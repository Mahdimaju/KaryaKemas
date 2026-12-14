"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { switchSessionRole } from "@/lib/actions";
import { formatIDRCompact } from "@/lib/format";
import { STAFF_PROFILES } from "@/lib/seed";
import type { UserRole } from "@/lib/types";
import { MoonShiftIcon, PackagingMark, SunShiftIcon } from "./Icons";
import { LoadingSheet } from "./StateViews";

const PackagingStage3D = dynamic(() => import("./PackagingStage3D"), {
  ssr: false,
  loading: () => <LoadingSheet label="Menyiapkan kanvas 3D kemasan KaryaKemas..." />,
});

export default function EntryClient({
  currentCash,
  cashTarget,
  overdueOver45,
  blockedCount,
  sampleApprovalToken,
}: {
  currentCash: number;
  cashTarget: number;
  overdueOver45: number;
  blockedCount: number;
  sampleApprovalToken: string;
}) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<UserRole>("OWNER");
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof document !== "undefined") {
      return document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light";
    }
    return "light";
  });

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

  function handleEnter(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const targetProfile =
      STAFF_PROFILES.find((p) => p.role === selectedRole) ?? STAFF_PROFILES[0];

    startTransition(async () => {
      const res = await switchSessionRole(selectedRole);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.push(targetProfile.defaultRoute);
    });
  }

  const cashPct = Math.min(100, Math.round((currentCash / cashTarget) * 100));

  return (
    <div className="min-h-dvh flex flex-col bg-kraft-bg">
      <header className="border-b-2 border-ink bg-surface px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <PackagingMark />
          <div>
            <p className="font-extrabold text-base tracking-tight text-ink leading-none">
              KaryaKemas OS
            </p>
            <p className="text-xs text-muted mt-0.5">
              Kendali Kas, Piutang B2B, Batch & Gudang (Simulasi PRD v1.0)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Aktifkan tema shift siang" : "Aktifkan tema shift malam"}
          className="min-h-11 px-3 inline-flex items-center gap-2 text-xs font-bold border border-border-control bg-kraft-recess text-ink hover:bg-surface"
        >
          {theme === "dark" ? <SunShiftIcon width={16} height={16} /> : <MoonShiftIcon width={16} height={16} />}
          <span>{theme === "dark" ? "Shift Siang" : "Shift Malam"}</span>
        </button>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left: Interactive 3D Packaging Inspection Stage */}
        <section
          aria-label="Inspeksi kemasan 3D KaryaKemas"
          className="lg:col-span-7 border-b-2 lg:border-b-0 lg:border-r-2 border-ink flex flex-col"
        >
          <PackagingStage3D />
        </section>

        {/* Right: Shift Access Manifest (Role Sign-in + Live Cash Context) */}
        <section
          aria-label="Akses shift internal KaryaKemas"
          className="lg:col-span-5 p-5 sm:p-7 lg:p-8 flex flex-col justify-between gap-6 bg-kraft-bg"
        >
          <div className="space-y-6">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink leading-tight">
                Selamatkan kas Rp135 juta dalam 30 hari tanpa utang baru.
              </h1>
              <p className="text-sm text-muted leading-relaxed">
                Pilih peran operasional di bawah untuk membuka modul kerja yang sesuai dengan struktur 12 karyawan aktif dan pemilik KaryaKemas Supply.
              </p>
            </div>

            {/* Live operational pulse from store */}
            <div className="die-sheet p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-muted">
                  Misi Kas 30 Hari (Data Simulasi PRD)
                </span>
                <span className="ledger-num text-sm font-extrabold text-terracotta-ink">
                  {formatIDRCompact(currentCash)} / {formatIDRCompact(cashTarget)} ({cashPct}%)
                </span>
              </div>
              <div
                className="h-3 w-full bg-kraft-recess border border-ink overflow-hidden"
                role="progressbar"
                aria-valuenow={cashPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progres Misi Kas 30 Hari"
              >
                <div
                  className="h-full bg-terracotta transition-all duration-300"
                  style={{ width: `${Math.max(4, cashPct)}%` }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-muted pt-1">
                <span>
                  Piutang &gt;45 hari:{" "}
                  <strong className="ledger-num text-crimson-alert">
                    {formatIDRCompact(overdueOver45)}
                  </strong>
                </span>
                <span>
                  Akun terblokir:{" "}
                  <strong className="ledger-num text-ink">{blockedCount} klien</strong>
                </span>
              </div>
            </div>

            {/* Role selection form */}
            <form onSubmit={handleEnter} className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-xs font-extrabold text-ink pb-1">
                  Pilih Peran Shift Aktif (6 Peran / 12 Karyawan + Pemilik)
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STAFF_PROFILES.map((profile) => {
                    const checked = selectedRole === profile.role;
                    return (
                      <label
                        key={profile.role}
                        className={`p-3 border-[1.5px] rounded-[2px] flex flex-col gap-1 transition-colors ${
                          checked
                            ? "border-ink bg-surface shadow-[3px_3px_0_0_var(--stamp-shadow)]"
                            : "border-border-control bg-kraft-recess hover:bg-surface"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 font-bold text-sm text-ink">
                            <input
                              type="radio"
                              name="role"
                              value={profile.role}
                              checked={checked}
                              onChange={() => setSelectedRole(profile.role)}
                              className="w-4 h-4 accent-terracotta-ink"
                            />
                            {profile.roleLabel}
                          </span>
                          <span className="ledger-num text-xs font-bold text-muted">
                            {profile.teamCount} org
                          </span>
                        </span>
                        <span className="text-xs text-muted pl-6 leading-snug">
                          {profile.summary}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {errorMsg ? (
                <p role="alert" className="text-sm font-bold text-crimson-alert">
                  {errorMsg}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isPending}
                className="stamp-btn stamp-btn-terracotta w-full text-sm"
              >
                {isPending
                  ? "Membuka ruang kerja..."
                  : `Masuk sebagai ${
                      STAFF_PROFILES.find((p) => p.role === selectedRole)?.roleLabel
                    }`}
              </button>
            </form>
          </div>

          {/* Direct zero-friction public client approval test entry */}
          <div className="pt-4 perforation-x flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold text-ink">
                Tautan Publik Klien B2B (Tanpa Login)
              </p>
              <p className="text-xs text-muted">
                Uji langsung gerbang kunci desain final untuk SPK-2603.
              </p>
            </div>
            <Link
              href={`/approve/${sampleApprovalToken}`}
              className="stamp-btn stamp-btn-surface text-xs shrink-0"
            >
              Buka Tautan Persetujuan Klien
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
