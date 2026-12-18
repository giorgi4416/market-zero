import { LEVEL_MULT, ROLES, SEAT_TURNOVER, UTILITY_PER_M2 } from './rules.js';
import { isFoodType } from './state.js';

const CAPS = { speed: 0.5, conversion: 0.2, freshness: 0.8, hygiene: 0.5, visibility: 0.4 };

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Storeroom space before any shelves or fridges: a back room that grows with the floor area. */
export function baseStorage(property) {
  return 80 + property.size * 1.5;
}

/** Sum of every placed item's effects, scaled by its upgrade level. */
export function furnitureEffects(branch, ctx) {
  const totals = { capacity: 0, seats: 0, storage: 0, appeal: 0, comfort: 0, quality: 0, speed: 0, visibility: 0, conversion: 0, freshness: 0, hygiene: 0, energy: 0 };
  for (const item of branch.furniture) {
    const def = ctx.furniture[item.key];
    if (!def) continue;
    const mult = LEVEL_MULT[item.level - 1];
    for (const [effect, value] of Object.entries(def.effects)) totals[effect] += value * mult;
    totals.energy += def.energy * (1 + 0.25 * (item.level - 1));
  }
  for (const [effect, cap] of Object.entries(CAPS)) totals[effect] = Math.min(cap, totals[effect]);
  return totals;
}

export function staffSummary(branch, type) {
  const manager = branch.staff.some((member) => member.role === 'manager');
  const boost = manager ? 1.12 : 1;
  const summary = { service: 0, specialists: 0, specialistSkill: 0, cleanerSkill: 0, manager, wages: 0, servers: 0 };
  for (const member of branch.staff) {
    const role = ROLES[member.role];
    summary.wages += member.wage;
    summary.service += role.throughput * (0.6 + member.skill / 125) * boost;
    if (role.throughput > 0 && member.role !== 'manager') summary.servers += 1;
    if (member.role === type.specialist) {
      summary.specialists += 1;
      summary.specialistSkill = Math.max(summary.specialistSkill, member.skill);
    }
    if (member.role === 'cleaner') summary.cleanerSkill = Math.max(summary.cleanerSkill, member.skill);
  }
  return summary;
}

export function storageUsed(branch, type) {
  return type.stock.reduce((sum, item) => sum + (branch.stock[item.key]?.qty ?? 0) * item.space, 0);
}

/** Quality of what is on the shelves: average supplier quality weighted by stock value. */
export function stockQuality(branch) {
  let value = 0;
  let weighted = 0;
  for (const entry of Object.values(branch.stock)) {
    const worth = entry.qty * entry.avgCost;
    value += worth;
    weighted += worth * entry.quality;
  }
  return value > 0 ? weighted / value : 0;
}

/** How many units of a product the current stock can make. */
export function makeable(product, stock) {
  let units = Infinity;
  for (const [key, need] of Object.entries(product.recipe)) units = Math.min(units, Math.floor((stock[key]?.qty ?? 0) / need + 1e-9));
  return units;
}

/** Everything the simulation needs to know about a store right now. */
export function storeStats(branch, ctx) {
  const property = ctx.properties[branch.propertyKey];
  const fx = furnitureEffects(branch, ctx);
  const storage = Math.round(baseStorage(property) + fx.storage);
  const type = branch.type ? ctx.types[branch.type] : null;
  if (!type) return { property, type, fx, storage, storageUsed: 0, capacity: 0, utilities: property.size * UTILITY_PER_M2 };

  const staff = staffSummary(branch, type);
  const noSpecialist = isFoodType(type.key) && staff.specialists === 0;
  const production = fx.capacity * (noSpecialist ? 0.4 : 1);
  const service = staff.service * (1 + fx.speed);
  const seatCap = type.seated ? (fx.seats * SEAT_TURNOVER) / (1 - type.takeaway) : Infinity;
  const limits = [
    ['equipment', production],
    ['staff', service],
    ['seats', seatCap],
  ];
  const [bottleneck, capacityRaw] = limits.reduce((low, entry) => (entry[1] < low[1] ? entry : low));
  const stockQ = stockQuality(branch);
  const quality = clamp(30 + stockQ * 0.35 + staff.specialistSkill * 0.18 + fx.quality - (noSpecialist ? 15 : 0), 0, 100);
  const hygiene = clamp(55 + staff.cleanerSkill * 0.4 + fx.hygiene * 100, 0, 100);
  const stylistBonus = type.key === 'clothing' ? staff.specialistSkill / 1000 : 0;

  return {
    property,
    type,
    fx,
    staff,
    storage,
    storageUsed: storageUsed(branch, type),
    production: Math.floor(production),
    service: Math.floor(service),
    seatCap: Number.isFinite(seatCap) ? Math.floor(seatCap) : null,
    capacity: Math.max(0, Math.floor(capacityRaw)),
    bottleneck,
    quality: Math.round(quality),
    hygiene: Math.round(hygiene),
    conversion: Math.min(0.98, type.conversion + fx.conversion + stylistBonus),
    noSpecialist,
    utilities: property.size * UTILITY_PER_M2 + fx.energy,
  };
}

/** The opening checklist. A store can open only when every item is done. */
export function readiness(branch, ctx) {
  if (!branch.type) return { ready: false, items: [{ label: 'აირჩიეთ ბიზნესის ტიპი', done: false }] };
  const type = ctx.types[branch.type];
  const items = type.required.map(({ key, count }) => {
    const have = branch.furniture.filter((item) => item.key === key).length;
    const name = ctx.furniture[key].name;
    return { label: count > 1 ? `${name} ×${count}` : name, done: have >= count, hint: `${have}/${count}`, tab: 'build' };
  });
  const servers = branch.staff.filter((member) => ROLES[member.role].throughput > 0 && member.role !== 'manager').length;
  items.push({ label: 'მინიმუმ ერთი თანამშრომელი მომსახურებისთვის', done: servers > 0, tab: 'staff' });
  const canSell = type.products.some((product) => makeable(product, branch.stock) > 0);
  items.push({ label: 'მარაგი — მინიმუმ ერთი პროდუქტის მოსამზადებლად', done: canSell, tab: 'stock' });
  return { ready: items.every((item) => item.done), items };
}
