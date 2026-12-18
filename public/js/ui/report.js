import { WEATHER } from '../engine/rules.js';
import { esc, money, num, signedMoney, tone } from './format.js';
import { icon, WEATHER_ICON } from './icons.js';

function funnel(r) {
  const steps = [
    ['დაინტერესდა', r.interested ?? 0, ''],
    ['შემოვიდა', r.visitors, r.lostToRivals ? `−${num(r.lostToRivals)} კონკურენტებთან` : ''],
    ['მოემსახურეთ', r.served, r.lostToCapacity ? `−${num(r.lostToCapacity)} რიგის გამო` : ''],
    ['იყიდა', r.buyers, r.lostToStock ? `−${num(r.lostToStock)} მარაგის გამო` : ''],
  ];
  const max = Math.max(1, ...steps.map((s) => s[1]));
  return `<div class="funnel">${steps
    .map(([label, value, loss], i) => `<div class="f-step" style="--w:${Math.max(8, (value / max) * 100)}%;--i:${i}"><span class="f-bar"><b class="num">${num(value)}</b></span><span class="f-label">${label}</span>${loss ? `<em class="bad">${loss}</em>` : ''}</div>`)
    .join('')}</div>`;
}

function waterfall(t) {
  const rows = [
    ['შემოსავალი', t.revenue, 'rev'],
    ['პროდუქტის თვითღირებულება', -t.cogs],
    ['ხელფასები', -t.wages],
    ['კომუნალური', -t.utilities],
    ['ფართის მოვლა', -t.upkeep],
    ['მარკეტინგი', -t.marketing],
    ['გაფუჭება', -t.spoilage],
  ].filter(([, value], i) => i === 0 || Math.abs(value) > 0.004);
  const max = Math.max(1, t.revenue, ...rows.map(([, v]) => Math.abs(v)));
  return `<div class="waterfall">${rows
    .map(([label, value, cls], i) => `<div class="w-row" style="--i:${i}"><span>${label}</span><span class="w-track"><i class="${cls ?? 'cost'}" style="width:${(Math.abs(value) / max) * 100}%"></i></span><b class="num ${value < 0 ? 'bad' : ''}">${value < 0 ? '−' : ''}${money(Math.abs(value))}</b></div>`)
    .join('')}
    <div class="w-row total"><span>წმინდა მოგება</span><span></span><b class="num ${tone(t.net)}">${signedMoney(Math.round(t.net))}</b></div></div>`;
}

function branchSection(r, ctx, many) {
  const type = r.type ? ctx.types[r.type] : null;
  const sold = type
    ? type.products
        .filter((p) => r.sold?.[p.key])
        .map((p) => `<li><span>${esc(p.name)}</span><b class="num">${num(r.sold[p.key])}</b></li>`)
        .join('')
    : '';
  const insights = r.insights
    .map((n) => `<li class="${n.tone}">${icon(n.tone === 'good' ? 'check' : n.tone === 'bad' ? 'alert' : 'info')}<span>${esc(n.text)}</span>${n.tab ? `<button class="btn btn-sm btn-ghost" data-action="fix" data-tab="${n.tab}" data-id="${r.branchId}">გამოსწორება ${icon('arrow')}</button>` : ''}</li>`)
    .join('');
  return `
  <section class="rep-branch">
    <header>${type ? `<span class="fit-icon sm" style="background:${type.color}">${icon(type.key)}</span>` : icon('store')}<b>${esc(r.name)}</b>
      ${r.open ? `<span class="chip">${icon('star')} ${r.reputation} ${r.reputationChange ? `<em class="${tone(r.reputationChange)}">${r.reputationChange > 0 ? '+' : ''}${r.reputationChange}</em>` : ''}</span>` : '<span class="chip">დახურული</span>'}
      ${many ? `<b class="num ${tone(r.net)} right">${signedMoney(Math.round(r.net))}</b>` : ''}</header>
    ${r.open ? `<div class="rep-grid">${funnel(r)}<div><h4>გაყიდული</h4><ul class="sold">${sold || '<li class="muted">არაფერი გაიყიდა</li>'}</ul></div></div>` : ''}
    ${insights ? `<ul class="insights">${insights}</ul>` : ''}
  </section>`;
}

/** The end-of-day report: big net result, P&L waterfall, funnel per branch, advice and news. */
export function reportOverlay(report, game, ctx) {
  const t = report.totals;
  const weather = WEATHER.find((w) => w.key === report.weather);
  const news = game.news.filter((n) => n.day === report.day).slice(0, 4);
  const profit = t.net >= 0;
  return `
  <div class="overlay report-overlay" data-action="close-report-bg">
    <article class="report paper ${profit ? 'profit' : 'loss'}" role="dialog" aria-label="დღის ანგარიში">
      <header class="rep-head">
        <div><small>${icon('report')} დღის ანგარიში</small><h2>დღე ${report.day} · ${esc(report.weekday)}</h2>
          <span class="chip">${icon(WEATHER_ICON[weather.key])} ${weather.name}</span>${report.festival ? `<span class="chip chip-gold">${icon('sparkle')} ფესტივალი: ${esc(ctx.districts[report.festival].name)}</span>` : ''}</div>
        <div class="rep-net">
          <small>${profit ? 'მოგება' : 'ზარალი'}</small>
          <b class="num countup ${profit ? 'good' : 'bad'}" data-to="${Math.round(t.net)}">${signedMoney(Math.round(t.net))}</b>
          <span class="stamp">${profit ? 'PROFIT' : 'LOSS'}</span>
        </div>
      </header>
      <div class="rep-top">
        <div class="rep-kpis">
          <div><small>შემოსავალი</small><b class="num">${money(t.revenue)}</b></div>
          <div><small>სტუმრები</small><b class="num">${num(t.visitors)}</b></div>
          <div><small>მყიდველები</small><b class="num">${num(t.buyers)}</b></div>
          <div><small>ბალანსი</small><b class="num">${money(report.cashAfter)}</b></div>
        </div>
        ${waterfall(t)}
        ${t.investments > 0 ? `<p class="muted small">${icon('info')} ინვესტიციები (ფართი, ავეჯი, მარაგი): ${money(t.investments)} — ეს ხარჯი არ არის, ქონებაა; მოგებაში არ ითვლება.</p>` : ''}
      </div>
      ${report.branches.map((r) => branchSection(r, ctx, report.branches.length > 1)).join('')}
      ${news.length ? `<section class="rep-news"><h4>${icon('bell')} ქალაქის ამბები</h4>${news.map((n) => `<p class="${n.tone}">${esc(n.text)}</p>`).join('')}</section>` : ''}
      <footer><button class="btn btn-gold btn-lg" data-action="close-report">${icon('sun')} დღე ${report.day + 1} — გაგრძელება</button></footer>
    </article>
  </div>`;
}

export function gameOverOverlay(game) {
  return `
  <div class="overlay">
    <article class="report paper loss gameover" role="dialog">
      <h2>${icon('alert')} გაკოტრება</h2>
      <p>ბალანსი ჩამოვიდა ${money(game.cash)}-მდე. ბანკმა კომპანიის ანგარიშები გაყინა.</p>
      <div class="rep-kpis">
        <div><small>დღეები</small><b class="num">${game.day - 1}</b></div>
        <div><small>სულ შემოსავალი</small><b class="num">${money(game.totals.revenue)}</b></div>
        <div><small>მომხმარებლები</small><b class="num">${num(game.totals.customers)}</b></div>
      </div>
      <footer><button class="btn btn-gold btn-lg" data-action="restart">${icon('sparkle')} ახალი თამაში</button></footer>
    </article>
  </div>`;
}
