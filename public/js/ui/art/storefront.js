import { esc } from '../format.js';
import { iconAt } from '../icons.js';

/** Window-display silhouettes per business, drawn inside the shop window. */
const DISPLAY = {
  cafe: (x, y) => `
    <rect x="${x + 6}" y="${y + 26}" width="18" height="14" rx="3" fill="#fff" opacity=".9"/><path d="M${x + 24} ${y + 29}h4a3 3 0 0 1 0 6h-4" stroke="#fff" stroke-width="2" fill="none" opacity=".9"/>
    <rect x="${x + 40}" y="${y + 18}" width="22" height="22" rx="4" fill="#5b6b7f"/><rect x="${x + 44}" y="${y + 22}" width="14" height="6" rx="2" fill="#cfd8e3"/>
    <circle cx="${x + 78}" cy="${y + 34}" r="7" fill="#f3c6a5"/><rect x="${x + 70}" y="${y + 36}" width="16" height="4" rx="2" fill="#c77b4a"/>`,
  shawarma: (x, y) => `
    <rect x="${x + 10}" y="${y + 8}" width="14" height="32" rx="7" fill="#b5572f"/><rect x="${x + 16}" y="${y + 4}" width="2" height="40" fill="#555"/>
    <path d="M${x + 40} ${y + 22} l16 4 -8 16z" fill="#f2d28a"/><path d="M${x + 60} ${y + 22} l16 4 -8 16z" fill="#f2d28a"/>
    <rect x="${x + 80}" y="${y + 24}" width="8" height="16" rx="2" fill="#e8613a"/>`,
  grocery: (x, y) => `
    <rect x="${x + 6}" y="${y + 6}" width="80" height="4" fill="#c9a77a"/><rect x="${x + 6}" y="${y + 24}" width="80" height="4" fill="#c9a77a"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${x + 9 + i * 13}" y="${y - 6 + 18}" width="9" height="12" rx="2" fill="${['#e8613a', '#3aa3e3', '#f6b93b', '#2fa36b', '#c75ba8', '#fff'][i]}"/>`).join('')}
    ${[0, 1, 2, 3, 4].map((i) => `<circle cx="${x + 14 + i * 16}" cy="${y + 36}" r="6" fill="${['#e2474e', '#f6b93b', '#7cc242', '#f08a24', '#7cc242'][i]}"/>`).join('')}`,
  bakery: (x, y) => `
    <ellipse cx="${x + 22}" cy="${y + 32}" rx="16" ry="9" fill="#d9963c"/><path d="M${x + 12} ${y + 30}l4-5M${x + 20} ${y + 28}l4-5M${x + 28} ${y + 30}l4-5" stroke="#a8641e" stroke-width="2"/>
    <path d="M${x + 46} ${y + 38} q12 -20 24 0z" fill="#e8b55c"/><ellipse cx="${x + 82}" cy="${y + 34}" rx="8" ry="6" fill="#f3d9a6"/><circle cx="${x + 82}" cy="${y + 33}" r="3" fill="#f6b93b"/>`,
  clothing: (x, y) => `
    <rect x="${x + 4}" y="${y + 4}" width="84" height="3" fill="#888"/>
    <path d="M${x + 12} ${y + 8} l-6 4 2 6 3-1 v20 h14 v-20 l3 1 2-6 -6-4z" fill="#c75ba8"/>
    <path d="M${x + 38} ${y + 8} l-6 4 2 6 3-1 v20 h14 v-20 l3 1 2-6 -6-4z" fill="#3aa3e3"/>
    <path d="M${x + 64} ${y + 8} h16 l2 32 h-8 l-1-18 -2 18 h-8z" fill="#2b3d63"/>`,
};

/**
 * An illustrated shop facade (awning, sign, lit window) in the business colour.
 * Returned as an SVG <g> placed at (x, y); about 140×150 units.
 */
export function storefront(type, { x = 0, y = 0, label, lit = true } = {}) {
  const color = type.color;
  const stripes = Array.from({ length: 7 }, (_, i) => `<path d="M${x + 4 + i * 19} ${y + 46} h19 v14 a9.5 9.5 0 0 1 -19 0z" fill="${i % 2 ? '#fff8ec' : color}"/>`).join('');
  return `
  <g class="facade">
    <rect x="${x}" y="${y}" width="140" height="150" rx="6" fill="#f1e4cc"/>
    <rect x="${x}" y="${y}" width="140" height="150" rx="6" fill="none" stroke="#d8c3a0" stroke-width="2"/>
    <rect x="${x + 14}" y="${y + 10}" width="112" height="28" rx="6" fill="#26314a"/>
    ${iconAt(type.key, x + 20, y + 14, 20, color, 2.2)}
    <text x="${x + 46}" y="${y + 29}" font-size="11.5" font-weight="800" fill="#fff8ec"${(label ?? type.name).length > 9 ? ' textLength="74" lengthAdjust="spacingAndGlyphs"' : ''}>${esc((label ?? type.name).slice(0, 16))}</text>
    <rect x="${x + 4}" y="${y + 42}" width="133" height="6" fill="${color}"/>
    ${stripes}
    <rect x="${x + 12}" y="${y + 74}" width="86" height="64" rx="4" fill="${lit ? '#ffe7b0' : '#9fb3c8'}"/>
    <rect x="${x + 12}" y="${y + 74}" width="86" height="64" rx="4" fill="url(#glass)" opacity=".55"/>
    <g>${DISPLAY[type.key]?.(x + 10, y + 92) ?? ''}</g>
    <rect x="${x + 104}" y="${y + 82}" width="26" height="56" rx="3" fill="#7a5132"/>
    <circle cx="${x + 110}" cy="${y + 112}" r="2" fill="#f6b93b"/>
    <rect x="${x - 4}" y="${y + 138}" width="148" height="8" rx="2" fill="#cdbb9b"/>
  </g>`;
}

export const GLASS_DEFS = `
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".6" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>`;

export function storefrontSvg(type, options = {}) {
  return `<svg viewBox="-8 -6 156 160" class="storefront-svg" role="img" aria-label="${esc(type.name)}"><defs>${GLASS_DEFS}</defs>${storefront(type, options)}</svg>`;
}
