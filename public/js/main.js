import * as act from './engine/actions.js';
import { endDay } from './engine/simulate.js';
import { createGame, findBranch, indexWorld } from './engine/state.js';
import { businessScreen } from './ui/business.js';
import { cityScreen } from './ui/city.js';
import { esc, money, signedMoney } from './ui/format.js';
import { hud } from './ui/hud.js';
import { icon } from './ui/icons.js';
import { suggestOrder } from './ui/panels.js';
import { gameOverOverlay, reportOverlay } from './ui/report.js';
import { storeScreen } from './ui/store.js';
import { titleScreen } from './ui/title.js';

/*
 * MARKET ZERO client. The whole game lives in the `game` variable below — in memory only.
 * Nothing is written to localStorage, sessionStorage, cookies or the server: a refresh is a new game.
 */
const app = document.getElementById('app');
const toastBox = document.getElementById('toasts');

let ctx = null;
let source = null;
let game = null;
let ui = freshUi();
let lastScreenKey = '';
let lastTabKey = '';
let lastSelected = null;
let pendingCashDelta = 0;

function freshUi() {
  return { screen: 'title', branchId: null, tab: 'build', lot: null, rival: null, pickType: null, placing: null, selected: null, moving: false, buildCat: 'all', supplier: null, cart: {}, report: null };
}

/* ---------------- rendering ---------------- */
function currentBranch() {
  return game && ui.branchId ? findBranch(game, ui.branchId) : null;
}

function screenHtml() {
  if (!game || ui.screen === 'title') return titleScreen(ctx, source);
  const branch = currentBranch();
  let body;
  if (ui.screen === 'business' && branch && !branch.type) body = businessScreen(game, ctx, ui, branch);
  else if (ui.screen === 'store' && branch?.type) body = storeScreen(game, ctx, ui, branch);
  else body = cityScreen(game, ctx, ui);
  let overlay = '';
  if (ui.report) overlay = reportOverlay(ui.report, game, ctx);
  else if (game.gameOver) overlay = gameOverOverlay(game);
  return `<div class="game">${hud(game, ctx, ui)}<main class="game-body">${body}</main></div>${overlay}`;
}

function render() {
  const keep = [...app.querySelectorAll('.scroll, .drawer, .side-panel, .map-wrap')].map((el) => [el.className.split(' ')[0], el.scrollTop, el.scrollLeft]);
  const screenKey = `${ui.screen}:${ui.branchId}`;
  const tabKey = `${screenKey}:${ui.tab}`;
  app.innerHTML = screenHtml();
  for (const [cls, top, left] of keep) {
    const el = app.querySelector(`.${cls}`);
    if (el) {
      el.scrollTop = top;
      el.scrollLeft = left;
    }
  }
  if (screenKey !== lastScreenKey) {
    app.querySelector('.game-body > section')?.classList.add('enter');
    lastScreenKey = screenKey;
    lastTabKey = tabKey;
  } else if (tabKey !== lastTabKey) {
    const side = app.querySelector('.side-panel');
    side?.classList.add('enter');
    side?.scrollTo(0, 0);
    lastTabKey = tabKey;
  }
  if (ui.selected && ui.selected !== lastSelected) app.querySelector('.side-panel')?.scrollTo(0, 0);
  lastSelected = ui.selected;
  if (pendingCashDelta) {
    const cash = document.getElementById('hud-cash');
    if (cash) cash.insertAdjacentHTML('beforeend', `<span class="cash-float ${pendingCashDelta > 0 ? 'good' : 'bad'}">${signedMoney(Math.round(pendingCashDelta))}</span>`);
    pendingCashDelta = 0;
  }
  const countup = app.querySelector('.countup:not(.done)');
  if (countup) animateCount(countup);
}

function animateCount(el) {
  el.classList.add('done');
  const to = Number(el.dataset.to);
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 900);
    el.textContent = signedMoney(Math.round(to * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function toast(text, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `${icon(kind === 'good' ? 'check' : kind === 'bad' ? 'alert' : 'info')}<span>${esc(text)}</span>`;
  toastBox.append(el);
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 260);
  }, 2600);
  while (toastBox.children.length > 3) toastBox.firstElementChild.remove();
}

/** Runs an engine action, reports its error, tracks the cash change for the HUD animation. */
function run(fn, success) {
  const before = game.cash;
  const result = fn();
  if (!result.ok) {
    toast(result.error, 'bad');
    return result;
  }
  pendingCashDelta += game.cash - before;
  if (success) toast(typeof success === 'function' ? success(result) : success, 'good');
  return result;
}

/* ---------------- navigation ---------------- */
function gotoBranch(id, tab) {
  const branch = findBranch(game, id);
  if (!branch) return;
  if (ui.branchId !== id) {
    ui.cart = {};
    ui.supplier = null;
  }
  ui.branchId = id;
  ui.screen = branch.type ? 'store' : 'business';
  ui.placing = null;
  ui.moving = false;
  ui.selected = null;
  ui.pickType = null;
  if (tab) ui.tab = tab;
}

function startGame(name) {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  game = createGame(ctx.world, { seed, companyName: name.trim().slice(0, 24) || 'ჩემი კომპანია' });
  ui = freshUi();
  ui.screen = 'city';
  render();
  toast('ახალი თამაში: 50 000 ₾ ბალანსზე. აირჩიეთ ფართი რუკაზე.', 'good');
}

/* ---------------- actions ---------------- */
const handlers = {
  'goto-city': () => {
    ui.screen = 'city';
    ui.placing = null;
    ui.moving = false;
  },
  'goto-branch': (d) => gotoBranch(d.id),
  'select-lot': (d) => {
    ui.lot = d.key;
    ui.rival = null;
  },
  'select-rival': (d) => {
    ui.rival = d.key;
    ui.lot = null;
  },
  'inspect-rival': (d) => {
    ui.screen = 'city';
    ui.rival = d.key;
    ui.lot = null;
  },
  'close-drawer': () => {
    ui.lot = null;
    ui.rival = null;
  },
  'buy-lot': (d) => {
    const result = run(() => act.buyProperty(game, ctx, d.key), `ფართი შეძენილია: −${money(ctx.properties[d.key].price)}`);
    if (result.ok) {
      ui.lot = null;
      gotoBranch(result.branchId);
    }
  },
  'pick-type': (d) => {
    ui.pickType = d.key;
  },
  'confirm-type': (d) => {
    const branch = currentBranch();
    const result = run(() => act.chooseBusiness(game, ctx, branch.id, d.key), `${ctx.types[d.key].name} — მოაწყვეთ მაღაზია!`);
    if (result.ok) {
      ui.screen = 'store';
      ui.tab = 'build';
      ui.buildCat = 'all';
    }
  },
  tab: (d) => {
    ui.tab = d.tab;
    ui.placing = null;
    ui.moving = false;
  },
  fix: (d) => {
    ui.report = null;
    gotoBranch(d.id, d.tab);
  },
  'build-cat': (d) => {
    ui.buildCat = d.cat;
  },
  'pick-item': (d) => {
    ui.placing = ui.placing === d.key ? null : d.key;
    ui.moving = false;
    ui.selected = null;
    ui.tab = 'build';
  },
  'cancel-place': () => {
    ui.placing = null;
    ui.moving = false;
  },
  tile: (d, event) => {
    const branch = currentBranch();
    const x = Number(d.x);
    const y = Number(d.y);
    if (ui.placing) {
      const name = ctx.furniture[ui.placing].name;
      const result = run(() => act.placeFurniture(game, ctx, branch.id, ui.placing, x, y), `${name} დაიდგა`);
      if (result.ok && !event.shiftKey) ui.placing = null;
    } else if (ui.moving && ui.selected) {
      const result = run(() => act.moveFurniture(game, branch.id, ui.selected, x, y, ctx));
      if (result.ok) ui.moving = false;
    } else {
      ui.selected = null;
    }
  },
  item: (d) => {
    if (ui.placing) return toast('ეს ადგილი დაკავებულია.', 'bad');
    ui.selected = ui.selected === d.id && !ui.moving ? null : d.id;
    ui.moving = false;
    ui.tab = 'build';
  },
  deselect: () => {
    ui.selected = null;
    ui.moving = false;
  },
  'upgrade-item': () => run(() => act.upgradeFurniture(game, ctx, ui.branchId, ui.selected), (r) => `გაუმჯობესდა — დონე ${r.level}`),
  'move-item': () => {
    ui.moving = !ui.moving;
  },
  'sell-item': () => {
    const result = run(() => act.sellFurniture(game, ui.branchId, ui.selected), (r) => `გაიყიდა: +${money(r.refund)}`);
    if (result.ok) ui.selected = null;
  },
  supplier: (d) => {
    ui.supplier = d.key;
    run(() => act.setSupplier(game, ctx, ui.branchId, d.key));
  },
  'cart-inc': (d) => {
    ui.cart[d.key] = (ui.cart[d.key] ?? 0) + 1;
  },
  'cart-dec': (d) => {
    ui.cart[d.key] = Math.max(0, (ui.cart[d.key] ?? 0) - 1);
  },
  'fill-cart': () => {
    ui.cart = suggestOrder(game, ctx, currentBranch());
    if (!Object.keys(ui.cart).length) toast('მარაგი უკვე საკმარისია (ან საწყობი სავსეა).');
  },
  'clear-cart': () => {
    ui.cart = {};
  },
  'buy-cart': () => {
    const branch = currentBranch();
    const supplier = ui.supplier ?? branch.supplier;
    const result = run(() => act.buyStock(game, ctx, branch.id, supplier, ui.cart), (r) => `მარაგი შეძენილია: −${money(r.cost)}`);
    if (result.ok) ui.cart = {};
  },
  'reset-prices': () => {
    const branch = currentBranch();
    for (const product of ctx.types[branch.type].products) act.setPrice(game, ctx, branch.id, product.key, product.price);
  },
  hire: (d) => run(() => act.hire(game, ctx, ui.branchId, d.id), (r) => `${r.person.name} გუნდშია!`),
  fire: (d) => run(() => act.fire(game, ui.branchId, d.id), (r) => `${r.member.name} გათავისუფლდა (კომპენსაცია ${money(r.severance)})`),
  campaign: (d) => run(() => act.startCampaign(game, ui.branchId, d.key), 'კამპანია დაიწყო!'),
  'open-branch': () => run(() => act.openBranch(game, ctx, ui.branchId), 'მაღაზია გაიხსნა! დააჭირეთ „დღის დასრულებას“.'),
  'close-branch': () => run(() => act.closeBranch(game, ui.branchId), 'მაღაზია დაიხურა.'),
  'end-day': () => {
    if (!game.branches.length) return toast('ჯერ შეიძინეთ ფართი და გახსენით მაღაზია.', 'bad');
    const before = game.cash;
    const report = endDay(game, ctx);
    if (!report) return;
    pendingCashDelta += game.cash - before;
    ui.report = report;
    ui.placing = null;
    ui.moving = false;
  },
  'view-report': (d) => {
    ui.report = game.reports.find((r) => r.day === Number(d.day)) ?? null;
  },
  'close-report': () => {
    ui.report = null;
  },
  'close-report-bg': () => {
    ui.report = null;
  },
  restart: () => {
    game = null;
    ui = freshUi();
  },
};

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || !game) return;
  const action = el.dataset.action;
  if (action === 'close-report-bg' && event.target !== el) return;
  if (action === 'new-game' || action === 'price' || action === 'toggle-restock') return;
  const handler = handlers[action];
  if (!handler) return;
  event.preventDefault();
  handler(el.dataset, event);
  render();
});

document.addEventListener('submit', (event) => {
  if (event.target.dataset.action !== 'new-game') return;
  event.preventDefault();
  startGame(new FormData(event.target).get('company') ?? '');
});

document.addEventListener('input', (event) => {
  const el = event.target;
  if (el.dataset.action === 'price') {
    const label = document.getElementById(`price-${el.dataset.key}`);
    if (label) label.textContent = money(Number(el.value), 2);
  }
});

document.addEventListener('change', (event) => {
  const el = event.target;
  if (!game) return;
  if (el.dataset.action === 'price') {
    run(() => act.setPrice(game, ctx, ui.branchId, el.dataset.key, el.value));
    render();
  } else if (el.dataset.action === 'toggle-restock') {
    run(() => act.setAutoRestock(game, ui.branchId, el.checked));
    render();
  }
});

/* Placement ghost follows the hovered floor tile. */
document.addEventListener('pointerover', (event) => {
  const tile = event.target.closest?.('.tile');
  const ghost = document.getElementById('ghost');
  if (!tile || !ghost) return;
  ghost.setAttribute('transform', `translate(${tile.dataset.cx} ${tile.dataset.cy})`);
  ghost.classList.toggle('blocked', tile.classList.contains('busy'));
});

document.addEventListener('keydown', (event) => {
  if (!game || event.key !== 'Escape') return;
  if (ui.report) ui.report = null;
  else if (ui.placing || ui.moving) {
    ui.placing = null;
    ui.moving = false;
  } else if (ui.lot || ui.rival) {
    ui.lot = null;
    ui.rival = null;
  } else if (ui.selected) ui.selected = null;
  else return;
  render();
});

/* ---------------- boot ---------------- */
async function boot() {
  try {
    const response = await fetch('/api/world', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    source = { source: payload.source, reason: payload.reason };
    ctx = indexWorld(payload.world);
    if (payload.source !== 'mongodb') console.warn('[market-zero] DEMO world data:', payload.reason);
    render();
    document.getElementById('company-name')?.focus();
  } catch (error) {
    app.innerHTML = `<div class="boot error"><div class="boot-coin">!</div><p>სერვერთან კავშირი ვერ დამყარდა (${esc(error.message)}).<br/>გაუშვით <code>npm run dev</code> და განაახლეთ გვერდი.</p></div>`;
  }
}

boot();
