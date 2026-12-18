import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

import { createApp } from '../server/app.js';
import { connectMongo } from '../server/db.js';
import { WORLD } from '../server/world-data.js';

/** Starts the real Express app on a free port and returns its base URL. */
function listen() {
  return new Promise((resolve) => {
    const server = createApp().listen(0, () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}

const counts = (world) => Object.fromEntries(Object.entries(world).map(([name, list]) => [name, list.length]));

describe('world API', () => {
  let mongo;
  let app;

  before(async () => {
    app = await listen();
  });

  after(async () => {
    app.server.close();
    await mongoose.disconnect();
    await mongo?.stop();
  });

  it('falls back to labelled demo data when MongoDB is unreachable', async () => {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/unreachable';
    const body = await (await fetch(`${app.url}/api/world`)).json();
    assert.equal(body.source, 'demo');
    assert.match(body.reason, /MongoDB/);
    assert.deepEqual(counts(body.world), counts(WORLD));
    const health = await (await fetch(`${app.url}/api/health`)).json();
    assert.equal(health.worldSource, 'demo');
  });

  it('serves the world from MongoDB, seeding an empty database', async () => {
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri('market-zero-test');
    assert.equal(await connectMongo(), true);
    const body = await (await fetch(`${app.url}/api/world`)).json();
    assert.equal(body.source, 'mongodb');
    assert.equal(body.reason, null);
    assert.deepEqual(counts(body.world), counts(WORLD));
    const c1 = body.world.properties.find((p) => p.key === 'c1');
    assert.equal(c1.price, 42000);
    assert.equal('_id' in c1, false);
    const stored = await mongoose.connection.db.collection('properties').countDocuments();
    assert.equal(stored, WORLD.properties.length);
  });

  it('stores no player data: only world collections exist', async () => {
    const names = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name).sort();
    assert.deepEqual(names, ['businesstypes', 'competitors', 'districts', 'furnitures', 'properties', 'suppliers']);
  });

  it('serves the game page and its scripts', async () => {
    const html = await (await fetch(`${app.url}/`)).text();
    assert.match(html, /<script type="module" src="\/js\/main.js">/);
    assert.equal((await fetch(`${app.url}/js/main.js`)).status, 200);
    assert.equal((await fetch(`${app.url}/css/store.css`)).status, 200);
  });
});
