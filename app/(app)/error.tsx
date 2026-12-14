"use client";

import { ErrorState } from "@/components/StateViews";

export default function OperationalError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="py-8">
      <ErrorState
        title="Gagal memuat data operasional"
        detail={
          error.message ||
          "Terjadi gangguan saat membaca buku kas operasional. Coba muat ulang halaman ini."
        }
        onRetry={reset}
      />
    </div>
  );
}
