// Formatting helpers for the popup.

const nf = (digits) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export function formatNumber(n, digits = 0) {
  return nf(digits).format(Number.isFinite(n) ? n : 0);
}

/** Grams of CO2 -> { value, unit } with a sensible unit and precision. */
export function formatCo2(g) {
  const v = Number.isFinite(g) ? Math.max(0, g) : 0;
  if (v >= 1e6) return { value: formatNumber(v / 1e6, 2), unit: 't' };
  if (v >= 1000) return { value: formatNumber(v / 1000, 2), unit: 'kg' };
  if (v >= 100) return { value: formatNumber(v, 0), unit: 'g' };
  if (v >= 10) return { value: formatNumber(v, 1), unit: 'g' };
  if (v === 0) return { value: '0', unit: 'g' };
  return { value: formatNumber(v, 2), unit: 'g' };
}

export function co2Text(g) {
  const { value, unit } = formatCo2(g);
  return `${value} ${unit}`;
}

export function formatBytes(bytes) {
  const b = Number.isFinite(bytes) ? Math.max(0, bytes) : 0;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = b;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  return `${formatNumber(v, v < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

export function formatDistance(meters) {
  if (meters >= 1000) return `${formatNumber(meters / 1000, meters >= 10000 ? 0 : 1)} km`;
  if (meters > 0 && meters < 1) return '< 1 m';
  return `${formatNumber(meters, 0)} m`;
}

export function formatWater(ml) {
  if (ml >= 1000) return `${formatNumber(ml / 1000, ml >= 10000 ? 0 : 1)} L`;
  return `${formatNumber(ml, 0)} ml`;
}

export function formatSmall(n) {
  if (n === 0) return '0';
  if (n < 0.01) return '< 0.01';
  if (n < 10) return formatNumber(n, 2);
  return formatNumber(n, n < 100 ? 1 : 0);
}

export function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

export function daysSince(ts) {
  return Math.max(1, Math.ceil((Date.now() - ts) / 86400000));
}
