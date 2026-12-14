const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID");

export function formatIDR(amount: number): string {
  return idrFormatter.format(Math.round(amount));
}

export function formatIDRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    const formatted = Number.isInteger(jt) ? jt.toString() : jt.toFixed(1).replace(".", ",");
    return `${sign}Rp${formatted} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)} rb`;
  }
  return formatIDR(amount);
}

export function formatNumber(n: number): string {
  return numberFormatter.format(n);
}

export function formatPercent(ratio: number, digits = 1): string {
  return `${ratio.toFixed(digits).replace(".", ",")}%`;
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return "Belum dijadwalkan";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
