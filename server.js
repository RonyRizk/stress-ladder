// Shoply: a tiny shop API. The products live in a (pretend) database: see db.js.
const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const db = require('./db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Facts about THIS running copy of the server, shown by /api/stats.
const startedAt = new Date();
const serverId = crypto.randomUUID().slice(0, 4);
let requests = 0;

// GET /health
// "Are you alive?" Does not touch the database. Answers 200 { status: 'ok' }.
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// GET /api/products
// The whole catalogue: 200 [ { id, name, price }, ... ]. One database query.
app.get('/api/products', async (req, res) => {
  requests++;
  const products = await db.getProducts();
  res.json(products);
});

// GET /api/products/3
// One product: 200 { id, name, price }, or 404 if that id does not exist.
app.get('/api/products/:id', async (req, res) => {
  requests++;
  const product = await db.getProduct(Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'No such product' });
  res.json(product);
});

// PUT /api/products/3       body: { "price": 42 }
// Change a price in the database. Answers 200 with the updated product.
app.put('/api/products/:id', async (req, res) => {
  const price = Number((req.body || {}).price);
  if (!(price > 0)) return res.status(400).json({ error: 'A price must be a number above 0' });
  const product = await db.updatePrice(Number(req.params.id), price);
  if (!product) return res.status(404).json({ error: 'No such product' });
  res.json(product);
});

// GET /api/stats
// The server's own counters: how many requests it got, and how many times
// it had to ask the database. Our proof for the whole session.
app.get('/api/stats', (req, res) => {
  res.json({
    serverId,
    startedAt,
    requests,
    dbQueries: db.stats.queries,
    dbGaveUp: db.stats.gaveUp,
  });
});

// POST /api/stats/reset
// Put the counters back to 0, so every load test starts counting from zero.
app.post('/api/stats/reset', (req, res) => {
  requests = 0;
  db.resetStats();
  res.json({ ok: true });
});

// When the database gives up (too busy), answer 503 "Service Unavailable"
// instead of crashing. Any other surprise is a 500.
app.use((error, req, res, next) => {
  res.status(error.status || 500).json({ error: error.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Shoply is running on http://localhost:${PORT}`));
