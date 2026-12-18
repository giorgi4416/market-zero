import mongoose from 'mongoose';

let lastError = '';

export const DEFAULT_URI = 'mongodb://127.0.0.1:27017/market-zero';

export function mongoUri() {
  return process.env.MONGODB_URI?.trim() || DEFAULT_URI;
}

/** Hides the password in a connection string before it is logged. */
export function safeUri(uri) {
  return uri.replace(/\/\/([^:/@]+):([^@]+)@/, '//$1:****@');
}

/** Connects once; resolves to true/false instead of throwing so the server can fall back to demo data. */
export async function connectMongo(uri = mongoUri()) {
  if (mongoose.connection.readyState === 1) return true;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    return true;
  } catch (error) {
    lastError = error.message;
    await mongoose.disconnect().catch(() => {});
    return false;
  }
}


export function lastMongoError() {
  return lastError;
}

export function isConnected() {
  return mongoose.connection.readyState === 1;
}
