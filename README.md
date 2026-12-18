# MARKET ZERO

A single-player business tycoon: start with 50 000 ₾, buy a property, choose a business, furnish it, stock it, hire staff, beat rivals and open branches.

HTML, CSS, vanilla JavaScript, Node.js, Express, MongoDB and Mongoose. There are no saves: every page load starts a new game.

## Run

```bash
npm install
cp .env.example .env      # set MONGODB_URI (local MongoDB or Atlas)
npm run seed              # optional: the server also seeds an empty database on first use
npm run dev               # http://localhost:3000
```

MongoDB stores only the game world: districts, properties, business types and products, furniture, suppliers and competitors. If MongoDB is unreachable, the game still runs with bundled demo data. The title screen shows a red **DEMO** badge with the reason, and `/api/health` reports `worldSource: "demo"`.

## Test

```bash
npm test
```

The tests cover the game engine (money, purchases, sales, stock-outs, end-of-day accounting, competition and branches). They also cover the server, using MongoDB through an in-memory server and the demo fallback.

## Layout

- `server.js`, `server/`: the Express app with `GET /api/world` and `GET /api/health`, plus the MongoDB models and the world data.
- `public/js/engine/`: game rules and simulation, with no DOM code. The tests use the same modules.
- `public/js/ui/`: the screens, with SVG art drawn in code.
- `public/css/`: the styles. Only local and system fonts are used.
