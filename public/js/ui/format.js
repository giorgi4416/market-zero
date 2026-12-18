/** Formatting and escaping helpers shared by every screen. */
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

export function num(value, digits = 0) {
  const fixed = Math.abs(value).toFixed(digits);
  const [whole, fraction] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sign = value < 0 && Number(fixed) !== 0 ? '−' : '';
  return `${sign}${grouped}${fraction ? `.${fraction}` : ''}`;
}

export function money(value, digits) {
  const precision = digits ?? (Math.abs(value) >= 100 || Number.isInteger(value) ? 0 : 2);
  return `${num(value, precision)} ₾`;
}

export function signedMoney(value) {
  return `${value > 0 ? '+' : ''}${money(value)}`;
}

export function shortMoney(value) {
  if (Math.abs(value) >= 1000) return `${num(value / 1000, value % 1000 === 0 ? 0 : 1)}k ₾`;
  return money(value);
}

export function pct(value, digits = 0) {
  return `${num(value * 100, digits)}%`;
}

export function tone(value) {
  if (value > 0) return 'good';
  if (value < 0) return 'bad';
  return '';
}

/** Five stars, `filled` of them gold. */
export function stars(filled, icon) {
  return `<span class="stars" aria-label="${filled}/5">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= filled ? '' : 'off'}">${icon('star')}</span>`).join('')}</span>`;
}

/** Deterministic number from a string — for avatars and decorative variety. */
export function hash(text) {
  let h = 2166136261;
  for (const char of String(text)) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}
