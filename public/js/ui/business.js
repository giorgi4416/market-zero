import { estimatePotential } from '../engine/competition.js';
import { ROLES } from '../engine/rules.js';
import { storefront, GLASS_DEFS } from './art/storefront.js';
import { coach, nextStep } from './hud.js';
import { esc, money, num, stars } from './format.js';
import { icon } from './icons.js';

/** Step 2: a street of five storefronts. Pick one to see the numbers, then confirm. */
export function businessScreen(game, ctx, ui, branch) {
  const lot = ctx.properties[branch.propertyKey];
  const types = ctx.world.businessTypes;
  const selected = ctx.types[ui.pickType] ?? null;
  const street = types
    .map((type, i) => {
      const est = estimatePotential(game, ctx, lot, type.key);
      const x = 20 + i * 176;
      return `<g class="shop ${ui.pickType === type.key ? 'sel' : ''}" data-action="pick-type" data-key="${type.key}">
        <rect x="${x - 8}" y="0" width="156" height="200" rx="12" class="shop-hit"/>
        ${storefront(type, { x, y: 14, lit: ui.pickType === type.key || !ui.pickType })}
        <g transform="translate(${x + 70} 186)"><rect x="-44" y="-11" width="88" height="20" rx="10" fill="#1d2433"/>
        <text y="4" text-anchor="middle" font-size="11" font-weight="800" fill="#ffd77a">${'★'.repeat(est.stars)}<tspan fill="#55607a">${'★'.repeat(5 - est.stars)}</tspan></text></g>
      </g>`;
    })
    .join('');

  let detail = `<div class="biz-detail paper empty">${icon('arrow')} აირჩიეთ ვიტრინა ქუჩაზე — ნახავთ, რამდენს მოიტანს ეს ბიზნესი <b>${esc(lot.name)}</b>-ში.</div>`;
  if (selected) {
    const est = estimatePotential(game, ctx, lot, selected.key);
    const required = selected.required.map(({ key, count }) => ({ def: ctx.furniture[key], count }));
    const setup = required.reduce((sum, { def, count }) => sum + def.cost * count, 0);
    detail = `
    <div class="biz-detail paper enter" style="--accent:${selected.color}">
      <div class="biz-head">
        <span class="fit-icon lg" style="background:${selected.color}">${icon(selected.key)}</span>
        <div><h2>${esc(selected.name)}</h2><p class="muted">${esc(selected.tagline)}</p></div>
        <div class="biz-stars">${stars(est.stars, icon)}<small>ამ ლოკაციაზე</small></div>
      </div>
      <div class="biz-cols">
        <div>
          <h3>პროგნოზი (კარგად მართვისას)</h3>
          <div class="lot-facts three">
            <div><small>სტუმარი/დღე</small><b class="num">~${num(est.customers)}</b></div>
            <div><small>შემოსავალი/დღე</small><b class="num">~${money(est.revenue)}</b></div>
            <div><small>კონკურენტი უბანში</small><b class="num ${est.rivals ? 'bad' : 'good'}">${est.rivals}</b></div>
          </div>
          <h3>მენიუ / ასორტიმენტი</h3>
          <ul class="menu-preview">${selected.products.map((p) => `<li><span>${esc(p.name)}</span><b class="num">${money(p.price)}</b></li>`).join('')}</ul>
        </div>
        <div>
          <h3>აუცილებელი აღჭურვილობა</h3>
          <ul class="menu-preview">${required.map(({ def, count }) => `<li><span>${esc(def.name)}${count > 1 ? ` ×${count}` : ''}</span><b class="num">${money(def.cost * count)}</b></li>`).join('')}
            <li class="total"><span>სულ მინიმუმ</span><b class="num">${money(setup)}</b></li></ul>
          <p class="tip">${icon('users')} სპეციალისტი: <b>${ROLES[selected.specialist].name}</b>. ${selected.seated ? 'სტუმრებს სჭირდებათ მაგიდები.' : 'მაგიდები არ სჭირდება.'}</p>
          ${setup > game.cash ? `<p class="warn">${icon('alert')} აღჭურვილობისთვის გაკლიათ ${money(setup - game.cash)} — მაინც შეგიძლიათ აირჩიოთ, მაგრამ ჯერ ვერ გახსნით.</p>` : ''}
        </div>
      </div>
      <button class="btn btn-gold btn-lg wide" data-action="confirm-type" data-key="${selected.key}">${icon('check')} ვხსნი: ${esc(selected.name)}</button>
    </div>`;
  }

  return `
  <section class="business-screen">
    <div class="biz-top">
      <div><div class="drawer-kicker">${icon('map')} ${esc(ctx.districts[lot.district].name)} · ${lot.size} მ²</div><h1>${esc(lot.name)} — რა გაიხსნება აქ?</h1></div>
      ${coach(nextStep(game, ctx, branch))}
    </div>
    <div class="street">
      <svg viewBox="0 0 900 210" class="street-svg" role="group" aria-label="ბიზნესის ტიპები"><defs>${GLASS_DEFS}</defs>
        <rect x="0" y="190" width="900" height="20" fill="#3a4560"/>${street}</svg>
    </div>
    ${detail}
  </section>`;
}
