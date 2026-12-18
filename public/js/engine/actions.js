import { CAMPAIGNS, LEVEL_MULT, MAX_LEVEL, SELL_REFUND, UPGRADE_COST_FACTOR } from './rules.js';
import { findBranch, newBranch, newId, ownedPropertyKeys, refreshCandidates } from './state.js';
import { readiness, storageUsed, storeStats } from './stats.js';

/**
 * Player actions. Each returns { ok: true, ... } or { ok: false, error } and never lets cash go below zero.
 * State is mutated in place; the UI re-renders afterwards.
 */
const fail = (error) => ({ ok: false, error });
const money = (value) => `${Math.round(value).toLocaleString('en-US').replace(/,/g, ' ')} ₾`;

function spend(state, amount, branch, bucket) {
  if (amount > state.cash + 1e-9) return false;
  state.cash = Math.round((state.cash - amount) * 100) / 100;
  if (branch) branch.ledger[bucket] = (branch.ledger[bucket] ?? 0) + amount;
  return true;
}

function note(state, tone, text) {
  state.news.unshift({ day: state.day, tone, text });
  state.news.length = Math.min(state.news.length, 40);
}

function editable(state, branchId) {
  if (state.gameOver) return fail('თამაში დასრულებულია.');
  const branch = findBranch(state, branchId);
  return branch ?? fail('ფილიალი ვერ მოიძებნა.');
}

export function buyProperty(state, ctx, propertyKey) {
  if (state.gameOver) return fail('თამაში დასრულებულია.');
  const property = ctx.properties[propertyKey];
  if (!property) return fail('ფართი ვერ მოიძებნა.');
  if (ownedPropertyKeys(state).has(propertyKey)) return fail('ეს ფართი უკვე თქვენია.');
  if (state.cash < property.price) return fail(`არ გყოფნით თანხა: საჭიროა ${money(property.price)}, გაქვთ ${money(state.cash)}.`);
  const branch = newBranch(state, property);
  spend(state, property.price, branch, 'property');
  state.branches.push(branch);
  note(state, 'good', `შეიძინეთ ფართი: ${property.name} (${money(property.price)}).`);
  return { ok: true, branchId: branch.id };
}

export function chooseBusiness(state, ctx, branchId, typeKey) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const type = ctx.types[typeKey];
  if (!type) return fail('უცნობი ბიზნესის ტიპი.');
  if (branch.type) return fail('ამ ფილიალს ბიზნესი უკვე არჩეული აქვს.');
  branch.type = typeKey;
  branch.prices = Object.fromEntries(type.products.map((product) => [product.key, product.price]));
  branch.supplier = ctx.world.suppliers.find((supplier) => supplier.for.includes(typeKey) && supplier.priceFactor === 1)?.key ?? null;
  refreshCandidates(state, branch, type);
  note(state, 'neutral', `${branch.name}: აქ გაიხსნება ${type.name}. მოაწყვეთ მაღაზია, შეიძინეთ მარაგი და აიყვანეთ გუნდი.`);
  return { ok: true };
}

function tileFree(branch, x, y, ignoreId = null) {
  return !branch.furniture.some((item) => item.x === x && item.y === y && item.id !== ignoreId);
}

export function placeFurniture(state, ctx, branchId, key, x, y) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const def = ctx.furniture[key];
  if (!branch.type) return fail('ჯერ აირჩიეთ ბიზნესის ტიპი.');
  if (!def || !def.for.includes(branch.type)) return fail('ეს ნივთი ამ ბიზნესს არ ერგება.');
  const property = ctx.properties[branch.propertyKey];
  if (x < 0 || y < 0 || x >= property.gridW || y >= property.gridH) return fail('ნივთი ფართის გარეთაა.');
  if (!tileFree(branch, x, y)) return fail('ეს ადგილი დაკავებულია.');
  if (!spend(state, def.cost, branch, 'furniture')) return fail(`არ გყოფნით თანხა: ${def.name} ღირს ${money(def.cost)}.`);
  branch.furniture.push({ id: newId(state, 'f'), key, level: 1, x, y, invested: def.cost });
  return { ok: true };
}

export function moveFurniture(state, branchId, itemId, x, y, ctx) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const item = branch.furniture.find((entry) => entry.id === itemId);
  const property = ctx.properties[branch.propertyKey];
  if (!item) return fail('ნივთი ვერ მოიძებნა.');
  if (x < 0 || y < 0 || x >= property.gridW || y >= property.gridH) return fail('ნივთი ფართის გარეთაა.');
  if (!tileFree(branch, x, y, itemId)) return fail('ეს ადგილი დაკავებულია.');
  item.x = x;
  item.y = y;
  return { ok: true };
}

export function upgradeCost(def, item) {
  return Math.round(def.cost * UPGRADE_COST_FACTOR * item.level);
}

export function upgradeFurniture(state, ctx, branchId, itemId) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const item = branch.furniture.find((entry) => entry.id === itemId);
  if (!item) return fail('ნივთი ვერ მოიძებნა.');
  if (item.level >= MAX_LEVEL) return fail('ნივთი უკვე მაქსიმალურ დონეზეა.');
  const def = ctx.furniture[item.key];
  const cost = upgradeCost(def, item);
  if (!spend(state, cost, branch, 'furniture')) return fail(`გაუმჯობესება ღირს ${money(cost)} — არ გყოფნით.`);
  item.level += 1;
  item.invested += cost;
  return { ok: true, level: item.level, mult: LEVEL_MULT[item.level - 1] };
}

export function sellFurniture(state, branchId, itemId) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const index = branch.furniture.findIndex((entry) => entry.id === itemId);
  if (index < 0) return fail('ნივთი ვერ მოიძებნა.');
  const [item] = branch.furniture.splice(index, 1);
  const refund = Math.round(item.invested * SELL_REFUND);
  state.cash += refund;
  return { ok: true, refund };
}

/** Buys whole packs from one supplier. `orders` is { stockKey: packs }. */
export function buyStock(state, ctx, branchId, supplierKey, orders) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  if (!branch.type) return fail('ჯერ აირჩიეთ ბიზნესის ტიპი.');
  const type = ctx.types[branch.type];
  const supplier = ctx.suppliers[supplierKey];
  if (!supplier || !supplier.for.includes(type.key)) return fail('ეს მომწოდებელი ამ ბიზნესს არ ემსახურება.');
  let cost = 0;
  let space = 0;
  const lines = [];
  for (const [key, packs] of Object.entries(orders)) {
    const item = type.stock.find((entry) => entry.key === key);
    const count = Math.floor(Number(packs));
    if (!item || !(count > 0)) continue;
    const qty = count * item.pack;
    const unitCost = item.cost * supplier.priceFactor;
    lines.push({ item, qty, unitCost });
    cost += qty * unitCost;
    space += qty * item.space;
  }
  if (!lines.length) return fail('შეკვეთა ცარიელია.');
  const free = storeCapacity(branch, ctx) - storageUsed(branch, type);
  if (space > free + 1e-9) return fail(`საწყობში ადგილი არ არის: საჭიროა ${Math.ceil(space)}, თავისუფალია ${Math.floor(free)}. დაამატეთ თარო ან მაცივარი.`);
  cost = Math.round(cost * 100) / 100;
  if (!spend(state, cost, branch, 'stock')) return fail(`შეკვეთა ღირს ${money(cost)} — არ გყოფნით.`);
  for (const { item, qty, unitCost } of lines) addStock(branch, item.key, qty, unitCost, supplier.quality);
  return { ok: true, cost };
}

export function addStock(branch, key, qty, unitCost, quality) {
  const entry = branch.stock[key] ?? { qty: 0, avgCost: unitCost, quality };
  const total = entry.qty + qty;
  entry.avgCost = (entry.qty * entry.avgCost + qty * unitCost) / total;
  entry.quality = (entry.qty * entry.quality + qty * quality) / total;
  entry.qty = total;
  branch.stock[key] = entry;
}

export function storeCapacity(branch, ctx) {
  return storeStats(branch, ctx).storage;
}

export function setPrice(state, ctx, branchId, productKey, price) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const product = ctx.types[branch.type]?.products.find((entry) => entry.key === productKey);
  if (!product) return fail('პროდუქტი ვერ მოიძებნა.');
  const value = Number(price);
  if (!Number.isFinite(value)) return fail('არასწორი ფასი.');
  branch.prices[productKey] = Math.round(Math.min(product.price * 3, Math.max(product.price * 0.3, value)) * 10) / 10;
  return { ok: true, price: branch.prices[productKey] };
}

export function hire(state, ctx, branchId, candidateId) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const property = ctx.properties[branch.propertyKey];
  const limit = Math.max(3, Math.floor(property.size / 8));
  if (branch.staff.length >= limit) return fail(`ამ ფართში მაქსიმუმ ${limit} თანამშრომელი ეტევა.`);
  const index = branch.candidates.findIndex((candidate) => candidate.id === candidateId);
  if (index < 0) return fail('კანდიდატი აღარ არის ხელმისაწვდომი.');
  const [person] = branch.candidates.splice(index, 1);
  branch.staff.push({ ...person, hiredDay: state.day });
  return { ok: true, person };
}

export function fire(state, branchId, staffId) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const index = branch.staff.findIndex((member) => member.id === staffId);
  if (index < 0) return fail('თანამშრომელი ვერ მოიძებნა.');
  const severance = branch.staff[index].wage;
  if (!spend(state, severance, branch, 'wagesExtra')) return fail(`კომპენსაცია (${money(severance)}) — არ გყოფნით.`);
  const [member] = branch.staff.splice(index, 1);
  return { ok: true, member, severance };
}

export function startCampaign(state, branchId, key) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const campaign = CAMPAIGNS[key];
  if (!campaign) return fail('უცნობი კამპანია.');
  if (!branch.type) return fail('ჯერ აირჩიეთ ბიზნესის ტიპი.');
  if (branch.campaigns.some((active) => active.key === key)) return fail('ეს კამპანია უკვე მიმდინარეობს.');
  if (!spend(state, campaign.cost, branch, 'marketing')) return fail(`კამპანია ღირს ${money(campaign.cost)} — არ გყოფნით.`);
  branch.campaigns.push({ key, daysLeft: campaign.days });
  return { ok: true };
}

export function setSupplier(state, ctx, branchId, supplierKey) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  if (!ctx.suppliers[supplierKey]?.for.includes(branch.type)) return fail('ეს მომწოდებელი ამ ბიზნესს არ ემსახურება.');
  branch.supplier = supplierKey;
  return { ok: true };
}

export function setAutoRestock(state, branchId, on) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  branch.autoRestock = Boolean(on);
  return { ok: true };
}

export function openBranch(state, ctx, branchId) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  const check = readiness(branch, ctx);
  if (!check.ready) return fail(`ჯერ ვერ გაიხსნება: ${check.items.filter((item) => !item.done).map((item) => item.label).join(', ')}.`);
  branch.status = 'open';
  branch.openedDay ??= state.day;
  note(state, 'good', `${branch.name} გაიხსნა! დააჭირეთ „დღის დასრულებას“ და ნახეთ პირველი შედეგები.`);
  return { ok: true };
}

export function closeBranch(state, branchId) {
  const branch = editable(state, branchId);
  if (branch.ok === false) return branch;
  if (branch.status !== 'open') return fail('ფილიალი ისედაც დახურულია.');
  branch.status = 'closed';
  return { ok: true };
}
