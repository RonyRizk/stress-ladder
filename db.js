// db.js: a PRETEND database, so every laptop and every server behaves the same.
// It copies two facts that are true for every real database:
//   1. A query takes time.                      Here: 200 ms each.
//   2. Only a few queries can run at one time.  Here: 5 (a real database calls
//      these "connections", and the group of them a "connection pool").
// A query that finds all 5 connections busy waits in a line. If it has waited
// 2 seconds and there is still no free connection, it gives up with an error.

const QUERY_MS = 200;
const POOL_SIZE = 5;
const MAX_WAIT_MS = 2000;

// The "table" of products. Prices are in dollars.
const products = [
  { id: 1, name: 'Wireless Mouse', price: 25 },
  { id: 2, name: 'Mechanical Keyboard', price: 79 },
  { id: 3, name: 'USB-C Hub', price: 39 },
  { id: 4, name: 'Laptop Stand', price: 45 },
  { id: 5, name: 'Webcam HD', price: 59 },
  { id: 6, name: 'Noise-Cancelling Headset', price: 129 },
  { id: 7, name: '27-inch Monitor', price: 249 },
  { id: 8, name: 'Desk Lamp', price: 29 },
  { id: 9, name: 'External SSD 1TB', price: 99 },
  { id: 10, name: 'Mouse Pad XL', price: 15 },
  { id: 11, name: 'Phone Charger', price: 19 },
  { id: 12, name: 'Bluetooth Speaker', price: 49 },
];

let busy = 0;        // connections in use right now
const line = [];     // queries waiting for a free connection
const stats = { queries: 0, gaveUp: 0 };

// Run one query: take a connection (or wait in line), work for QUERY_MS, give the connection back.
function query(work) {
  return new Promise((resolve, reject) => {
    const start = () => {
      busy++;
      stats.queries++;
      setTimeout(() => {
        busy--;
        resolve(work());
        const next = line.shift();          // someone waiting? It is their turn.
        if (next) {
          clearTimeout(next.timer);
          next.start();
        }
      }, QUERY_MS);
    };

    if (busy < POOL_SIZE) return start();

    const waiting = { start };
    waiting.timer = setTimeout(() => {
      line.splice(line.indexOf(waiting), 1);
      stats.gaveUp++;
      const error = new Error('The database is too busy');
      error.status = 503;
      reject(error);
    }, MAX_WAIT_MS);
    line.push(waiting);
  });
}

// The answers are COPIES, like rows read from a real database.
const copy = (value) => JSON.parse(JSON.stringify(value));

module.exports = {
  stats,
  getProducts: () => query(() => copy(products)),
  getProduct: (id) => query(() => copy(products.find((p) => p.id === id) || null)),
  updatePrice: (id, price) =>
    query(() => {
      const product = products.find((p) => p.id === id);
      if (product) product.price = price;
      return copy(product || null);
    }),
  resetStats: () => {
    stats.queries = 0;
    stats.gaveUp = 0;
  },
};
