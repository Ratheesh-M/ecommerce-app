const { Pool } = require('pg');
require('dotenv').config();

// Render (and most managed Postgres hosts) provide a single DATABASE_URL.
// Fall back to individual DB_* vars for local development.
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
    })
  : new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'ecommerce_db',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    });

module.exports = pool;
