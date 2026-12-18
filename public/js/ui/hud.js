import { readiness } from '../engine/stats.js';
import { WEATHER, WEEKDAYS } from '../engine/rules.js';
import { weekdayIndex } from '../engine/state.js';
import { esc, money, num } from './format.js';
import { icon, WEATHER_ICON } from './icons.js';

/** Top bar: company, cash, calendar, weather, reputation, END DAY; branch tabs underneath. */
export function hud(game, ctx, ui) {
  const weather = WEATHER.find((entry) => entry.key === game.today.weather);
  const festival = game.today.festival ? ctx.districts[game.today.festival] : null;
  const open = game.branches.filter((branch) => branch.status === 'open');
  const reputation = open.length ? Math.round(open.reduce((sum, branch) => sum + branch.reputation, 0) / open.length) : null;
  const tabs = game.branches
    .map((branch) => {
      const type = branch.type ? ctx.types[branch.type] : null;
      const active = ui.screen !== 'city' && ui.branchId === branch.id;
      return `<button class="branch-tab ${active ? 'active' : ''}" data-action="goto-branch" data-id="${branch.id}">
        <i class="${branch.status === 'open' ? 'open' : ''}"></i>${type ? icon(type.key) : icon('store')}${esc(branch.name)}</button>`;
    })
    .join('');
  return `
  <header class="hud">
    <div class="hud-brand">
      <span class="coin">M0</span>
      <div><div class="hud-company">${esc(game.companyName)}</div><div class="hud-sub">Market Zero</div></div>
    </div>
    <div class="hud-stats">
      <div class="hud-stat hud-cash" id="hud-cash"><small>${icon('coin')} ბალანსი</small><b class="num ${game.cash < 0 ? 'bad' : ''}">${money(game.cash)}</b></div>
      <div class="hud-stat"><small>${icon('calendar')} დღე ${game.day}</small><b>${WEEKDAYS[weekdayIndex(game.day)]}</b></div>
      <div class="hud-stat"><small>${icon(WEATHER_ICON[weather.key])} ამინდი</small><b>${weather.name}</b>${festival ? `<span class="festival">${icon('sparkle')} ფესტივალი: ${esc(festival.name)}</span>` : ''}</div>
      <div class="hud-stat"><small>${icon('star')} რეპუტაცია</small><b class="num">${reputation === null ? '—' : num(reputation)}</b></div>
    </div>
    <div class="hud-actions">
      <button class="btn btn-ghost ${ui.screen === 'city' ? 'active' : ''}" data-action="goto-city">${icon('map')} ქალაქი</button>
      <button class="btn btn-gold btn-lg end-day ${open.length ? '' : 'calm'}" data-action="end-day" ${game.gameOver ? 'disabled' : ''}>${icon('moon')} დღის დასრულება</button>
    </div>
  </header>
  <nav class="branch-tabs">${tabs}<button class="branch-tab add" data-action="goto-city">${icon('plus')} ახალი ფართი</button></nav>`;
}

/** The single next thing to do, shown as a banner so a new player is never lost. */
export function nextStep(game, ctx, branch) {
  if (!game.branches.length) return { text: '<b>ნაბიჯი 1:</b> აირჩიეთ ფართი რუკაზე — შეადარეთ ფასი, ნაკადი და კონკურენცია.', icon: 'map' };
  if (branch && !branch.type) return { text: '<b>ნაბიჯი 2:</b> აირჩიეთ, რა ბიზნესი გაიხსნება ამ ფართში.', icon: 'store' };
  if (branch && branch.status !== 'open') {
    const check = readiness(branch, ctx);
    const missing = check.items.find((item) => !item.done);
    if (missing) {
      const step = { build: '<b>ნაბიჯი 3 — მოწყობა:</b>', staff: '<b>გუნდი:</b>', stock: '<b>ნაბიჯი 4 — მარაგი:</b>' }[missing.tab] ?? '';
      return { text: `${step} ${esc(missing.label)}${missing.hint ? ` (${missing.hint})` : ''}`, icon: missing.tab === 'stock' ? 'box' : missing.tab === 'staff' ? 'users' : 'build', tab: missing.tab };
    }
    return { text: '<b>ნაბიჯი 5:</b> ყველაფერი მზადაა — დააყენეთ ფასები და <b>გახსენით მაღაზია!</b>', icon: 'check', tab: 'menu' };
  }
  if (branch && branch.status === 'open' && !game.reports.length) return { text: 'მაღაზია ღიაა. დააჭირეთ <b>დღის დასრულებას</b> — ნახავთ შემოსავალს, ხარჯებს და მოგებას.', icon: 'moon' };
  return null;
}

export function coach(step) {
  if (!step) return '';
  const button = step.tab ? `<button class="btn btn-sm btn-gold" data-action="tab" data-tab="${step.tab}">გადასვლა ${icon('arrow')}</button>` : '';
  return `<div class="coach">${icon(step.icon)}<span>${step.text}</span>${button}</div>`;
}
