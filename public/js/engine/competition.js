import { between, nextRandom, pick } from './rng.js';
import { OUTSIDE_OPTION, RIVAL_NAMES, RIVAL_WEIGHT } from './rules.js';
import { clamp } from './stats.js';
import { distance } from './state.js';

/** Price level against the market, weighted by how popular each product is (1.0 = market price). */
export function priceRatio(branch, type) {
  let weight = 0;
  let sum = 0;
  for (const product of type.products) {
    const price = branch.prices[product.key] ?? product.price;
    sum += product.popularity * (price / product.price);
    weight += product.popularity;
  }
  return weight > 0 ? sum / weight : 1;
}

export function elasticityFor(type, district) {
  return type.elasticity / district.incomeLevel;
}

/** Cheaper attracts more, expensive repels — strongly in poorer districts. */
export function priceFactor(ratio, elasticity) {
  return clamp(ratio ** (-elasticity * 2), 0.15, 1.5);
}

/** Next door counts much more than across the district. */
export function proximity(dist) {
  if (dist < 80) return 1.6;
  if (dist < 160) return 1.2;
  return 0.8;
}

export function rivalAttraction(rival, type, district) {
  const promo = rival.promoDays > 0 ? 1.35 : 1;
  return (0.5 + rival.reputation / 100) * (0.75 + rival.appeal / 120) * priceFactor(rival.priceRatio, elasticityFor(type, district)) * promo;
}

export function playerAttraction(branch, stats, district) {
  const type = stats.type;
  const comfort = type.seated ? stats.fx.comfort / 200 : 0;
  return (
    (0.5 + branch.reputation / 100) *
    (0.75 + stats.fx.appeal / 120 + comfort) *
    priceFactor(priceRatio(branch, type), elasticityFor(type, district)) *
    (0.25 + 0.75 * branch.awareness)
  );
}

/** Active rivals in the same district (optionally only one business type), nearest first. */
export function rivalsNear(state, property, typeKey = null) {
  return state.competitors
    .filter((rival) => rival.active && rival.district === property.district && (!typeKey || rival.type === typeKey))
    .map((rival) => ({ rival, distance: Math.round(distance(rival, property)) }))
    .sort((a, b) => a.distance - b.distance);
}

/** Competing pull on customers: same-type rivals plus your own other branches of that type in the district. */
export function competitionPressure(state, ctx, branch, type) {
  const property = ctx.properties[branch.propertyKey];
  const district = ctx.districts[property.district];
  const rivals = rivalsNear(state, property, type.key).map(({ rival, distance: dist }) => ({
    name: rival.name,
    famous: Boolean(rival.famous),
    pull: RIVAL_WEIGHT * rivalAttraction(rival, type, district) * proximity(dist),
  }));
  for (const other of state.branches) {
    if (other === branch || other.type !== type.key || other.status !== 'open') continue;
    const otherProperty = ctx.properties[other.propertyKey];
    if (otherProperty.district !== property.district) continue;
    rivals.push({ name: other.name, own: true, pull: RIVAL_WEIGHT * (other.lastAttraction ?? 0.5) * proximity(distance(otherProperty, property)) });
  }
  return { total: rivals.reduce((sum, entry) => sum + entry.pull, 0), rivals: rivals.sort((a, b) => b.pull - a.pull) };
}

/** Scouting estimate for the map: daily customers and revenue a well-run store could reach here. */
export function estimatePotential(state, ctx, property, typeKey) {
  const type = ctx.types[typeKey];
  const district = ctx.districts[property.district];
  const interested = property.footTraffic * type.categoryRate * district.affinity[typeKey];
  const mature = (0.5 + 0.65) * (0.75 + 25 / 120) * 1 * (0.25 + 0.75 * 0.7);
  const pressure = rivalsNear(state, property, typeKey).reduce(
    (sum, { rival, distance: dist }) => sum + RIVAL_WEIGHT * rivalAttraction(rival, type, district) * proximity(dist),
    0
  );
  const customers = (interested * mature) / (mature + pressure + OUTSIDE_OPTION);
  const avgPrice = type.products.reduce((sum, p) => sum + p.price * p.popularity, 0) / type.products.reduce((sum, p) => sum + p.popularity, 0);
  const revenue = customers * type.conversion * type.itemsPerBuyer * avgPrice;
  const stars = revenue < 450 ? 1 : revenue < 750 ? 2 : revenue < 1050 ? 3 : revenue < 1450 ? 4 : 5;
  return { customers: Math.round(customers), revenue: Math.round(revenue), stars, rivals: rivalsNear(state, property, typeKey).length };
}

function news(state, tone, text) {
  state.news.unshift({ day: state.day, tone, text });
  state.news.length = Math.min(state.news.length, 40);
}

/** Rivals react after each day: promos, price cuts, renovations, closures, and copycats near profitable stores. */
export function tickRivals(state, ctx, results) {
  const playerDistricts = new Set(state.branches.map((branch) => ctx.properties[branch.propertyKey].district));
  for (const rival of state.competitors) {
    if (!rival.active) continue;
    const type = ctx.types[rival.type];
    const district = ctx.districts[rival.district];
    rival.promoDays = Math.max(0, rival.promoDays - 1);
    rival.reputation = clamp(rival.reputation + (rival.baseReputation - rival.reputation) * 0.03 + between(state, -0.6, 0.6), 5, 98);
    rival.priceRatio = clamp(rival.priceRatio + (1 - rival.priceRatio) * 0.03, 0.75, 1.4);

    const contested = results.find((result) => result.type === rival.type && result.district === rival.district && result.open);
    const losing = contested && contested.attraction > rivalAttraction(rival, type, district);
    rival.health = clamp(rival.health + (losing ? -1.4 : 0.4), 0, 100);
    const relevant = playerDistricts.has(rival.district);

    if (rival.health < 15) {
      rival.active = false;
      news(state, 'good', `${rival.name} დაიხურა — ვერ გაუძლო კონკურენციას. მისი მომხმარებლები ახალ ადგილს ეძებენ.`);
      continue;
    }
    if (nextRandom(state) > 0.07) continue;
    const roll = nextRandom(state);
    let text;
    if (roll < 0.3) {
      rival.promoDays = 3;
      text = `${rival.name} აქციას იწყებს — 3 დღე მეტ მომხმარებელს მიიზიდავს.`;
    } else if (roll < 0.55) {
      rival.priceRatio = clamp(rival.priceRatio * 0.94, 0.75, 1.4);
      text = `${rival.name} ფასებს ამცირებს ~6%-ით.`;
    } else if (roll < 0.75) {
      rival.appeal = clamp(rival.appeal + 6, 0, 90);
      text = `${rival.name} რემონტი დაასრულა — უფრო მიმზიდველი გახდა.`;
    } else if (roll < 0.9) {
      rival.baseReputation = clamp(rival.baseReputation + 3, 5, 95);
      text = `${rival.name} ხარისხს აუმჯობესებს.`;
    } else {
      rival.priceRatio = clamp(rival.priceRatio * 1.06, 0.75, 1.4);
      text = `${rival.name} ფასებს ზრდის — შანსია მომხმარებლების გადმოსაბირებლად.`;
    }
    if (relevant || rival.famous) news(state, relevant ? 'bad' : 'neutral', text);
  }
  spawnRival(state, ctx, results);
}

function spawnRival(state, ctx, results) {
  const hot = results.filter((result) => result.open && result.net > 500);
  const chance = 0.015 + (hot.length ? 0.04 : 0);
  if (nextRandom(state) > chance) return;
  const target = hot.length ? pick(state, hot) : null;
  const property = target ? ctx.properties[target.propertyKey] : pick(state, ctx.world.properties);
  const typeKey = target ? target.type : pick(state, ctx.world.businessTypes).key;
  const taken = new Set(state.competitors.map((rival) => rival.name));
  const name = RIVAL_NAMES[typeKey].find((candidate) => !taken.has(candidate));
  if (!name) return;
  state.competitors.push({
    key: `n${state.day}`,
    name,
    type: typeKey,
    district: property.district,
    x: Math.round(property.x + between(state, -60, 60)),
    y: Math.round(property.y + between(state, -45, 45)),
    reputation: 40,
    baseReputation: 52,
    appeal: 30,
    priceRatio: 0.92,
    active: true,
    health: 55,
    promoDays: 3,
  });
  const where = ctx.districts[property.district].name;
  news(state, target ? 'bad' : 'neutral', target ? `${name} გაიხსნა თქვენი „${target.name}“-ის მახლობლად — თქვენმა წარმატებამ მიმბაძველი მოიზიდა.` : `${where}: ახალი კონკურენტი — ${name}.`);
}

