import { readiness, storeStats } from '../engine/stats.js';
import { isoStoreSvg } from './art/iso-store.js';
import { coach, nextStep } from './hud.js';
import { esc, num, pct } from './format.js';
import { icon } from './icons.js';
import { panel, TABS } from './panels.js';

const BOTTLENECK = { equipment: 'ტექნიკა', staff: 'პერსონალი', seats: 'ადგილები' };

function readinessCard(branch, ctx) {
  const check = readiness(branch, ctx);
  const items = check.items
    .map((item) => `<li class="${item.done ? 'done' : ''}" ${item.tab && !item.done ? `data-action="tab" data-tab="${item.tab}"` : ''}>${icon(item.done ? 'check' : 'x')}<span>${esc(item.label)}</span>${item.hint ? `<small>${item.hint}</small>` : ''}</li>`)
    .join('');
  return `
  <div class="ready-card ${check.ready ? 'ready' : ''}">
    <div class="ready-head">${icon('store')}<b>${branch.status === 'closed' ? 'მაღაზია დახურულია' : 'გახსნის ჩამონათვალი'}</b></div>
    <ul>${items}</ul>
    <button class="btn ${check.ready ? 'btn-mint' : 'btn-night'} btn-lg wide" data-action="open-branch" ${check.ready ? '' : 'disabled'}>${icon('bolt')} მაღაზიის გახსნა</button>
  </div>`;
}

/** The store: tool rail, isometric interior, the active panel, and a stats strip. */
export function storeScreen(game, ctx, ui, branch) {
  const stats = storeStats(branch, ctx);
  const type = ctx.types[branch.type];
  const lot = ctx.properties[branch.propertyKey];
  const district = ctx.districts[lot.district];
  const last = game.reports[0]?.branches.find((r) => r.branchId === branch.id);
  const walkers = branch.status === 'open' ? Math.max(2, Math.min(7, Math.ceil((last?.visitors ?? 60) / 45))) : 0;
  const open = branch.status === 'open';
  const rail = TABS.map(
    ([key, ic, label]) => `<button class="rail-btn ${ui.tab === key ? 'active' : ''}" data-action="tab" data-tab="${key}" title="${label}">${icon(ic)}<span>${label}</span></button>`
  ).join('');
  const hint = ui.placing
    ? `<div class="stage-hint">${icon('build')} დააჭირეთ თავისუფალ უჯრას: <b>${esc(ctx.furniture[ui.placing].name)}</b> <button class="btn btn-sm btn-ghost" data-action="cancel-place">გაუქმება (Esc)</button></div>`
    : ui.moving
      ? `<div class="stage-hint">${icon('move')} აირჩიეთ ახალი ადგილი <button class="btn btn-sm btn-ghost" data-action="cancel-place">გაუქმება (Esc)</button></div>`
      : '';
  const news = game.news
    .slice(0, 4)
    .map((n) => `<span class="news-item ${n.tone}">${icon(n.tone === 'good' ? 'check' : n.tone === 'bad' ? 'alert' : 'bell')}დღე ${n.day}: ${esc(n.text)}</span>`)
    .join('');

  return `
  <section class="store-screen">
    <nav class="rail">${rail}</nav>
    <div class="stage">
      <div class="stage-top">
        <div class="stage-title">
          <span class="fit-icon" style="background:${type.color}">${icon(type.key)}</span>
          <div><h1>${esc(branch.name)}</h1><small>${esc(type.name)} · ${esc(district.name)} · ${lot.size} მ²</small></div>
          <span class="open-sign ${open ? 'on' : ''}">${open ? 'OPEN' : 'CLOSED'}</span>
        </div>
        ${open ? `<button class="btn btn-ghost btn-sm" data-action="close-branch">${icon('lock')} დახურვა</button>` : ''}
      </div>
      ${coach(nextStep(game, ctx, branch))}
      <div class="stage-canvas ${ui.placing || ui.moving ? 'placing' : ''}">
        ${isoStoreSvg({ branch, ctx, selectedId: ui.selected, placing: ui.placing || (ui.moving ? branch.furniture.find((f) => f.id === ui.selected)?.key : null), walkersCount: walkers })}
        ${hint}
        ${open ? '' : readinessCard(branch, ctx)}
      </div>
      <div class="stats-strip">
        <div><small>სიმძლავრე/დღე</small><b class="num">${num(stats.capacity)}</b><em>ზღვარი: ${BOTTLENECK[stats.bottleneck] ?? '—'}</em></div>
        <div><small>ხარისხი</small><b class="num">${stats.quality}</b><span class="meter mint"><i style="width:${stats.quality}%"></i></span></div>
        <div><small>სისუფთავე</small><b class="num">${stats.hygiene}</b><span class="meter sky"><i style="width:${stats.hygiene}%"></i></span></div>
        <div><small>საწყობი</small><b class="num">${num(stats.storageUsed)}/${num(stats.storage)}</b><span class="meter"><i style="width:${Math.min(100, (stats.storageUsed / stats.storage) * 100)}%"></i></span></div>
        <div><small>რეპუტაცია</small><b class="num">${Math.round(branch.reputation)}</b><span class="meter coral"><i style="width:${branch.reputation}%"></i></span></div>
        <div><small>ცნობადობა</small><b class="num">${pct(branch.awareness)}</b><span class="meter sky"><i style="width:${branch.awareness * 100}%"></i></span></div>
      </div>
      <div class="ticker"><div class="ticker-track">${news}</div></div>
    </div>
    <aside class="side-panel paper scroll" id="side-panel">${panel(ui.tab, game, ctx, ui, branch, stats)}</aside>
  </section>`;
}
