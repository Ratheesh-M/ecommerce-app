const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = require('./config/db');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

// 404 handler
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// Generic error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Applies schema.sql on boot. Safe to run every startup: every statement in
// schema.sql is idempotent (CREATE TABLE IF NOT EXISTS / ON CONFLICT DO NOTHING),
// so this only does real work the first time it connects to a fresh database.
async function runMigrations() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Database schema is up to date.');
}

const PORT = process.env.PORT || 5000;

runMigrations()
  .catch((err) => {
    console.error('Migration failed (continuing to start server):', err.message);
  })
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`E-commerce API running on http://localhost:${PORT}`);
    });
  });
