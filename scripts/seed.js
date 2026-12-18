import mongoose from 'mongoose';

import { connectMongo, lastMongoError, mongoUri, safeUri } from '../server/db.js';
import { seedWorld } from '../server/world-service.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file: use MONGODB_URI from the environment or the local default
}

const uri = mongoUri();
console.log(`Seeding MARKET ZERO world into ${safeUri(uri)} ...`);
if (!(await connectMongo(uri))) {
  console.error(`Could not connect to MongoDB: ${lastMongoError()}`);
  console.error('Start MongoDB or set MONGODB_URI in .env, then run `npm run seed` again.');
  process.exit(1);
}
const counts = await seedWorld();
console.log('Done:', counts);
await mongoose.disconnect();
