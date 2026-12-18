import { GLASS_DEFS, storefront } from './storefront.js';

/** Tiny deterministic PRNG so the skyline looks the same every time. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function layer(rand, { baseY, minH, maxH, color, windowColor, litChance, step, className }) {
  let x = -40;
  let out = '';
  while (x < 1640) {
    const w = step[0] + Math.floor(rand() * (step[1] - step[0]));
    const h = minH + Math.floor(rand() * (maxH - minH));
    const top = baseY - h;
    out += `<rect x="${x}" y="${top}" width="${w}" height="${h + 400}" fill="${color}"/>`;
    if (rand() < 0.25) out += `<rect x="${x + w / 2 - 2}" y="${top - 24}" width="4" height="24" fill="${color}"/><circle cx="${x + w / 2}" cy="${top - 26}" r="3" fill="#ff5d6c" class="blink"/>`;
    for (let wy = top + 12; wy < baseY - 14; wy += 18) {
      for (let wx = x + 8; wx < x + w - 10; wx += 14) {
        if (rand() < litChance) out += `<rect x="${wx}" y="${wy}" width="7" height="9" rx="1" fill="${windowColor}" class="${rand() < 0.08 ? 'twinkle' : ''}"/>`;
      }
    }
    x += w + 4 + Math.floor(rand() * 10);
  }
  return `<g class="${className}">${out}</g>`;
}

/** The title-screen city at dusk: sky, three parallax skyline layers, and a lit shopping street. */
export function skylineSvg(types) {
  const rand = seeded(20260);
  const starsHtml = Array.from({ length: 90 }, () => `<circle cx="${Math.floor(rand() * 1600)}" cy="${Math.floor(rand() * 420)}" r="${(rand() * 1.4 + 0.4).toFixed(1)}" fill="#fff" opacity="${(rand() * 0.6 + 0.2).toFixed(2)}" class="${rand() < 0.3 ? 'twinkle' : ''}"/>`).join('');
  const shops = types
    .slice(0, 5)
    .map((type, i) => `<g transform="translate(${170 + i * 270} 690) scale(1.05)">${storefront(type)}</g>`)
    .join('');
  const lamps = [110, 380, 650, 920, 1190, 1460]
    .map((x) => `<g><rect x="${x}" y="700" width="5" height="150" fill="#2a3350"/><circle cx="${x + 2.5}" cy="700" r="9" fill="#ffe3a1"/><circle cx="${x + 2.5}" cy="700" r="46" fill="url(#lampglow)"/></g>`)
    .join('');
  return `
  <svg class="skyline" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0b1430"/><stop offset=".45" stop-color="#2b2f6b"/><stop offset=".75" stop-color="#8a4b7a"/><stop offset="1" stop-color="#f0a35e"/>
      </linearGradient>
      <radialGradient id="lampglow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
      <radialGradient id="moonglow"><stop offset="0" stop-color="#fff4d6" stop-opacity=".5"/><stop offset="1" stop-color="#fff4d6" stop-opacity="0"/></radialGradient>
      ${GLASS_DEFS}
    </defs>
    <rect width="1600" height="900" fill="url(#sky)"/>
    ${starsHtml}
    <circle cx="1270" cy="170" r="120" fill="url(#moonglow)"/><circle cx="1270" cy="170" r="44" fill="#fff1cf"/><circle cx="1288" cy="158" r="40" fill="#2b2f6b" opacity=".18"/>
    ${layer(rand, { baseY: 700, minH: 220, maxH: 470, color: '#3a3f78', windowColor: '#8f86c9', litChance: 0.12, step: [60, 120], className: 'sky-far' })}
    ${layer(rand, { baseY: 720, minH: 150, maxH: 360, color: '#262b57', windowColor: '#ffcf7a', litChance: 0.28, step: [70, 140], className: 'sky-mid' })}
    ${layer(rand, { baseY: 760, minH: 90, maxH: 240, color: '#171b3a', windowColor: '#ffd98a', litChance: 0.35, step: [90, 160], className: 'sky-near' })}
    <rect x="0" y="840" width="1600" height="60" fill="#1b1e33"/>
    <rect x="0" y="836" width="1600" height="6" fill="#3b3f5c"/>
    ${shops}
    ${lamps}
    <g class="traffic"><rect x="-200" y="866" width="120" height="3" rx="2" fill="#ffd98a" opacity=".8"/><rect x="-600" y="878" width="90" height="3" rx="2" fill="#ff6b6b" opacity=".7"/></g>
  </svg>`;
}
