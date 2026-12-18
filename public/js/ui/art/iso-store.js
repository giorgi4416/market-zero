import { esc } from '../format.js';

export const TILE = { halfW: 34, halfH: 17, wall: 104, pad: 34 };

const THEMES = {
  cafe: { floor: ['#c99c6c', '#bd8f5f'], wallL: '#efe1cb', wallR: '#e3d0b3', trim: '#8a5a33' },
  shawarma: { floor: ['#ece5d8', '#dcd2bf'], wallL: '#f4e6d4', wallR: '#e8d5bc', trim: '#c4502c' },
  grocery: { floor: ['#e7eef1', '#d6e1e6'], wallL: '#eef3ef', wallR: '#dfe9e2', trim: '#2f8f60' },
  bakery: { floor: ['#efdcbc', '#e3cca5'], wallL: '#f6ead6', wallR: '#ecdabc', trim: '#b9801f' },
  clothing: { floor: ['#f0e8f0', '#e4d9e4'], wallL: '#f5eef4', wallR: '#e9dde8', trim: '#a8478c' },
  none: { floor: ['#e8e1d3', '#ddd4c2'], wallL: '#eee6d8', wallR: '#e2d8c6', trim: '#9b8f78' },
};

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amount > 0 ? (255 - c) * amount : c * amount))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('')}`;
}

/** Three-faced isometric box standing on the point (cx, cy). `f` = footprint (0–1 of a tile), `h` = height. */
function box(cx, cy, f, h, color, lift = 0) {
  const w = TILE.halfW * f;
  const d = TILE.halfH * f;
  const y = cy - lift;
  const top = `${cx},${y - d - h} ${cx + w},${y - h} ${cx},${y + d - h} ${cx - w},${y - h}`;
  const left = `${cx - w},${y} ${cx},${y + d} ${cx},${y + d - h} ${cx - w},${y - h}`;
  const right = `${cx},${y + d} ${cx + w},${y} ${cx + w},${y - h} ${cx},${y + d - h}`;
  return `<polygon points="${left}" fill="${color}"/><polygon points="${right}" fill="${shade(color, -0.2)}"/><polygon points="${top}" fill="${shade(color, 0.2)}"/>`;
}

function shadow(cx, cy, f = 0.8) {
  return `<ellipse cx="${cx}" cy="${cy + 3}" rx="${TILE.halfW * f}" ry="${TILE.halfH * f * 0.8}" fill="#000" opacity=".12"/>`;
}

/** Sprite for one furniture item standing on the tile centre (cx, cy). */
export function sprite(kind, color, cx, cy) {
  const s = shadow(cx, cy);
  switch (kind) {
    case 'machine':
      return `${s}${box(cx, cy, 0.62, 30, color)}${box(cx - 4, cy - 30, 0.25, 10, '#2c3340')}<rect x="${cx + 2}" y="${cy - 26}" width="4" height="8" fill="#c0c7d1"/><circle cx="${cx - 10}" cy="${cy - 20}" r="2.2" fill="#3fe08a"/>`;
    case 'small':
      return `${s}${box(cx, cy, 0.42, 16, color)}${box(cx, cy - 16, 0.25, 8, shade(color, 0.3))}`;
    case 'grill':
      return `${s}${box(cx, cy, 0.66, 22, '#4b5260')}<rect x="${cx - 7}" y="${cy - 58}" width="14" height="34" rx="7" fill="${color}"/><rect x="${cx - 7}" y="${cy - 58}" width="5" height="34" rx="2" fill="${shade(color, 0.25)}"/><rect x="${cx - 1}" y="${cy - 64}" width="2" height="44" fill="#9aa3b0"/><rect x="${cx + 10}" y="${cy - 52}" width="4" height="26" rx="2" fill="#ff8a3d" opacity=".85"/>`;
    case 'oven':
      return `${s}${box(cx, cy, 0.78, 46, color)}<polygon points="${cx - 22},${cy - 12} ${cx - 6},${cy - 4} ${cx - 6},${cy - 26} ${cx - 22},${cy - 34}" fill="#2a1d14"/><polygon points="${cx - 20},${cy - 15} ${cx - 8},${cy - 9} ${cx - 8},${cy - 23} ${cx - 20},${cy - 29}" fill="#ff9a3c" opacity=".85"/><rect x="${cx - 3}" y="${cy - 78}" width="6" height="22" fill="#6b4a33"/>`;
    case 'fridge':
      return `${s}${box(cx, cy, 0.62, 62, color)}<line x1="${cx - 4}" y1="${cy - 14}" x2="${cx - 4}" y2="${cy - 50}" stroke="#7d8a99" stroke-width="2"/><line x1="${cx - 19}" y1="${cy - 30}" x2="${cx}" y2="${cy - 20}" stroke="#aab6c3" stroke-width="1.5"/>`;
    case 'display':
      return `${s}${box(cx, cy, 0.74, 24, color)}${box(cx, cy - 24, 0.74, 15, '#cdeefc')}<circle cx="${cx - 8}" cy="${cy - 30}" r="3.5" fill="#e8613a"/><circle cx="${cx + 4}" cy="${cy - 33}" r="3.5" fill="#f6b93b"/><circle cx="${cx + 12}" cy="${cy - 29}" r="3" fill="#c75ba8"/>`;
    case 'register':
      return `${s}${box(cx, cy, 0.56, 22, '#e7e2d8')}${box(cx + 2, cy - 22, 0.28, 6, color)}<polygon points="${cx - 6},${cy - 30} ${cx + 8},${cy - 23} ${cx + 8},${cy - 38} ${cx - 6},${cy - 45}" fill="#24303f"/><polygon points="${cx - 4},${cy - 32} ${cx + 6},${cy - 27} ${cx + 6},${cy - 36} ${cx - 4},${cy - 41}" fill="#58d0f5"/>`;
    case 'counter':
      return `${s}${box(cx, cy, 0.9, 24, color)}${box(cx, cy - 24, 0.94, 4, shade(color, 0.35))}`;
    case 'table': {
      const chairs = `${box(cx - 22, cy + 2, 0.24, 12, shade(color, -0.25))}${box(cx + 22, cy + 2, 0.24, 12, shade(color, -0.25))}`;
      return `${s}${chairs}<rect x="${cx - 2}" y="${cy - 18}" width="4" height="18" fill="${shade(color, -0.35)}"/>${box(cx, cy - 18, 0.66, 4, color)}`;
    }
    case 'sofa':
      return `${s}${box(cx, cy, 0.86, 12, color)}${box(cx - 10, cy - 5, 0.5, 22, shade(color, -0.12))}${box(cx + 2, cy + 2, 0.62, 5, shade(color, 0.2), 12)}`;
    case 'shelf': {
      const rows = [14, 28, 42].map((h) => `<line x1="${cx - 27}" y1="${cy - h}" x2="${cx}" y2="${cy + 13 - h}" stroke="${shade(color, -0.4)}" stroke-width="1.5"/>`).join('');
      const goods = [10, 24, 38].map((h, i) => [0, 1, 2].map((j) => `<rect x="${cx - 23 + j * 7}" y="${cy - h - 7 + j * 3.5}" width="5" height="7" fill="${['#e8613a', '#3aa3e3', '#2fa36b', '#f6b93b', '#c75ba8'][(i + j) % 5]}"/>`).join('')).join('');
      return `${s}${box(cx, cy, 0.82, 52, color)}${rows}${goods}`;
    }
    case 'rack': {
      const clothes = ['#c75ba8', '#3aa3e3', '#f6b93b', '#2b3d63'].map((c, i) => `<polygon points="${cx - 18 + i * 9},${cy - 40 + i * 4.5} ${cx - 11 + i * 9},${cy - 36 + i * 4.5} ${cx - 11 + i * 9},${cy - 16 + i * 4.5} ${cx - 18 + i * 9},${cy - 20 + i * 4.5}" fill="${c}"/>`).join('');
      return `${s}<rect x="${cx - 23}" y="${cy - 46}" width="3" height="40" fill="#8b929e"/><rect x="${cx + 18}" y="${cy - 26}" width="3" height="40" fill="#8b929e"/><line x1="${cx - 22}" y1="${cy - 44}" x2="${cx + 20}" y2="${cy - 24}" stroke="#8b929e" stroke-width="3"/>${clothes}`;
    }
    case 'booth':
      return `${s}${box(cx, cy, 0.78, 64, color)}${[0, 1, 2].map((i) => `<line x1="${cx - 22 + i * 7}" y1="${cy - 8 + i * 3.5}" x2="${cx - 22 + i * 7}" y2="${cy - 56 + i * 3.5}" stroke="${shade(color, -0.25)}" stroke-width="2"/>`).join('')}`;
    case 'mirror':
      return `${s}<polygon points="${cx - 14},${cy - 2} ${cx + 10},${cy + 10} ${cx + 10},${cy - 50} ${cx - 14},${cy - 62}" fill="#7d6b55"/><polygon points="${cx - 11},${cy - 5} ${cx + 7},${cy + 4} ${cx + 7},${cy - 47} ${cx - 11},${cy - 56}" fill="${color}"/><line x1="${cx - 6}" y1="${cy - 40}" x2="${cx + 2}" y2="${cy - 20}" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>`;
    case 'lamp':
      return `${s}<circle cx="${cx}" cy="${cy - 56}" r="26" fill="url(#lampglow)"/><rect x="${cx - 2}" y="${cy - 54}" width="4" height="54" fill="#3b3f4d"/><ellipse cx="${cx}" cy="${cy - 1}" rx="10" ry="5" fill="#3b3f4d"/><path d="M${cx - 12} ${cy - 54} L${cx} ${cy - 68} L${cx + 12} ${cy - 54} Z" fill="${color}"/>`;
    case 'neon':
      return `${s}<rect x="${cx - 2}" y="${cy - 26}" width="4" height="26" fill="#3b3f4d"/><rect x="${cx - 26}" y="${cy - 52}" width="52" height="26" rx="8" fill="#22142b" stroke="${color}" stroke-width="2.5" class="neon"/><text x="${cx}" y="${cy - 34}" text-anchor="middle" font-size="12" font-weight="900" fill="${color}" class="neon">OPEN</text>`;
    case 'plant':
      return `${s}${box(cx, cy, 0.34, 12, '#b5663a')}<circle cx="${cx - 6}" cy="${cy - 24}" r="9" fill="${shade(color, -0.1)}"/><circle cx="${cx + 6}" cy="${cy - 26}" r="9" fill="${color}"/><circle cx="${cx}" cy="${cy - 35}" r="9" fill="${shade(color, 0.15)}"/>`;
    case 'art':
      return `${s}<line x1="${cx - 10}" y1="${cy + 2}" x2="${cx - 4}" y2="${cy - 40}" stroke="#7a5132" stroke-width="3"/><line x1="${cx + 10}" y1="${cy + 4}" x2="${cx + 4}" y2="${cy - 38}" stroke="#7a5132" stroke-width="3"/><polygon points="${cx - 18},${cy - 22} ${cx + 18},${cy - 14} ${cx + 18},${cy - 48} ${cx - 18},${cy - 56}" fill="#fffaf0" stroke="#7a5132" stroke-width="2"/><circle cx="${cx - 4}" cy="${cy - 38}" r="7" fill="${color}"/><polygon points="${cx + 2},${cy - 24} ${cx + 14},${cy - 20} ${cx + 10},${cy - 34}" fill="#3aa3e3"/>`;
    case 'rug':
      return `<polygon points="${cx},${cy - 14} ${cx + 28},${cy} ${cx},${cy + 14} ${cx - 28},${cy}" fill="${color}"/><polygon points="${cx},${cy - 9} ${cx + 18},${cy} ${cx},${cy + 9} ${cx - 18},${cy}" fill="none" stroke="#f6d7a7" stroke-width="2"/>`;
    default:
      return `${s}${box(cx, cy, 0.6, 20, color)}`;
  }
}

function levelBadge(cx, cy, level) {
  if (level < 2) return '';
  return `<g transform="translate(${cx} ${cy - 74})"><rect x="-15" y="-9" width="30" height="16" rx="8" fill="#1d2433"/><text y="3.5" text-anchor="middle" font-size="10" font-weight="800" fill="#ffd77a">${'★'.repeat(level)}</text></g>`;
}

/** Walking customers (SMIL motion along a path over the floor) while the store is open. */
function walkers(points, count) {
  if (points.length < 2 || count <= 0) return '';
  const colors = ['#e8613a', '#3aa3e3', '#2fa36b', '#c75ba8', '#f6b93b', '#6b7280'];
  let out = '';
  for (let i = 0; i < count; i += 1) {
    const route = points.slice(i % points.length).concat(points.slice(0, i % points.length));
    const path = `M${route.map((p) => `${p.x},${p.y}`).join(' L')} Z`;
    out += `<g class="walker"><circle r="4.5" cy="-24" fill="#f3c6a5"/><rect x="-5" y="-19" width="10" height="15" rx="4" fill="${colors[i % colors.length]}"/><ellipse cy="0" rx="6" ry="2.5" fill="#000" opacity=".15"/><animateMotion dur="${9 + i * 1.7}s" begin="-${i * 2}s" repeatCount="indefinite" path="${path}"/></g>`;
  }
  return out;
}

/**
 * The store interior: floor grid, two walls (window + sign), furniture back-to-front,
 * an optional placement ghost and walking customers. Tiles and items carry data-action for clicks.
 */
export function isoStoreSvg({ branch, ctx, selectedId, placing, walkersCount }) {
  const property = ctx.properties[branch.propertyKey];
  const { gridW, gridH } = property;
  const { halfW, halfH, wall, pad } = TILE;
  const theme = THEMES[branch.type ?? 'none'];
  const ox = gridH * halfW + pad;
  const oy = wall + pad + 10;
  const width = (gridW + gridH) * halfW + pad * 2;
  const height = (gridW + gridH) * halfH + wall + pad * 2 + 20;
  const tileTop = (x, y) => ({ x: ox + (x - y) * halfW, y: oy + (x + y) * halfH });
  const right = { x: ox + gridW * halfW, y: oy + gridW * halfH };
  const left = { x: ox - gridH * halfW, y: oy + gridH * halfH };
  const occupied = new Set(branch.furniture.map((item) => `${item.x}:${item.y}`));

  let tiles = '';
  const free = [];
  for (let y = 0; y < gridH; y += 1) {
    for (let x = 0; x < gridW; x += 1) {
      const t = tileTop(x, y);
      const busy = occupied.has(`${x}:${y}`);
      if (!busy) free.push({ x: t.x, y: t.y + halfH });
      tiles += `<polygon class="tile ${busy ? 'busy' : ''}" data-action="tile" data-x="${x}" data-y="${y}" data-cx="${t.x}" data-cy="${t.y + halfH}" points="${t.x},${t.y} ${t.x + halfW},${t.y + halfH} ${t.x},${t.y + 2 * halfH} ${t.x - halfW},${t.y + halfH}" fill="${theme.floor[(x + y) % 2]}"/>`;
    }
  }

  const windows = Array.from({ length: Math.max(1, Math.floor(gridH / 2)) }, (_, i) => {
    const t = (i * 2 + 1) / gridH;
    const bx = ox - gridH * halfW * t;
    const by = oy + gridH * halfH * t;
    return `<polygon points="${bx + 22},${by - 30} ${bx - 22},${by - 8} ${bx - 22},${by - 70} ${bx + 22},${by - 92}" fill="#9ed2ee"/><polygon points="${bx + 22},${by - 30} ${bx - 22},${by - 8} ${bx - 22},${by - 70} ${bx + 22},${by - 92}" fill="url(#glass)" opacity=".6"/><polygon points="${bx + 22},${by - 30} ${bx - 22},${by - 8} ${bx - 22},${by - 70} ${bx + 22},${by - 92}" fill="none" stroke="${theme.trim}" stroke-width="3"/>`;
  }).join('');

  const signX = (ox + right.x) / 2;
  const signY = (oy + right.y) / 2 - wall + 24;
  const type = branch.type ? ctx.types[branch.type] : null;
  const signName = branch.name.slice(0, 22);
  const sign = `<g class="store-sign" transform="translate(${signX} ${signY}) skewY(26.565)"><rect x="-80" y="-15" width="160" height="28" rx="7" fill="#1d2433" stroke="${type?.color ?? '#9b8f78'}" stroke-width="2.5"/><text y="5" text-anchor="middle" font-size="12.5" font-weight="800" fill="#ffd77a"${signName.length > 14 ? ' textLength="146" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(signName)}</text></g>`;

  const items = [...branch.furniture]
    .sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x)
    .map((item) => {
      const def = ctx.furniture[item.key];
      const t = tileTop(item.x, item.y);
      const cx = t.x;
      const cy = t.y + halfH;
      return `<g class="item ${item.id === selectedId ? 'sel' : ''}" data-action="item" data-id="${item.id}"><title>${esc(def.name)}</title>${sprite(def.sprite, def.color, cx, cy)}${levelBadge(cx, cy, item.level)}</g>`;
    })
    .join('');

  const ghostDef = placing ? ctx.furniture[placing] : null;
  const ghost = ghostDef ? `<g id="ghost" class="ghost" transform="translate(-999 -999)">${sprite(ghostDef.sprite, ghostDef.color, 0, 0)}</g>` : '';
  const route = free.filter((_, i) => i % 2 === 0).slice(0, 8);

  return `
  <svg class="iso-store ${placing ? 'placing' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-label="მაღაზიის ინტერიერი">
    <defs>
      <radialGradient id="lampglow"><stop offset="0" stop-color="#ffe3a1" stop-opacity=".7"/><stop offset="1" stop-color="#ffe3a1" stop-opacity="0"/></radialGradient>
      <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
    </defs>
    <polygon points="${ox},${oy} ${right.x},${right.y} ${right.x},${right.y - wall} ${ox},${oy - wall}" fill="${theme.wallR}"/>
    <polygon points="${ox},${oy} ${left.x},${left.y} ${left.x},${left.y - wall} ${ox},${oy - wall}" fill="${theme.wallL}"/>
    <polygon points="${ox},${oy} ${right.x},${right.y} ${right.x},${right.y - 16} ${ox},${oy - 16}" fill="${theme.trim}" opacity=".85"/>
    <polygon points="${ox},${oy} ${left.x},${left.y} ${left.x},${left.y - 16} ${ox},${oy - 16}" fill="${shade(theme.trim, 0.15)}" opacity=".85"/>
    <polygon points="${ox},${oy - wall} ${right.x},${right.y - wall} ${right.x},${right.y - wall - 6} ${ox},${oy - wall - 6}" fill="${shade(theme.wallR, -0.15)}"/>
    <polygon points="${ox},${oy - wall} ${left.x},${left.y - wall} ${left.x},${left.y - wall - 6} ${ox},${oy - wall - 6}" fill="${shade(theme.wallL, -0.15)}"/>
    ${windows}
    ${sign}
    <g class="floor">${tiles}</g>
    <g class="items">${items}</g>
    ${branch.status === 'open' ? walkers(route, walkersCount) : ''}
    ${ghost}
  </svg>`;
}
