import { upgradeCost } from '../engine/actions.js';
import { competitionPressure, elasticityFor, estimatePotential, priceFactor, rivalsNear } from '../engine/competition.js';
import { CAMPAIGNS, EFFECT_LABELS, FURNITURE_CATEGORIES, LEVEL_MULT, MAX_LEVEL, RESTOCK_DAYS, ROLES, SELL_REFUND } from '../engine/rules.js';
import { rolesFor } from '../engine/state.js';
import { makeable, storageUsed, storeStats } from '../engine/stats.js';
import { avatarSvg } from './art/avatar.js';
import { esc, money, num, pct, signedMoney, tone } from './format.js';
import { icon } from './icons.js';

function effectChips(effects, mult = 1) {
  return Object.entries(effects)
    .map(([key, value]) => {
      const [label, unit] = EFFECT_LABELS[key] ?? [key, ''];
      const shown = unit === '%' ? `+${Math.round(value * mult * 100)}%` : `+${num(value * mult, Number.isInteger(value * mult) ? 0 : 1)}${unit}`;
      return `<span class="fx">${label} <b>${shown}</b></span>`;
    })
    .join('');
}

/* ---------------- build ---------------- */
function buildPanel(game, ctx, ui, branch, stats) {
  const type = ctx.types[branch.type];
  const catalog = ctx.world.furniture.filter((def) => def.for.includes(type.key));
  const cats = Object.entries(FURNITURE_CATEGORIES).filter(([key]) => catalog.some((def) => def.category === key));
  const shown = catalog.filter((def) => ui.buildCat === 'all' || def.category === ui.buildCat);
  const requiredKeys = new Map(type.required.map((entry) => [entry.key, entry.count]));
  const item = branch.furniture.find((entry) => entry.id === ui.selected);

  let inspector = '';
  if (item) {
    const def = ctx.furniture[item.key];
    const cost = item.level < MAX_LEVEL ? upgradeCost(def, item) : null;
    inspector = `
    <div class="inspector enter" style="--accent:${def.color}">
      <div class="insp-head"><b>${esc(def.name)}</b><span class="lvl">${'★'.repeat(item.level)}<i>${'★'.repeat(MAX_LEVEL - item.level)}</i></span>
        <button class="icon-btn" data-action="deselect" aria-label="დახურვა">${icon('x')}</button></div>
      <div class="fx-row">${effectChips(def.effects, LEVEL_MULT[item.level - 1])}</div>
      ${cost !== null ? `<div class="fx-row next">შემდეგ დონეზე: ${effectChips(def.effects, LEVEL_MULT[item.level])}</div>` : '<p class="muted">მაქსიმალური დონე.</p>'}
      <div class="insp-actions">
        ${cost !== null ? `<button class="btn btn-mint btn-sm" data-action="upgrade-item" ${game.cash < cost ? 'disabled' : ''}>${icon('up')} გაუმჯობესება ${money(cost)}</button>` : ''}
        <button class="btn btn-night btn-sm ${ui.moving ? 'active' : ''}" data-action="move-item">${icon('move')} ${ui.moving ? 'აირჩიეთ ადგილი…' : 'გადატანა'}</button>
        <button class="btn btn-ghost btn-sm danger" data-action="sell-item">${icon('trash')} გაყიდვა +${money(Math.round(item.invested * SELL_REFUND))}</button>
      </div>
    </div>`;
  }

  const list = shown
    .map((def) => {
      const owned = branch.furniture.filter((entry) => entry.key === def.key).length;
      const need = requiredKeys.get(def.key);
      const missing = need && owned < need;
      return `<button class="catalog-item ${ui.placing === def.key ? 'active' : ''} ${missing ? 'needed' : ''}" data-action="pick-item" data-key="${def.key}" ${game.cash < def.cost ? 'disabled' : ''}>
        <span class="swatch" style="background:${def.color}"></span>
        <span class="ci-body"><b>${esc(def.name)}</b><small>${esc(def.description)}</small><span class="fx-row">${effectChips(def.effects)}</span></span>
        <span class="ci-side"><b class="num">${money(def.cost)}</b>${missing ? `<em class="chip chip-bad">საჭიროა ${owned}/${need}</em>` : owned ? `<em class="chip">${owned} ცალი</em>` : ''}</span>
      </button>`;
    })
    .join('');

  return `
  <div class="panel-head"><h2>${icon('build')} მოწყობა</h2><p class="muted">აირჩიეთ ნივთი და დააჭირეთ თავისუფალ უჯრას ინტერიერში. ნივთზე დაჭერით — გაუმჯობესება, გადატანა, გაყიდვა.</p></div>
  ${inspector}
  <div class="chips-row">
    <button class="chip-btn ${ui.buildCat === 'all' ? 'active' : ''}" data-action="build-cat" data-cat="all">ყველა</button>
    ${cats.map(([key, label]) => `<button class="chip-btn ${ui.buildCat === key ? 'active' : ''}" data-action="build-cat" data-cat="${key}">${label}</button>`).join('')}
  </div>
  <div class="catalog">${list}</div>
  <div class="mini-stats">
    <span>ადგილები <b class="num">${num(stats.fx.seats)}</b></span>
    <span>მიმზიდველობა <b class="num">${num(stats.fx.appeal)}</b></span>
    <span>კომფორტი <b class="num">${num(stats.fx.comfort)}</b></span>
    <span>საწყობი <b class="num">${num(stats.storage)}</b></span>
  </div>`;
}

/* ---------------- stock ---------------- */

/** Expected daily usage per stock item: yesterday's real usage, or a scouting estimate before the first day. */
export function dailyUsage(game, ctx, branch) {
  const type = ctx.types[branch.type];
  if (Object.keys(branch.lastUsage ?? {}).length) return branch.lastUsage;
  const est = estimatePotential(game, ctx, ctx.properties[branch.propertyKey], type.key);
  const items = est.customers * 0.6 * type.conversion * type.itemsPerBuyer;
  const popularity = type.products.reduce((sum, p) => sum + p.popularity, 0);
  const usage = {};
  for (const product of type.products) {
    const units = (items * product.popularity) / popularity;
    for (const [key, need] of Object.entries(product.recipe)) usage[key] = (usage[key] ?? 0) + units * need;
  }
  return usage;
}

/** Packs needed to hold ~3 days of sales, trimmed to fit the free storage. */
export function suggestOrder(game, ctx, branch) {
  const type = ctx.types[branch.type];
  const usage = dailyUsage(game, ctx, branch);
  const order = {};
  let space = 0;
  for (const item of type.stock) {
    const have = branch.stock[item.key]?.qty ?? 0;
    const target = Math.max(item.pack, (usage[item.key] ?? 0) * RESTOCK_DAYS);
    const packs = Math.max(0, Math.ceil((target - have) / item.pack));
    if (packs) order[item.key] = packs;
    space += packs * item.pack * item.space;
  }
  const free = Math.max(0, storeStats(branch, ctx).storage - storageUsed(branch, type));
  if (space > free && space > 0) {
    const factor = free / space;
    for (const key of Object.keys(order)) order[key] = Math.floor(order[key] * factor);
  }
  for (const key of Object.keys(order)) if (!order[key]) delete order[key];
  return order;
}

export function cartTotals(ctx, branch, supplier, cart) {
  const type = ctx.types[branch.type];
  let cost = 0;
  let space = 0;
  for (const item of type.stock) {
    const packs = cart[item.key] ?? 0;
    cost += packs * item.pack * item.cost * supplier.priceFactor;
    space += packs * item.pack * item.space;
  }
  return { cost: Math.round(cost * 100) / 100, space };
}

function stockPanel(game, ctx, ui, branch, stats) {
  const type = ctx.types[branch.type];
  const suppliers = ctx.world.suppliers.filter((s) => s.for.includes(type.key));
  const supplier = ctx.suppliers[ui.supplier] ?? ctx.suppliers[branch.supplier] ?? suppliers[0];
  const usage = dailyUsage(game, ctx, branch);
  const totals = cartTotals(ctx, branch, supplier, ui.cart);
  const used = stats.storageUsed;
  const pctUsed = Math.min(100, (used / stats.storage) * 100);
  const pctCart = Math.min(100 - pctUsed, (totals.space / stats.storage) * 100);
  const over = used + totals.space > stats.storage + 1e-9;
  const manager = branch.staff.some((m) => m.role === 'manager');

  const stalls = suppliers
    .map(
      (s) => `<button class="stall ${s.key === supplier.key ? 'active' : ''}" data-action="supplier" data-key="${s.key}">
      <span class="awning"></span>
      <b>${esc(s.name)}</b>
      <span class="stall-row"><span>ფასი</span><b class="num ${s.priceFactor < 1 ? 'good' : s.priceFactor > 1 ? 'bad' : ''}">${pct(s.priceFactor)}</b></span>
      <span class="stall-row"><span>ხარისხი</span><span class="meter mint"><i style="width:${s.quality}%"></i></span></span>
      <small>${esc(s.note)}</small>
    </button>`
    )
    .join('');

  const rows = type.stock
    .map((item) => {
      const have = branch.stock[item.key]?.qty ?? 0;
      const perDay = usage[item.key] ?? 0;
      const days = perDay > 0 ? have / perDay : null;
      const packs = ui.cart[item.key] ?? 0;
      const unit = item.cost * supplier.priceFactor;
      return `<tr>
        <td><b>${esc(item.name)}</b><small>${item.pack} ${esc(item.unit)} შეკვრაში${item.spoil ? ` · ფუჭდება ${pct(item.spoil)}/დღე` : ''}</small></td>
        <td class="num">${num(have, have % 1 ? 1 : 0)} ${esc(item.unit)}${days !== null && have > 0 ? `<small class="${days < 1 ? 'bad' : days < 2 ? 'warn-text' : 'good'}">≈${num(days, 1)} დღე</small>` : ''}</td>
        <td class="num">${money(unit * item.pack)}</td>
        <td><div class="stepper"><button data-action="cart-dec" data-key="${item.key}" aria-label="ნაკლები">${icon('minus')}</button><b class="num">${packs}</b><button data-action="cart-inc" data-key="${item.key}" aria-label="მეტი">${icon('plus')}</button></div></td>
      </tr>`;
    })
    .join('');

  return `
  <div class="panel-head"><h2>${icon('box')} მარაგი</h2><p class="muted">გაყიდვა შეუძლებელია მარაგის გარეშე. მომწოდებელი განსაზღვრავს ფასს და ხარისხს.</p></div>
  <div class="stalls">${stalls}</div>
  <div class="storage">
    <div class="storage-label"><span>საწყობი</span><b class="num ${over ? 'bad' : ''}">${num(used + totals.space)} / ${num(stats.storage)}</b></div>
    <div class="storage-bar"><i style="width:${pctUsed}%"></i><i class="cart" style="width:${pctCart}%"></i></div>
  </div>
  <table class="stock-table"><thead><tr><th>პროდუქტი</th><th>გაქვთ</th><th>შეკვრა</th><th>შეკვეთა</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="cart-bar">
    <button class="btn btn-ghost btn-sm" data-action="fill-cart">${icon('wand')} 3 დღის მარაგი</button>
    <button class="btn btn-ghost btn-sm" data-action="clear-cart">გასუფთავება</button>
    <span class="cart-total">სულ <b class="num">${money(totals.cost)}</b></span>
    <button class="btn btn-gold" data-action="buy-cart" ${totals.cost <= 0 || over || totals.cost > game.cash ? 'disabled' : ''}>${icon('check')} ყიდვა</button>
  </div>
  ${over ? `<p class="warn">${icon('alert')} საწყობში არ ეტევა — დაამატეთ თარო/მაცივარი ან შეამცირეთ შეკვეთა.</p>` : ''}
  <label class="toggle"><input type="checkbox" data-action="toggle-restock" ${branch.autoRestock ? 'checked' : ''}/><span></span>
    ავტომატური შევსება (${manager ? '<b class="good">მენეჯერი ავსებს</b>' : 'სჭირდება მენეჯერი'}) — ${esc(ctx.suppliers[branch.supplier]?.name ?? '')}-დან</label>`;
}

/* ---------------- menu / prices ---------------- */
function menuPanel(game, ctx, ui, branch) {
  const type = ctx.types[branch.type];
  const district = ctx.districts[ctx.properties[branch.propertyKey].district];
  const elasticity = elasticityFor(type, district);
  const rows = type.products
    .map((product) => {
      const price = branch.prices[product.key] ?? product.price;
      const unitCost = Object.entries(product.recipe).reduce((sum, [key, need]) => {
        const stockItem = type.stock.find((s) => s.key === key);
        return sum + need * (branch.stock[key]?.avgCost ?? stockItem.cost);
      }, 0);
      const margin = price > 0 ? (price - unitCost) / price : 0;
      const ratio = price / product.price;
      const pull = priceFactor(ratio, elasticity);
      const canMake = makeable(product, branch.stock);
      return `<div class="price-row">
        <div class="pr-name"><b>${esc(product.name)}</b><small>ბაზარი ${money(product.price)} · თვითღირ. ${money(unitCost, 2)}</small></div>
        <input type="range" min="${(product.price * 0.5).toFixed(1)}" max="${(product.price * 2).toFixed(1)}" step="0.1" value="${price}" data-action="price" data-key="${product.key}" aria-label="${esc(product.name)} ფასი"/>
        <div class="pr-price num" id="price-${product.key}">${money(price, 2)}</div>
        <div class="pr-meta">
          <span class="chip ${margin < 0.2 ? 'chip-bad' : 'chip-good'}">მარჟა ${pct(margin)}</span>
          <span class="demand ${pull >= 1 ? 'good' : pull < 0.75 ? 'bad' : ''}">${icon('people')} მოთხოვნა ${pct(pull)}</span>
          <span class="muted">${Number.isFinite(canMake) ? `მარაგზე: ${num(canMake)}` : ''}</span>
        </div>
      </div>`;
    })
    .join('');
  return `
  <div class="panel-head"><h2>${icon('tag')} მენიუ და ფასები</h2><p class="muted">ძვირი = მეტი მარჟა, მაგრამ ნაკლები მყიდველი. ${esc(district.name)}-ში ფასის მგრძნობელობა: <b>${elasticity > 1.3 ? 'მაღალი' : elasticity > 1 ? 'საშუალო' : 'დაბალი'}</b>.</p></div>
  <div class="price-list">${rows}</div>
  <button class="btn btn-ghost btn-sm" data-action="reset-prices">${icon('back')} საბაზრო ფასებზე დაბრუნება</button>`;
}

/* ---------------- staff ---------------- */
function staffPanel(game, ctx, ui, branch, stats) {
  const type = ctx.types[branch.type];
  const limit = Math.max(3, Math.floor(ctx.properties[branch.propertyKey].size / 8));
  const card = (person, hired) => {
    const role = ROLES[person.role];
    const specialist = person.role === type.specialist;
    return `<div class="id-card ${hired ? 'hired' : ''} ${specialist ? 'spec' : ''}">
      ${avatarSvg(person.name, person.role)}
      <div class="id-body">
        <b>${esc(person.name)}</b>
        <span class="role">${role.name}${specialist ? ` <em class="chip chip-gold">სპეციალისტი</em>` : ''}</span>
        <span class="skill"><span class="meter ${person.skill >= 70 ? 'mint' : person.skill < 45 ? 'coral' : ''}"><i style="width:${person.skill}%"></i></span><b class="num">${person.skill}</b></span>
        <small class="muted">${esc(role.about)}</small>
      </div>
      <div class="id-side"><b class="num">${money(person.wage)}</b><small>/დღე</small>
        ${hired ? `<button class="btn btn-ghost btn-sm danger" data-action="fire" data-id="${person.id}" title="გათავისუფლება (კომპენსაცია: ერთი დღის ხელფასი)" aria-label="გათავისუფლება">${icon('x')}</button>`
          : `<button class="btn btn-mint btn-sm" data-action="hire" data-id="${person.id}" ${branch.staff.length >= limit ? 'disabled' : ''}>${icon('plus')} აყვანა</button>`}
      </div>
    </div>`;
  };
  const roleHint = rolesFor(type).map((key) => ROLES[key].name).join(', ');
  return `
  <div class="panel-head"><h2>${icon('users')} გუნდი <span class="muted">${branch.staff.length}/${limit}</span></h2>
    <p class="muted">როლები: ${roleHint}. მომსახურების სიმძლავრე: <b class="num">${num(stats.service ?? 0)}</b> სტუმარი/დღე · ხელფასები <b class="num">${money(stats.staff?.wages ?? 0)}</b>/დღე</p></div>
  ${stats.noSpecialist ? `<p class="warn">${icon('alert')} ${esc(type.name)}-ს სჭირდება ${ROLES[type.specialist].name} — მის გარეშე ტექნიკა 40%-ით მუშაობს და ხარისხი ეცემა.</p>` : ''}
  <div class="id-list">${branch.staff.length ? branch.staff.map((p) => card(p, true)).join('') : '<p class="muted empty-note">ჯერ არავინ გყავთ.</p>'}</div>
  <h3 class="sub">კანდიდატები <small class="muted">(ახლდება ყოველ 3 დღეში)</small></h3>
  <div class="id-list">${branch.candidates.map((p) => card(p, false)).join('')}</div>`;
}

/* ---------------- marketing ---------------- */
function marketingPanel(game, ctx, ui, branch) {
  const cards = Object.entries(CAMPAIGNS)
    .map(([key, campaign]) => {
      const active = branch.campaigns.find((entry) => entry.key === key);
      return `<div class="campaign ${active ? 'running' : ''}">
        ${icon(key === 'billboard' ? 'eye' : key === 'influencer' ? 'sparkle' : key === 'social' ? 'bell' : 'megaphone')}
        <div><b>${esc(campaign.name)}</b><small>${esc(campaign.about)} ${campaign.days} დღე · +${pct(campaign.awareness)} ცნობადობა/დღე${campaign.visibility ? ` · +${pct(campaign.visibility)} ხილვადობა` : ''}${campaign.reputation ? ` · +${campaign.reputation} რეპუტაცია` : ''}</small></div>
        ${active ? `<span class="chip chip-good">${active.daysLeft} დღე დარჩა</span>` : `<button class="btn btn-gold btn-sm" data-action="campaign" data-key="${key}" ${game.cash < campaign.cost ? 'disabled' : ''}>${money(campaign.cost)}</button>`}
      </div>`;
    })
    .join('');
  return `
  <div class="panel-head"><h2>${icon('megaphone')} მარკეტინგი</h2><p class="muted">ცნობადობა = რამდენმა იცის თქვენ შესახებ. დაბალი ცნობადობით მაღაზიაში ცოტა შემოდის, მომსახურე სტუმრები კი თავად ავრცელებენ ხმას.</p></div>
  <div class="big-meter"><span>ცნობადობა</span><div class="meter sky"><i style="width:${branch.awareness * 100}%"></i></div><b class="num">${pct(branch.awareness)}</b></div>
  <div class="big-meter"><span>რეპუტაცია</span><div class="meter coral"><i style="width:${branch.reputation}%"></i></div><b class="num">${Math.round(branch.reputation)}</b></div>
  <div class="campaigns">${cards}</div>`;
}

/* ---------------- rivals ---------------- */
function rivalsPanel(game, ctx, ui, branch) {
  const type = ctx.types[branch.type];
  const lot = ctx.properties[branch.propertyKey];
  const pressure = competitionPressure(game, ctx, branch, type);
  const total = pressure.total;
  const all = rivalsNear(game, lot);
  const last = game.reports[0]?.branches.find((r) => r.branchId === branch.id);
  const rows = all
    .map(({ rival, distance: dist }) => {
      const same = rival.type === type.key;
      const pull = pressure.rivals.find((entry) => entry.name === rival.name)?.pull ?? 0;
      return `<li class="${same ? 'direct' : ''}" data-action="inspect-rival" data-key="${rival.key}">
        <span class="fit-icon sm" style="background:${ctx.types[rival.type].color}">${icon(rival.type)}</span>
        <span class="rv-name">${rival.famous ? icon('crown', 'crown') : ''}<b>${esc(rival.name)}</b><small>${esc(ctx.types[rival.type].name)} · ${dist < 80 ? 'მეზობლად' : `${dist} მ`}${rival.promoDays > 0 ? ' · <b class="bad">აქცია!</b>' : ''}</small></span>
        <span class="rv-stats"><span>★ <b class="num">${Math.round(rival.reputation)}</b></span><span>ფასი <b class="num">${pct(rival.priceRatio)}</b></span></span>
        ${same ? `<span class="threat"><span class="meter coral"><i style="width:${Math.min(100, pull * 160)}%"></i></span><small>საფრთხე</small></span>` : '<span class="muted small">არ გეცილებათ</span>'}
      </li>`;
    })
    .join('');
  return `
  <div class="panel-head"><h2>${icon('swords')} კონკურენცია</h2><p class="muted">კონკურენტები უბანში. პირდაპირი საფრთხეა მხოლოდ იგივე ბიზნესი — რაც უფრო ახლოს, ცნობილი და იაფია, მით მეტ მომხმარებელს გართმევთ.</p></div>
  <div class="rival-summary">
    <div><small>კონკურენტული წნევა</small><b class="num ${total > 0.8 ? 'bad' : total > 0.3 ? '' : 'good'}">${total > 0.8 ? 'მაღალი' : total > 0.3 ? 'საშუალო' : total > 0 ? 'დაბალი' : 'არ არის'}</b></div>
    <div><small>გუშინ წაგართვეს</small><b class="num ${last?.lostToRivals ? 'bad' : ''}">${last ? `${num(last.lostToRivals ?? 0)} სტუმარი` : '—'}</b></div>
  </div>
  <ul class="rival-list">${rows || '<li class="muted">კონკურენტი უბანში არ არის.</li>'}</ul>
  ${pressure.rivals.some((r) => r.own) ? `<p class="tip">${icon('info')} თქვენი სხვა ფილიალიც იგივე ბიზნესით ამავე უბანში ერთმანეთს მომხმარებლებს ართმევს.</p>` : ''}`;
}

/* ---------------- reports ---------------- */
function historyChart(history) {
  const days = history.slice(-21);
  if (!days.length) return '<p class="muted empty-note">ისტორია გამოჩნდება პირველი დღის შემდეგ.</p>';
  const max = Math.max(50, ...days.map((d) => Math.abs(d.net)), ...days.map((d) => d.revenue));
  const w = 420;
  const h = 150;
  const mid = h / 2;
  const bw = w / days.length;
  const bars = days
    .map((d, i) => {
      const rh = (d.revenue / max) * (mid - 6);
      const nh = (Math.abs(d.net) / max) * (mid - 6);
      return `<g><rect x="${i * bw + bw * 0.15}" y="${mid - rh}" width="${bw * 0.32}" height="${rh}" rx="2" fill="#3aa3e3" opacity=".55"/>
        <rect x="${i * bw + bw * 0.5}" y="${d.net >= 0 ? mid - nh : mid}" width="${bw * 0.32}" height="${nh}" rx="2" fill="${d.net >= 0 ? '#1fae78' : '#e2474e'}"/>
        <title>დღე ${d.day}: შემოსავალი ${money(d.revenue)}, მოგება ${money(d.net)}</title></g>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="history-chart"><line x1="0" x2="${w}" y1="${mid}" y2="${mid}" stroke="#d8c3a0"/>${bars}</svg>
    <div class="chart-legend"><span><i style="background:#3aa3e3"></i>შემოსავალი</span><span><i style="background:#1fae78"></i>მოგება</span><span><i style="background:#e2474e"></i>ზარალი</span></div>`;
}

function reportsPanel(game, ctx, ui, branch) {
  const rows = game.reports
    .slice(0, 14)
    .map((report) => {
      const mine = report.branches.find((r) => r.branchId === branch.id);
      if (!mine) return '';
      return `<li data-action="view-report" data-day="${report.day}"><span>დღე ${report.day}<small>${esc(report.weekday)}</small></span>
        <span class="num">${money(mine.revenue)}</span><b class="num ${tone(mine.net)}">${signedMoney(Math.round(mine.net))}</b>${icon('arrow')}</li>`;
    })
    .join('');
  const sum = branch.history.reduce((acc, d) => ({ revenue: acc.revenue + d.revenue, net: acc.net + d.net }), { revenue: 0, net: 0 });
  return `
  <div class="panel-head"><h2>${icon('chart')} ანგარიშები</h2><p class="muted">${esc(branch.name)}: ${branch.history.length} დღე · შემოსავალი ${money(sum.revenue)} · მოგება <b class="${tone(sum.net)}">${signedMoney(Math.round(sum.net))}</b></p></div>
  ${historyChart(branch.history)}
  <ul class="report-list">${rows || '<li class="muted">ჯერ ანგარიში არ არის.</li>'}</ul>`;
}

export const TABS = [
  ['build', 'build', 'მოწყობა'],
  ['stock', 'box', 'მარაგი'],
  ['menu', 'tag', 'ფასები'],
  ['staff', 'users', 'გუნდი'],
  ['marketing', 'megaphone', 'რეკლამა'],
  ['rivals', 'swords', 'კონკურენტები'],
  ['reports', 'chart', 'ანგარიშები'],
];

export function panel(tab, game, ctx, ui, branch, stats) {
  const render = { build: buildPanel, stock: stockPanel, menu: menuPanel, staff: staffPanel, marketing: marketingPanel, rivals: rivalsPanel, reports: reportsPanel }[tab] ?? buildPanel;
  return render(game, ctx, ui, branch, stats);
}
