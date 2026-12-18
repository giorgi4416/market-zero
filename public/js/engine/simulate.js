import { addStock, storeCapacity } from './actions.js';
import { competitionPressure, elasticityFor, playerAttraction, priceRatio, tickRivals } from './competition.js';
import { between } from './rng.js';
import { BANKRUPTCY_LIMIT, CAMPAIGNS, CANDIDATE_REFRESH_DAYS, OUTSIDE_OPTION, REPORT_HISTORY, RESTOCK_DAYS, UTILITY_PER_M2, WEATHER, WEEKDAYS } from './rules.js';
import { refreshCandidates, rollToday, weekdayIndex } from './state.js';
import { clamp, makeable, storageUsed, storeStats } from './stats.js';

const round2 = (value) => Math.round(value * 100) / 100;

/** Buyers spread over products by popularity and price; out-of-stock items lose sales (half try something else). */
export function sellProducts(branch, type, buyers, elasticity) {
  const products = type.products;
  const weights = products.map((product) => product.popularity * ((branch.prices[product.key] ?? product.price) / product.price) ** (-elasticity * 1.5));
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const totalItems = Math.round(buyers * type.itemsPerBuyer);
  const demand = products.map((_, index) => Math.round((totalItems * weights[index]) / weightSum));
  const sold = Object.fromEntries(products.map((product) => [product.key, 0]));
  const usage = {};
  const missed = {};
  let revenue = 0;
  let cogs = 0;
  let quality = 0;

  const make = (product, wanted) => {
    const units = Math.min(wanted, makeable(product, branch.stock));
    if (units <= 0) return 0;
    for (const [key, need] of Object.entries(product.recipe)) {
      const entry = branch.stock[key];
      const qty = need * units;
      entry.qty = Math.max(0, entry.qty - qty);
      usage[key] = (usage[key] ?? 0) + qty;
      cogs += qty * entry.avgCost;
      quality += qty * entry.avgCost * entry.quality;
    }
    sold[product.key] += units;
    revenue += units * (branch.prices[product.key] ?? product.price);
    return units;
  };

  let unmet = 0;
  products.forEach((product, index) => {
    const made = make(product, demand[index]);
    if (made < demand[index]) {
      missed[product.key] = demand[index] - made;
      unmet += demand[index] - made;
    }
  });
  let lostItems = unmet;
  let substitutes = Math.round(unmet * 0.5);
  for (const index of weights.map((weight, i) => [weight, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i)) {
    if (substitutes <= 0) break;
    const made = make(products[index], substitutes);
    substitutes -= made;
    lostItems -= made;
  }
  const itemsSold = Object.values(sold).reduce((sum, qty) => sum + qty, 0);
  return { sold, usage, missed, revenue: round2(revenue), cogs: round2(cogs), demandItems: totalItems, itemsSold, lostItems, qualityValue: cogs > 0 ? quality / cogs : 0 };
}

function spoil(branch, type, freshness) {
  let value = 0;
  for (const item of type.stock) {
    const entry = branch.stock[item.key];
    if (!entry || !item.spoil || entry.qty <= 0) continue;
    const lost = entry.qty * item.spoil * (1 - freshness);
    entry.qty -= lost;
    value += lost * entry.avgCost;
  }
  return round2(value);
}

/** With a manager, stock is topped up to ~3 days of today's usage from the chosen supplier (if cash allows). */
function autoRestock(state, ctx, branch, type, usage) {
  const manager = branch.staff.some((member) => member.role === 'manager');
  const supplier = ctx.suppliers[branch.supplier];
  if (!manager || !branch.autoRestock || !supplier) return 0;
  let spent = 0;
  let free = storeCapacity(branch, ctx) - storageUsed(branch, type);
  for (const item of type.stock) {
    const have = branch.stock[item.key]?.qty ?? 0;
    const target = Math.max(item.pack, (usage[item.key] ?? 0) * RESTOCK_DAYS);
    if (have >= target * 0.6) continue;
    let packs = Math.ceil((target - have) / item.pack);
    while (packs > 0 && packs * item.pack * item.space > free) packs -= 1;
    const unitCost = item.cost * supplier.priceFactor;
    const cost = round2(packs * item.pack * unitCost);
    if (packs <= 0 || cost > state.cash) continue;
    state.cash = round2(state.cash - cost);
    free -= packs * item.pack * item.space;
    spent += cost;
    addStock(branch, item.key, packs * item.pack, unitCost, supplier.quality);
  }
  return round2(spent);
}

function insightsFor(result, stats, type, ctx) {
  const notes = [];
  const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
  if (result.lostToStock > 0) {
    const names = Object.keys(result.missed).map((key) => type.products.find((p) => p.key === key).name).slice(0, 3).join(', ');
    notes.push({ tone: 'bad', text: `მარაგი ამოიწურა (${names}) — ~${result.lostToStock} მყიდველი ხელცარიელი წავიდა.`, tab: 'stock' });
  }
  if (result.lostToCapacity > 0) {
    const fix = { staff: 'აიყვანეთ მეტი თანამშრომელი', equipment: 'გააუმჯობესეთ ან დაამატეთ ტექნიკა', seats: 'დაამატეთ მაგიდები' }[stats.bottleneck];
    notes.push({ tone: 'bad', text: `${result.lostToCapacity} მომხმარებელი წავიდა რიგის გამო. ${fix}.`, tab: stats.bottleneck === 'staff' ? 'staff' : 'build' });
  }
  if (result.lostToRivals > 0 && pct(result.lostToRivals, result.visitors + result.lostToRivals) >= 20 && result.topRival) {
    notes.push({ tone: 'bad', text: `კონკურენცია: ${result.topRival}-მ და სხვებმა ~${result.lostToRivals} მომხმარებელი წაიყვანეს.`, tab: 'rivals' });
  }
  if (result.priceRatio > 1.15) notes.push({ tone: 'bad', text: `ფასები ბაზარზე ${pct(result.priceRatio - 1, 1)}%-ით მაღალია — ბევრი გამვლელი არ შემოდის.`, tab: 'menu' });
  if (result.priceRatio < 0.85) notes.push({ tone: 'neutral', text: `ფასები ბაზარზე ${pct(1 - result.priceRatio, 1)}%-ით დაბალია — ბევრი მყიდველი, მაგრამ მცირე მარჟა.`, tab: 'menu' });
  if (stats.noSpecialist) notes.push({ tone: 'bad', text: `${type.name}-ს სჭირდება სპეციალისტი — მის გარეშე ხარისხი და სისწრაფე ეცემა.`, tab: 'staff' });
  if (result.awareness < 0.3) notes.push({ tone: 'neutral', text: 'ცოტამ თუ იცის თქვენ შესახებ. რეკლამა ცნობადობას სწრაფად ზრდის.', tab: 'marketing' });
  if (result.spoilage > 30) notes.push({ tone: 'neutral', text: `${Math.round(result.spoilage)} ₾-ის მარაგი გაფუჭდა. მაცივარი ან ნაკლები შეკვეთა დაგეხმარებათ.`, tab: 'stock' });
  if (!notes.length && result.net > 0) notes.push({ tone: 'good', text: 'კარგი დღე: მომხმარებლები კმაყოფილები არიან და ბიზნესი მოგებაშია.' });
  return notes.slice(0, 4);
}

function simulateBranch(state, ctx, branch) {
  const property = ctx.properties[branch.propertyKey];
  const district = ctx.districts[property.district];
  const type = branch.type ? ctx.types[branch.type] : null;
  const wagesDue = branch.staff.reduce((sum, member) => sum + member.wage, 0);
  const wages = wagesDue + (branch.ledger.wagesExtra ?? 0);
  const base = {
    branchId: branch.id,
    propertyKey: property.key,
    name: branch.name,
    type: branch.type,
    district: property.district,
    open: branch.status === 'open',
    revenue: 0,
    cogs: 0,
    wages,
    wagesDue,
    upkeep: property.upkeep,
    marketing: branch.ledger.marketing ?? 0,
    spoilage: 0,
    investments: round2((branch.ledger.furniture ?? 0) + (branch.ledger.stock ?? 0) + (branch.ledger.property ?? 0)),
    visitors: 0,
    served: 0,
    buyers: 0,
    sold: {},
    insights: [],
  };
  if (!type || branch.status !== 'open') {
    const stats = storeStats(branch, ctx);
    base.utilities = round2(property.size * UTILITY_PER_M2 * 0.3);
    base.spoilage = type ? spoil(branch, type, stats.fx.freshness) : 0;
    base.net = round2(-(base.wages + base.utilities + base.upkeep + base.marketing + base.spoilage));
    base.insights = [{ tone: 'neutral', text: 'ფილიალი დახურულია — ხარჯები გრძელდება, შემოსავალი არა.' }];
    return base;
  }

  const stats = storeStats(branch, ctx);
  const weather = WEATHER.find((entry) => entry.key === state.today.weather);
  const festival = state.today.festival === property.district ? 1.35 : 1;
  const campaignVisibility = branch.campaigns.reduce((sum, active) => sum + (CAMPAIGNS[active.key].visibility ?? 0), 0);
  const traffic = property.footTraffic * district.weekday[weekdayIndex(state.day)] * weather.effect[type.key] * festival * (1 + stats.fx.visibility + campaignVisibility);
  const interested = traffic * type.categoryRate * district.affinity[type.key] * between(state, 0.93, 1.07);

  const attraction = playerAttraction(branch, stats, district);
  const pressure = competitionPressure(state, ctx, branch, type);
  const visitors = Math.round((interested * attraction) / (attraction + pressure.total + OUTSIDE_OPTION));
  const withoutRivals = Math.round((interested * attraction) / (attraction + OUTSIDE_OPTION));
  const served = Math.min(visitors, stats.capacity);
  const buyers = Math.round(served * stats.conversion);
  const elasticity = elasticityFor(type, district);
  const sales = sellProducts(branch, type, buyers, elasticity);
  const lostToStock = Math.min(buyers, Math.round(sales.lostItems / type.itemsPerBuyer));
  const ratio = priceRatio(branch, type);

  // Satisfaction → reputation; served customers and campaigns → awareness.
  const util = visitors / Math.max(1, stats.capacity);
  const waitScore = util <= 0.85 ? 100 : Math.max(0, 100 - (util - 0.85) * 140);
  const priceScore = clamp(100 - (ratio - 1) * 160, 0, 100);
  const comfortScore = type.seated ? clamp(stats.fx.comfort * 4 + stats.fx.appeal * 1.5, 0, 100) : clamp(20 + stats.fx.appeal * 2.5, 0, 100);
  const stockScore = sales.demandItems > 0 ? (100 * sales.itemsSold) / sales.demandItems : 100;
  const productQuality = clamp(stats.quality + (sales.qualityValue - 65) * 0.1, 0, 100);
  const satisfaction = Math.round(0.32 * productQuality + 0.14 * comfortScore + 0.18 * waitScore + 0.14 * priceScore + 0.12 * stats.hygiene + 0.1 * stockScore);
  const repBefore = branch.reputation;
  if (served > 0) branch.reputation = clamp(branch.reputation + (satisfaction - branch.reputation) * 0.15, 0, 100);
  const campaignBoost = branch.campaigns.reduce((sum, active) => sum + CAMPAIGNS[active.key].awareness, 0);
  for (const active of branch.campaigns) if (CAMPAIGNS[active.key].reputation && active.daysLeft === CAMPAIGNS[active.key].days) branch.reputation = clamp(branch.reputation + CAMPAIGNS[active.key].reputation, 0, 100);
  branch.awareness = clamp((branch.awareness + served / 1000 + campaignBoost) * 0.985, 0.05, 1);
  branch.lastAttraction = attraction;
  branch.lastUsage = sales.usage;

  const spoilage = spoil(branch, type, stats.fx.freshness);
  const restocked = autoRestock(state, ctx, branch, type, sales.usage);
  const utilities = round2(stats.utilities);
  const net = round2(sales.revenue - sales.cogs - wages - utilities - property.upkeep - base.marketing - spoilage);

  const result = {
    ...base,
    visitors,
    interested: Math.round(interested),
    served,
    buyers,
    capacity: stats.capacity,
    bottleneck: stats.bottleneck,
    lostToRivals: Math.max(0, withoutRivals - visitors),
    lostToCapacity: visitors - served,
    lostToStock,
    missed: sales.missed,
    sold: sales.sold,
    revenue: sales.revenue,
    cogs: sales.cogs,
    utilities,
    spoilage,
    restocked,
    investments: round2(base.investments + restocked),
    net,
    satisfaction,
    reputation: Math.round(branch.reputation),
    reputationChange: Math.round((branch.reputation - repBefore) * 10) / 10,
    awareness: branch.awareness,
    attraction,
    priceRatio: ratio,
    topRival: pressure.rivals[0]?.name ?? null,
    rivalCount: pressure.rivals.length,
    quality: Math.round(productQuality),
  };
  result.insights = insightsFor(result, stats, type, ctx);
  return result;
}

/**
 * Plays the current day for every branch, lets rivals react and advances the calendar.
 * Revenue minus every operating cost is the day's net profit; purchases are shown separately as investments.
 */
export function endDay(state, ctx) {
  if (state.gameOver) return null;
  const cashBefore = state.cash;
  const results = state.branches.map((branch) => simulateBranch(state, ctx, branch));
  for (const result of results) state.cash = round2(state.cash + result.revenue - result.wagesDue - result.utilities - result.upkeep);

  tickRivals(state, ctx, results);
  for (const branch of state.branches) {
    branch.campaigns = branch.campaigns.map((active) => ({ ...active, daysLeft: active.daysLeft - 1 })).filter((active) => active.daysLeft > 0);
    branch.ledger = {};
    const result = results.find((entry) => entry.branchId === branch.id);
    branch.history.push({ day: state.day, revenue: result.revenue, net: result.net, visitors: result.visitors });
    if (branch.type && (state.day % CANDIDATE_REFRESH_DAYS === 0 || !branch.candidates.length)) refreshCandidates(state, branch, ctx.types[branch.type]);
  }

  const sum = (field) => round2(results.reduce((total, result) => total + (result[field] ?? 0), 0));
  const report = {
    day: state.day,
    weekday: WEEKDAYS[weekdayIndex(state.day)],
    weather: state.today.weather,
    festival: state.today.festival,
    branches: results,
    totals: {
      revenue: sum('revenue'),
      cogs: sum('cogs'),
      wages: sum('wages'),
      utilities: sum('utilities'),
      upkeep: sum('upkeep'),
      marketing: sum('marketing'),
      spoilage: sum('spoilage'),
      investments: sum('investments'),
      net: sum('net'),
      visitors: results.reduce((total, result) => total + result.visitors, 0),
      buyers: results.reduce((total, result) => total + result.buyers, 0),
    },
    cashBefore,
    cashAfter: state.cash,
  };
  state.totals.revenue = round2(state.totals.revenue + report.totals.revenue);
  state.totals.profit = round2(state.totals.profit + report.totals.net);
  state.totals.customers += report.totals.buyers;
  state.reports.unshift(report);
  state.reports.length = Math.min(state.reports.length, REPORT_HISTORY);
  if (state.cash < BANKRUPTCY_LIMIT) state.gameOver = true;
  state.day += 1;
  rollToday(state, ctx.world);
  return report;
}
