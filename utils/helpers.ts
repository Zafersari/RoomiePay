/**
 * utils/helpers.ts
 * Uygulama genelinde kullanılan küçük, saf yardımcı fonksiyonlar.
 */

import { getCurrencySymbol, type CurrencyCode } from '../services/currency';

/**
 * Bir sayıyı belirtilen para birimiyle biçimlendirir.
 * Örn: formatCurrency(42.5) → "42,50 ₺"
 * Örn: formatCurrency(100, 'USD') → "$100,00"
 * Örn: formatCurrency(50, 'EUR') → "€50,00"
 */
export function formatCurrency(
  value: number,
  currency: CurrencyCode | string = 'TRY'
): string {
  const code = currency || 'TRY';
  try {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    const symbol = getCurrencySymbol(code);
    return `${value.toFixed(2).replace('.', ',')} ${symbol}`;
  }
}

/**
 * Bir TRY miktarını kısa okunur biçimde gösterir (kur çevirisi sonucu).
 * Örn: formatTRYApprox(25432.5) → "~25.432,50 ₺"
 */
export function formatTRYApprox(value: number): string {
  try {
    const formatted = new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
    return `≈${formatted}`;
  } catch {
    return `≈${Math.round(value).toLocaleString('tr-TR')} ₺`;
  }
}

/**
 * ISO-8601 tarih dizesini Türkçe okunabilir biçime çevirir.
 * Örn: "2026-03-15T10:30:00Z" → "15 Mart 2026"
 */
export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  try {
    return date.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
