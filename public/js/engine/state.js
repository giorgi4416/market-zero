import { intBetween, pick, weightedPick } from './rng.js';
import { FIRST_NAMES, FOOD_TYPES, LAST_NAMES, ROLES, START_AWARENESS, START_CASH, START_REPUTATION, WEATHER } from './rules.js';

/** Turns the world lists into lookups by key. Read-only: the world never changes during a game. */
export function indexWorld(world) {
  const byKey = (list) => Object.fromEntries(list.map((item) => [item.key, item]));
  return {
    world,
    districts: byKey(world.districts),
    properties: byKey(world.properties),
    types: byKey(world.businessTypes),
    furniture: byKey(world.furniture),
    suppliers: byKey(world.suppliers),
  };
}

/**
 * A brand-new game. Everything lives in this object, in memory only:
 * nothing is saved, so a page refresh always starts over with 50 000 ₾.
 */
export function createGame(world, { seed = Date.now(), companyName = 'ჩემი კომპანია' } = {}) {
  const state = {
    rng: seed >>> 0,
    companyName,
    day: 1,
    cash: START_CASH,
    branches: [],
    competitors: world.competitors.map((rival) => ({ ...rival, active: true, health: 60, promoDays: 0, baseReputation: rival.reputation })),
    reports: [],
    news: [{ day: 1, tone: 'neutral', text: `${companyName} დაარსდა. საწყისი კაპიტალი: 50 000 ₾. აირჩიეთ პირველი ფართი რუკაზე.` }],
    totals: { revenue: 0, profit: 0, customers: 0 },
    today: null,
    nextId: 1,
    gameOver: false,
  };
  rollToday(state, world);
  return state;
}

export function newId(state, prefix) {
  state.nextId += 1;
  return `${prefix}${state.nextId}`;
}

/** Weather and the occasional district festival for the day about to be played. */
export function rollToday(state, world) {
  const weather = weightedPick(state, WEATHER);
  const festival = intBetween(state, 1, 100) <= 6 ? pick(state, world.districts).key : null;
  state.today = { weather: weather.key, festival };
}

export function newBranch(state, property) {
  return {
    id: newId(state, 'b'),
    propertyKey: property.key,
    name: property.name,
    type: null,
    status: 'setup',
    furniture: [],
    stock: {},
    prices: {},
    staff: [],
    candidates: [],
    supplier: null,
    autoRestock: true,
    reputation: START_REPUTATION,
    awareness: START_AWARENESS,
    campaigns: [],
    lastUsage: {},
    lastAttraction: null,
    ledger: {},
    history: [],
    openedDay: null,
  };
}

/** Roles a business can hire: cashier, its specialist, cleaner, manager. */
export function rolesFor(type) {
  return ['cashier', type.specialist, 'cleaner', 'manager'];
}

export function makeCandidate(state, type) {
  const roleKey = pick(state, rolesFor(type).concat(['cashier', type.specialist]));
  const role = ROLES[roleKey];
  const skill = intBetween(state, 30, 92);
  const [low, high] = role.wage;
  const wage = Math.round(low + ((high - low) * (skill - 30)) / 62 + intBetween(state, -4, 4));
  return { id: newId(state, 'p'), name: `${pick(state, FIRST_NAMES)} ${pick(state, LAST_NAMES)}`, role: roleKey, skill, wage: Math.max(low - 5, wage) };
}

export function refreshCandidates(state, branch, type) {
  branch.candidates = Array.from({ length: 5 }, () => makeCandidate(state, type));
}

export const isFoodType = (typeKey) => FOOD_TYPES.includes(typeKey);

export function findBranch(state, branchId) {
  return state.branches.find((branch) => branch.id === branchId) ?? null;
}

export function ownedPropertyKeys(state) {
  return new Set(state.branches.map((branch) => branch.propertyKey));
}

export function weekdayIndex(day) {
  return (day - 1) % 7;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
