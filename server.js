import { createApp } from './server/app.js';
import { connectMongo, lastMongoError, mongoUri, safeUri } from './server/db.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file: use MONGODB_URI from the environment or the local default
}

const port = Number(process.env.PORT) || 3000;
const uri = mongoUri();
if (await connectMongo(uri)) console.log(`[market-zero] MongoDB connected: ${safeUri(uri)}`);
else console.warn(`[market-zero] MongoDB unavailable (${lastMongoError()}). Serving DEMO world data until it is reachable.`);

// Express 5 passes listen errors (e.g. port already in use) to this callback.
createApp().listen(port, (error) => {
  if (error) {
    console.error(`[market-zero] Could not start on port ${port}: ${error.message}. Close the other program using it or set PORT in .env.`);
    process.exit(1);
  }
  console.log(`[market-zero] Game running at http://localhost:${port}`);
});
