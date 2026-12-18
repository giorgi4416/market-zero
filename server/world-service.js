import { connectMongo, isConnected, lastMongoError } from './db.js';
import { WORLD_MODELS } from './models.js';
import { WORLD } from './world-data.js';

const RETRY_MS = 15000;
let lastAttempt = 0;

/** Writes the world content to MongoDB, replacing what is there. Used by `npm run seed` and on first start. */
export async function seedWorld() {
  const counts = {};
  for (const [name, Model] of Object.entries(WORLD_MODELS)) {
    await Model.deleteMany({});
    await Model.insertMany(WORLD[name]);
    counts[name] = WORLD[name].length;
  }
  return counts;
}

async function readWorld() {
  const world = {};
  for (const [name, Model] of Object.entries(WORLD_MODELS)) {
    world[name] = await Model.find({}, { _id: 0 }).sort({ key: 1 }).lean();
  }
  return world;
}

function isEmpty(world) {
  return Object.values(world).some((list) => list.length === 0);
}

/**
 * The game world for a new game. From MongoDB when it is reachable (seeding an empty database once);
 * otherwise the bundled demo data, clearly labelled with source "demo" and the reason.
 */
export async function loadWorld() {
  if (!isConnected() && Date.now() - lastAttempt > RETRY_MS) {
    lastAttempt = Date.now();
    await connectMongo();
  }
  if (!isConnected()) {
    return { source: 'demo', reason: `MongoDB მიუწვდომელია (${lastMongoError() || 'კავშირი ვერ დამყარდა'})`, world: WORLD };
  }
  try {
    let world = await readWorld();
    if (isEmpty(world)) {
      const counts = await seedWorld();
      console.log('[market-zero] MongoDB was empty: seeded the game world', counts);
      world = await readWorld();
    }
    return { source: 'mongodb', reason: null, world };
  } catch (error) {
    return { source: 'demo', reason: `MongoDB შეცდომა: ${error.message}`, world: WORLD };
  }
}
