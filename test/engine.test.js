import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { WORLD } from '../server/world-data.js';
import * as act from '../public/js/engine/actions.js';
import { endDay } from '../public/js/engine/simulate.js';
import { createGame, findBranch, indexWorld } from '../public/js/engine/state.js';
import { suggestOrder } from '../public/js/ui/panels.js';

const ctx = indexWorld(WORLD);

/** Buys a lot, picks a business, places the required equipment, hires staff, stocks up and opens. */
function setupShop(game, lotKey, typeKey, { stock = true, extra = [] } = {}) {
  const bought = act.buyProperty(game, ctx, lotKey);
  assert.ok(bought.ok, bought.error);
  const id = bought.branchId;
  assert.ok(act.chooseBusiness(game, ctx, id, typeKey).ok);
  const branch = findBranch(game, id);
  const lot = ctx.properties[lotKey];
  const keys = ctx.types[typeKey].required.flatMap(({ key, count }) => Array(count).fill(key)).concat(extra);
  keys.forEach((key, i) => {
    const result = act.placeFurniture(game, ctx, id, key, i % lot.gridW, Math.floor(i / lot.gridW));
    assert.ok(result.ok, result.error);
  });
  const type = ctx.types[typeKey];
  const specialist = branch.candidates.find((c) => c.role === type.specialist) ?? branch.candidates[0];
  assert.ok(act.hire(game, ctx, id, specialist.id).ok);
  const cashier = branch.candidates.find((c) => c.role === 'cashier') ?? branch.candidates[0];
  assert.ok(act.hire(game, ctx, id, cashier.id).ok);
  if (stock) assert.ok(act.buyStock(game, ctx, id, branch.supplier, suggestOrder(game, ctx, branch)).ok);
  return branch;
}

describe('new game', () => {
  it('starts with 50 000 ₾ on day 1 and owns nothing', () => {
    const game = createGame(WORLD, { seed: 1 });
    assert.equal(game.cash, 50000);
    assert.equal(game.day, 1);
    assert.equal(game.branches.length, 0);
  });
});

describe('property', () => {
  it('deducts exactly the lot price', () => {
    const game = createGame(WORLD, { seed: 2 });
    const result = act.buyProperty(game, ctx, 'u2');
    assert.ok(result.ok);
    assert.equal(game.cash, 50000 - ctx.properties.u2.price);
  });

  it('refuses a lot you cannot afford or already own', () => {
    const game = createGame(WORLD, { seed: 3 });
    assert.ok(act.buyProperty(game, ctx, 'c1').ok);
    const cash = game.cash;
    assert.equal(act.buyProperty(game, ctx, 'c1').ok, false);
    assert.equal(act.buyProperty(game, ctx, 'c2').ok, false);
    assert.equal(game.cash, cash);
  });
});

describe('business selection', () => {
  it('sets the type, market prices, default supplier and candidates', () => {
    const game = createGame(WORLD, { seed: 4 });
    const { branchId } = act.buyProperty(game, ctx, 'u1');
    assert.ok(act.chooseBusiness(game, ctx, branchId, 'cafe').ok);
    const branch = findBranch(game, branchId);
    assert.equal(branch.type, 'cafe');
    assert.equal(branch.prices.cappuccino, 6);
    assert.equal(branch.supplier, 'citydistro');
    assert.equal(branch.candidates.length, 5);
    assert.equal(act.chooseBusiness(game, ctx, branchId, 'bakery').ok, false);
  });
});

describe('furniture', () => {
  it('places, upgrades and sells with the right money flows', () => {
    const game = createGame(WORLD, { seed: 5 });
    const { branchId } = act.buyProperty(game, ctx, 'u1');
    act.chooseBusiness(game, ctx, branchId, 'shawarma');
    const branch = findBranch(game, branchId);
    let cash = game.cash;
    assert.ok(act.placeFurniture(game, ctx, branchId, 'table2', 1, 1).ok);
    assert.equal(game.cash, cash - 380);
    assert.equal(act.placeFurniture(game, ctx, branchId, 'plant', 1, 1).ok, false, 'tile is taken');
    assert.equal(act.placeFurniture(game, ctx, branchId, 'sofa', 2, 2).ok, false, 'sofa is cafe-only');
    const item = branch.furniture[0];
    cash = game.cash;
    assert.ok(act.upgradeFurniture(game, ctx, branchId, item.id).ok);
    assert.equal(item.level, 2);
    assert.equal(game.cash, cash - Math.round(380 * 0.6));
    cash = game.cash;
    const sold = act.sellFurniture(game, branchId, item.id);
    assert.equal(sold.refund, Math.round((380 + 228) * 0.5));
    assert.equal(game.cash, cash + sold.refund);
    assert.equal(branch.furniture.length, 0);
  });

  it('upgrades change real store stats', async () => {
    const { storeStats } = await import('../public/js/engine/stats.js');
    const game = createGame(WORLD, { seed: 6 });
    const branch = setupShop(game, 'u1', 'shawarma', { stock: false });
    const grill = branch.furniture.find((f) => f.key === 'shawarma_grill');
    const before = storeStats(branch, ctx).production;
    act.upgradeFurniture(game, ctx, branch.id, grill.id);
    assert.ok(storeStats(branch, ctx).production > before);
  });
});

describe('inventory', () => {
  it('charges supplier prices and fills stock', () => {
    const game = createGame(WORLD, { seed: 7 });
    const branch = setupShop(game, 'r1', 'grocery', { stock: false });
    const cash = game.cash;
    const result = act.buyStock(game, ctx, branch.id, 'bazaar', { dairy: 2 });
    assert.ok(result.ok);
    const dairy = ctx.types.grocery.stock.find((s) => s.key === 'dairy');
    assert.equal(branch.stock.dairy.qty, 2 * dairy.pack);
    assert.equal(Math.round(result.cost * 100), Math.round(2 * dairy.pack * dairy.cost * 0.85 * 100));
    assert.equal(game.cash, Math.round((cash - result.cost) * 100) / 100);
  });

  it('refuses orders that do not fit the storeroom or the wallet', () => {
    const game = createGame(WORLD, { seed: 8 });
    const branch = setupShop(game, 'r1', 'grocery', { stock: false });
    assert.equal(act.buyStock(game, ctx, branch.id, 'citydistro', { dairy: 100000 }).ok, false);
    game.cash = 5;
    assert.equal(act.buyStock(game, ctx, branch.id, 'citydistro', { dairy: 1 }).ok, false);
    assert.equal(game.cash, 5);
  });
});

describe('a business day', () => {
  it('sells products from stock and reports revenue and every expense', () => {
    const game = createGame(WORLD, { seed: 9 });
    const branch = setupShop(game, 'u1', 'shawarma', { extra: ['table2', 'table2'] });
    assert.ok(act.openBranch(game, ctx, branch.id).ok);
    const meatBefore = branch.stock.meat.qty;
    const cashBefore = game.cash;
    const report = endDay(game, ctx);
    const r = report.branches[0];
    assert.ok(r.revenue > 0, 'something was sold');
    assert.ok(Object.values(r.sold).reduce((a, b) => a + b, 0) > 0);
    assert.ok(branch.stock.meat.qty < meatBefore, 'stock was used');
    assert.ok(r.cogs > 0 && r.wages > 0 && r.utilities > 0 && r.upkeep > 0);
    const expected = r.revenue - r.cogs - r.wages - r.utilities - r.upkeep - r.marketing - r.spoilage;
    assert.ok(Math.abs(r.net - expected) < 0.02);
    assert.ok(Math.abs(game.cash - (cashBefore + r.revenue - r.wagesDue - r.utilities - r.upkeep)) < 0.02);
    assert.equal(game.day, 2);
  });

  it('cannot sell what is out of stock', () => {
    const game = createGame(WORLD, { seed: 10 });
    const branch = setupShop(game, 'u1', 'shawarma', { stock: false, extra: ['table2'] });
    act.buyStock(game, ctx, branch.id, 'citydistro', { drinks: 1 });
    assert.ok(act.openBranch(game, ctx, branch.id).ok);
    const r = endDay(game, ctx).branches[0];
    assert.ok(r.sold.drink <= 24, 'only the drinks in stock');
    assert.equal(r.sold.classic + r.sold.big + r.sold.plate, 0, 'no meat, no shawarma');
    assert.ok(r.lostToStock > 0);
  });

  it('a store that never opens earns nothing but still pays its costs', () => {
    const game = createGame(WORLD, { seed: 11 });
    setupShop(game, 'u1', 'shawarma');
    const r = endDay(game, ctx).branches[0];
    assert.equal(r.revenue, 0);
    assert.ok(r.net < 0);
  });
});

describe('competition', () => {
  it('nearby rivals take customers', () => {
    const run = (withRivals) => {
      const game = createGame(WORLD, { seed: 12 });
      const branch = setupShop(game, 'c3', 'shawarma', { extra: ['table2', 'table2'] });
      act.openBranch(game, ctx, branch.id);
      if (!withRivals) for (const rival of game.competitors) rival.active = false;
      return endDay(game, ctx).branches[0];
    };
    const contested = run(true);
    const alone = run(false);
    assert.ok(contested.lostToRivals > 0);
    assert.equal(alone.lostToRivals, 0);
    assert.ok(contested.visitors < alone.visitors, `${contested.visitors} < ${alone.visitors}`);
  });
});

describe('expansion', () => {
  it('runs a second branch with its own stock, staff and costs', () => {
    const game = createGame(WORLD, { seed: 13 });
    const first = setupShop(game, 's3', 'grocery');
    const second = setupShop(game, 'u3', 'cafe');
    assert.equal(game.branches.length, 2);
    assert.notEqual(first.stock, second.stock);
    assert.ok(!('beans' in first.stock) && 'beans' in second.stock);
    assert.equal(first.staff.length, 2);
    assert.equal(second.staff.length, 2);
    act.openBranch(game, ctx, first.id);
    act.openBranch(game, ctx, second.id);
    const report = endDay(game, ctx);
    assert.equal(report.branches.length, 2);
    const sum = report.branches.reduce((total, r) => total + r.net, 0);
    assert.ok(Math.abs(report.totals.net - sum) < 0.02);
  });
});

describe('money safety', () => {
  it('no purchase can take cash below zero', () => {
    const game = createGame(WORLD, { seed: 14 });
    const branch = setupShop(game, 'u1', 'cafe', { stock: false });
    game.cash = 100;
    assert.equal(act.placeFurniture(game, ctx, branch.id, 'sofa', 4, 3).ok, false);
    assert.equal(act.startCampaign(game, branch.id, 'billboard').ok, false);
    assert.equal(act.buyProperty(game, ctx, 's3').ok, false);
    assert.equal(game.cash, 100);
  });
});
