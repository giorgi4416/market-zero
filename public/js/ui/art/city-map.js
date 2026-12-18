import { esc, shortMoney } from '../format.js';
import { iconAt } from '../icons.js';

const W = 1200;
const H = 760;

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

const ROOFS = ['#d9cdb4', '#cbbfa6', '#e4d8bf', '#c7b79a', '#d3c3a5', '#bfb299'];

/** Decorative blocks of buildings that keep clear of lots, rivals and roads. Same layout every time. */
function buildings(districts, keepClear) {
  const rand = seeded(777);
  let out = '';
  for (const district of districts) {
    const { x, y, w, h } = district.zone;
    for (let by = y + 46; by < y + h - 26; by += 34) {
      for (let bx = x + 14; bx < x + w - 30; bx += 38) {
        if (rand() < 0.28) continue;
        const bw = 20 + Math.floor(rand() * 14);
        const bh = 16 + Math.floor(rand() * 12);
        const cx = bx + bw / 2;
        const cy = by + bh / 2;
        if (keepClear.some((p) => Math.abs(p.x - cx) < 44 && Math.abs(p.y - cy) < 40)) continue;
        const roof = ROOFS[Math.floor(rand() * ROOFS.length)];
        out += `<rect x="${bx + 3}" y="${by + 4}" width="${bw}" height="${bh}" rx="3" fill="#000" opacity=".08"/>`;
        out += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="3" fill="${roof}" stroke="#b8a786" stroke-width=".8"/>`;
        if (rand() < 0.3) out += `<rect x="${bx + 4}" y="${by + 4}" width="${bw - 8}" height="3" rx="1" fill="${district.color}" opacity=".55"/>`;
      }
    }
  }
  return out;
}

function trees(rand, x0, y0, w, h, count) {
  let out = '';
  for (let i = 0; i < count; i += 1) {
    const x = x0 + rand() * w;
    const y = y0 + rand() * h;
    const r = 6 + rand() * 6;
    out += `<circle cx="${x + 2}" cy="${y + 3}" r="${r}" fill="#000" opacity=".08"/><circle cx="${x}" cy="${y}" r="${r}" fill="${rand() < 0.5 ? '#7cb36a' : '#8fc27a'}"/>`;
  }
  return out;
}

const ROADS = [
  'M0 265 H1200',
  'M425 0 V760',
  'M815 265 V760',
  'M0 345 H425',
  'M425 575 H815',
  'M815 520 H1200',
];

/**
 * The interactive city: districts, roads, river and park, for-sale lots (price tags),
 * your stores (gold flags) and rival shops (coloured badges). Clicking uses data-action attributes.
 */
export function cityMapSvg({ ctx, state, selectedLot, selectedRival, cash }) {
  const { districts, properties, businessTypes } = ctx.world;
  const typeColor = Object.fromEntries(businessTypes.map((type) => [type.key, type.color]));
  const owned = new Map(state.branches.map((branch) => [branch.propertyKey, branch]));
  const keepClear = [...properties, ...state.competitors];
  const rand = seeded(99);
  const lot = selectedLot ? properties.find((p) => p.key === selectedLot) : null;

  const zones = districts
    .map((d) => {
      const { x, y, w, h } = d.zone;
      return `<g class="zone"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${d.color}" fill-opacity=".1" stroke="${d.color}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="8 6"/>
      <g transform="translate(${x + 14} ${y + 12})"><rect width="${d.name.length * 9.6 + 26}" height="24" rx="12" fill="#fffaf0" stroke="${d.color}" stroke-width="1.5"/><circle cx="12" cy="12" r="4.5" fill="${d.color}"/><text x="22" y="16.5" font-size="12.5" font-weight="800" fill="#2a2f3d">${esc(d.name)}</text></g></g>`;
    })
    .join('');

  const roads = ROADS.map((d) => `<path d="${d}" stroke="#cbbd9f" stroke-width="24" fill="none"/><path d="${d}" stroke="#f9f4e8" stroke-width="19" fill="none"/><path d="${d}" stroke="#d8cbb0" stroke-width="1.6" stroke-dasharray="10 10" fill="none"/>`).join('');

  const rivals = state.competitors
    .map((rival) => {
      const color = rival.active ? typeColor[rival.type] : '#9aa1ad';
      const selected = rival.key === selectedRival;
      const highlighted = lot && rival.active && rival.district === lot.district;
      return `<g class="rival ${selected ? 'selected' : ''} ${rival.active ? '' : 'closed'} ${highlighted ? 'near' : ''}" data-action="select-rival" data-key="${rival.key}" transform="translate(${rival.x} ${rival.y})">
        <title>${esc(rival.name)}</title>
        ${highlighted ? '<circle r="21" fill="none" stroke="#e2474e" stroke-width="2" stroke-dasharray="3 3"/>' : ''}
        <circle r="15" fill="#fff" stroke="#000" stroke-opacity=".12"/>
        <circle r="12.5" fill="${color}"/>
        ${iconAt(rival.type, -8, -8, 16, '#fff', 2.2)}
        ${rival.famous && rival.active ? iconAt('crown', -8, -30, 16, '#f6b93b') : ''}
        ${rival.active ? '' : '<path d="M-9 -9 L9 9 M9 -9 L-9 9" stroke="#fff" stroke-width="2.5"/>'}
      </g>`;
    })
    .join('');

  const lots = properties
    .map((p) => {
      const branch = owned.get(p.key);
      const selected = p.key === selectedLot;
      if (branch) {
        const color = branch.type ? typeColor[branch.type] : '#f6b93b';
        return `<g class="lot owned ${selected ? 'selected' : ''}" data-action="select-lot" data-key="${p.key}" transform="translate(${p.x} ${p.y})">
          <title>${esc(branch.name)}</title>
          ${selected ? '<circle r="30" class="pulse-ring" fill="none" stroke="#f6b93b" stroke-width="3"/>' : ''}
          <path d="M0 18 L-16 -6 A19 19 0 1 1 16 -6 Z" fill="#f6b93b" stroke="#9a6406" stroke-width="2"/>
          <circle cy="-12" r="12" fill="${color}"/>
          ${iconAt(branch.type ?? 'store', -8, -20, 16, '#fff', 2.2)}
          <g transform="translate(0 28)"><rect x="-34" y="-9" width="68" height="18" rx="9" fill="#1d2433"/><text y="4.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="#ffd77a">${branch.status === 'open' ? 'ღიაა' : 'თქვენი'}</text></g>
        </g>`;
      }
      const affordable = cash >= p.price;
      return `<g class="lot ${affordable ? '' : 'pricey'} ${selected ? 'selected' : ''}" data-action="select-lot" data-key="${p.key}" transform="translate(${p.x} ${p.y})">
        <title>${esc(p.name)}</title>
        ${selected ? '<circle r="30" class="pulse-ring" fill="none" stroke="#f6b93b" stroke-width="3"/>' : ''}
        <rect x="-17" y="-17" width="34" height="34" rx="7" fill="#fffaf0" stroke="${affordable ? '#c98510' : '#9aa1ad'}" stroke-width="2.5" stroke-dasharray="5 3"/>
        <rect x="-10" y="-11" width="20" height="16" rx="2" fill="${affordable ? '#f6b93b' : '#c9ced8'}"/>
        <rect x="-1.5" y="5" width="3" height="9" fill="#7a5132"/>
        <text y="-0.5" text-anchor="middle" font-size="8.5" font-weight="900" fill="#3b2600">SALE</text>
        <g transform="translate(0 30)"><rect x="-27" y="-9" width="54" height="18" rx="9" fill="${affordable ? '#1d2433' : '#6b7280'}"/><text y="4.5" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${shortMoney(p.price)}</text></g>
      </g>`;
    })
    .join('');

  const rings = lot
    ? `<g class="rings" transform="translate(${lot.x} ${lot.y})"><circle r="160" fill="#f6b93b" fill-opacity=".05" stroke="#c98510" stroke-opacity=".35" stroke-dasharray="6 6"/><circle r="80" fill="#e2474e" fill-opacity=".06" stroke="#e2474e" stroke-opacity=".45" stroke-dasharray="4 5"/></g>`
    : '';

  return `
  <svg class="city-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="ქალაქის რუკა">
    <defs>
      <linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ecdb"/><stop offset="1" stop-color="#ebe1ca"/></linearGradient>
      <linearGradient id="water" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7ec8ee"/><stop offset="1" stop-color="#5bb3e6"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#land)"/>
    <rect x="452" y="596" width="336" height="118" rx="20" fill="#bfe0a6"/>
    ${trees(rand, 470, 610, 300, 92, 24)}
    <path d="M380 760 C 470 722, 560 714, 620 720 S 760 744, 860 734 S 1000 730, 1210 744 L1210 760 Z" fill="url(#water)" opacity=".9"/>
    <path d="M380 760 C 470 722, 560 714, 620 720 S 760 744, 860 734 S 1000 730, 1210 744" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
    ${zones}
    ${roads}
    ${buildings(districts, keepClear)}
    ${rings}
    ${rivals}
    ${lots}
  </svg>`;
}
