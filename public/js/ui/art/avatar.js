import { hash } from '../format.js';

const SKIN = ['#f3c6a5', '#e8b08a', '#d39a72', '#b97d57', '#f6d2b8'];
const HAIR = ['#2b1d14', '#4a2f1d', '#7a4b26', '#c8963e', '#1d1d24', '#8b8b8b'];
const SHIRT = { cashier: '#3aa3e3', barista: '#7a4b26', cook: '#f4f1ea', baker: '#f4f1ea', stocker: '#2fa36b', stylist: '#c75ba8', cleaner: '#6bb7a8', manager: '#26314a' };

/** A friendly portrait generated from the person's name, so the same person always looks the same. */
export function avatarSvg(name, role, size = 56) {
  const h = hash(name);
  const skin = SKIN[h % SKIN.length];
  const hair = HAIR[(h >>> 3) % HAIR.length];
  const long = (h >>> 6) % 3 === 0;
  const shirt = SHIRT[role] ?? '#888';
  const bg = ['#ffe7b0', '#d6f3e6', '#dbeafe', '#fbe0e1', '#ece6ff'][(h >>> 9) % 5];
  const hat = role === 'cook' || role === 'baker' ? `<path d="M20 15 q-6 -10 6 -10 q4 -6 12 0 q12 0 6 10 z" fill="#fff" stroke="#ddd"/>` : '';
  const tie = role === 'manager' ? `<path d="M32 44 l-3 4 l3 10 l3 -10 z" fill="#e2474e"/>` : '';
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="avatar" aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="${bg}"/>
    ${long ? `<rect x="16" y="18" width="32" height="30" rx="12" fill="${hair}"/>` : ''}
    <path d="M10 64 q2 -20 22 -20 q20 0 22 20 z" fill="${shirt}"/>
    ${tie}
    <rect x="28" y="36" width="8" height="9" fill="${skin}"/>
    <circle cx="32" cy="28" r="12" fill="${skin}"/>
    <path d="M20 26 q0 -12 12 -12 q12 0 12 12 q-4 -6 -12 -6 q-8 0 -12 6 z" fill="${hair}"/>
    <circle cx="27.5" cy="29" r="1.6" fill="#1d2433"/><circle cx="36.5" cy="29" r="1.6" fill="#1d2433"/>
    <path d="M28 34 q4 3 8 0" stroke="#9a4a2c" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    ${hat}
  </svg>`;
}
