import { estimatePotential, rivalsNear } from '../engine/competition.js';
import { distance } from '../engine/state.js';
import { cityMapSvg } from './art/city-map.js';
import { coach, nextStep } from './hud.js';
import { esc, money, num, pct, stars } from './format.js';
import { icon } from './icons.js';

function trafficLabel(value) {
  if (value >= 6500) return 'უზარმაზარი';
  if (value >= 4500) return 'მაღალი';
  if (value >= 3000) return 'საშუალო';
  return 'დაბალი';
}

function lotDrawer(game, ctx, key) {
  const lot = ctx.properties[key];
  const district = ctx.districts[lot.district];
  const owned = game.branches.find((branch) => branch.propertyKey === key);
  const affordable = game.cash >= lot.price;
  const fits = ctx.world.businessTypes
    .map((type) => ({ type, est: estimatePotential(game, ctx, lot, type.key) }))
    .sort((a, b) => b.est.revenue - a.est.revenue);
  const rivals = rivalsNear(game, lot).slice(0, 6);
  const action = owned
    ? `<button class="btn btn-mint btn-lg wide" data-action="goto-branch" data-id="${owned.id}">${icon('store')} გადასვლა მაღაზიაში</button>`
    : `<button class="btn btn-gold btn-lg wide" data-action="buy-lot" data-key="${key}" ${affordable ? '' : 'disabled'}>${icon('coin')} ყიდვა — ${money(lot.price)}</button>
       ${affordable ? '' : `<p class="warn">${icon('alert')} არ გყოფნით ${money(lot.price - game.cash)}.</p>`}`;
  return `
  <aside class="drawer paper enter" style="--accent:${district.color}">
    <button class="icon-btn drawer-close" data-action="close-drawer" aria-label="დახურვა">${icon('x')}</button>
    <div class="drawer-kicker" style="color:${district.color}">${icon('map')} ${esc(district.name)}</div>
    <h2>${esc(lot.name)}</h2>
    <p class="muted">${esc(lot.note)}</p>
    <div class="lot-facts">
      <div><small>ფასი</small><b class="num">${money(lot.price)}</b></div>
      <div><small>ფართი</small><b class="num">${lot.size} მ² <em>${lot.gridW}×${lot.gridH}</em></b></div>
      <div><small>გამვლელები/დღე</small><b class="num">${num(lot.footTraffic)}</b><em>${trafficLabel(lot.footTraffic)}</em></div>
      <div><small>ხილვადობა</small><b class="num">${pct(lot.visibility)}</b></div>
      <div><small>მოვლა/დღე</small><b class="num">${money(lot.upkeep)}</b></div>
      <div><small>შემოსავლის დონე</small><b class="num">×${district.incomeLevel}</b></div>
    </div>
    <h3>რა ბიზნესი ივარგებს აქ?</h3>
    <ul class="fit-list">
      ${fits
        .map(
          ({ type, est }) => `<li>
          <span class="fit-icon" style="background:${type.color}">${icon(type.key)}</span>
          <span class="fit-name">${esc(type.name)}<small>~${num(est.customers)} სტუმარი · ~${money(est.revenue)}/დღე${est.rivals ? ` · ${est.rivals} კონკ.` : ''}</small></span>
          ${stars(est.stars, icon)}
        </li>`
        )
        .join('')}
    </ul>
    <h3>კონკურენტები უბანში</h3>
    ${
      rivals.length
        ? `<ul class="rival-mini">${rivals
            .map(
              ({ rival, distance: dist }) => `<li data-action="select-rival" data-key="${rival.key}">
            <span class="fit-icon sm" style="background:${ctx.types[rival.type].color}">${icon(rival.type)}</span>
            <span>${rival.famous ? icon('crown', 'crown') : ''}${esc(rival.name)}<small>${esc(ctx.types[rival.type].name)} · ${dist < 80 ? '<b class="bad">მეზობლად</b>' : `${dist} მ`}</small></span>
            <b class="num">${Math.round(rival.reputation)}★</b></li>`
            )
            .join('')}</ul>`
        : '<p class="muted">უბანში კონკურენტი არ ჩანს.</p>'
    }
    <div class="drawer-foot">${action}</div>
  </aside>`;
}

function rivalDrawer(game, ctx, key) {
  const rival = game.competitors.find((entry) => entry.key === key);
  if (!rival) return '';
  const type = ctx.types[rival.type];
  const district = ctx.districts[rival.district];
  const nearMine = game.branches
    .map((branch) => ({ branch, dist: Math.round(distance(ctx.properties[branch.propertyKey], rival)) }))
    .filter(({ branch }) => ctx.properties[branch.propertyKey].district === rival.district)
    .sort((a, b) => a.dist - b.dist);
  const threat = rival.reputation >= 75 ? 'მაღალი' : rival.reputation >= 55 ? 'საშუალო' : 'დაბალი';
  return `
  <aside class="drawer paper enter" style="--accent:${type.color}">
    <button class="icon-btn drawer-close" data-action="close-drawer" aria-label="დახურვა">${icon('x')}</button>
    <div class="drawer-kicker" style="color:${type.color}">${icon('swords')} კონკურენტი · ${esc(district.name)}</div>
    <h2>${rival.famous ? icon('crown', 'crown') : ''}${esc(rival.name)}</h2>
    <p class="muted">${esc(type.name)}${rival.famous ? ' · ქალაქში ცნობილი ბრენდი — ძლიერად იზიდავს მომხმარებლებს.' : ''}</p>
    ${rival.active ? '' : `<p class="chip chip-good">${icon('check')} დაიხურა</p>`}
    <div class="rival-bars">
      <label>რეპუტაცია <b class="num">${Math.round(rival.reputation)}</b></label><div class="meter coral"><i style="width:${rival.reputation}%"></i></div>
      <label>ინტერიერი <b class="num">${Math.round(rival.appeal)}</b></label><div class="meter sky"><i style="width:${rival.appeal}%"></i></div>
      <label>ფასები ბაზართან <b class="num">${pct(rival.priceRatio)}</b></label><div class="meter"><i style="width:${Math.min(100, rival.priceRatio * 60)}%"></i></div>
      <label>ფინანსური მდგომარეობა <b class="num">${Math.round(rival.health)}</b></label><div class="meter mint"><i style="width:${rival.health}%"></i></div>
    </div>
    <div class="lot-facts">
      <div><small>საფრთხე</small><b>${threat}</b></div>
      <div><small>აქცია</small><b>${rival.promoDays > 0 ? `${rival.promoDays} დღე` : 'არა'}</b></div>
    </div>
    ${
      nearMine.length
        ? `<h3>თქვენი ფილიალები ახლოს</h3><ul class="rival-mini">${nearMine
            .map(({ branch, dist }) => `<li data-action="goto-branch" data-id="${branch.id}">${icon('store')}<span>${esc(branch.name)}<small>${branch.type === rival.type ? '<b class="bad">იგივე ბიზნესი — პირდაპირი კონკურენცია</b>' : 'სხვა ბიზნესი — არ გეცილებათ'}</small></span><b class="num">${dist} მ</b></li>`)
            .join('')}</ul>`
        : ''
    }
    <p class="tip">${icon('info')} კონკურენტი მომხმარებლებს მხოლოდ <b>იგივე ტიპის</b> ბიზნესს ართმევს. რაც უფრო ახლოსაა, მით მეტს. დაბალი ფასი, კარგი ინტერიერი და რეკლამა მას აჯობებს — თუ დიდხანს წააგებს, დაიხურება.</p>
  </aside>`;
}

/** City map with lots for sale, rivals, and a details drawer. */
export function cityScreen(game, ctx, ui) {
  const drawer = ui.lot ? lotDrawer(game, ctx, ui.lot) : ui.rival ? rivalDrawer(game, ctx, ui.rival) : '';
  const legend = ctx.world.districts.map((d) => `<span><i style="background:${d.color}"></i>${esc(d.name)}</span>`).join('');
  return `
  <section class="city-screen ${drawer ? 'with-drawer' : ''}">
    <div class="city-main">
      <div class="city-top">
        <div><h1>ქალაქის რუკა</h1><p class="muted">დააჭირეთ ლოტს (SALE) ან კონკურენტს დეტალებისთვის. ${icon('crown', 'crown')} = ცნობილი ბრენდი.</p></div>
        ${coach(nextStep(game, ctx, null))}
      </div>
      <div class="map-wrap">${cityMapSvg({ ctx, state: game, selectedLot: ui.lot, selectedRival: ui.rival, cash: game.cash })}</div>
      <div class="legend">${legend}</div>
    </div>
    ${drawer}
  </section>`;
}
