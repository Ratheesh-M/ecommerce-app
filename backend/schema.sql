-- Run this once against your Postgres database to create the tables:
--   psql "$DATABASE_URL" -f schema.sql

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(10) NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  description TEXT,
  price       DECIMAL(10,2) NOT NULL,
  image_url   VARCHAR(500),
  category    VARCHAR(100),
  stock       INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id                SERIAL PRIMARY KEY,
  user_id           INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  total_amount      DECIMAL(10,2) NOT NULL,
  status            VARCHAR(12) NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','processing','shipped','delivered','cancelled')),
  shipping_address  VARCHAR(500) NOT NULL,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id          SERIAL PRIMARY KEY,
  order_id    INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  INT NOT NULL REFERENCES products(id),
  quantity    INT NOT NULL,
  price       DECIMAL(10,2) NOT NULL  -- price at time of purchase
);

-- Keep updated_at current on row updates (Postgres has no native ON UPDATE clause)
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seed an admin account: email admin@example.com / password Admin123!
INSERT INTO users (name, email, password_hash, role)
VALUES ('Admin', 'admin@example.com', '$2a$10$aO7dG2Q8wyV.CbMJUfjKUeiBQPuzgREGxSl9PN2p.xZmMNz2HxU9a', 'admin')
ON CONFLICT (email) DO NOTHING;

-- Some sample products
INSERT INTO products (name, description, price, image_url, category, stock)
SELECT * FROM (VALUES
  ('Wireless Mouse', 'Ergonomic 2.4GHz wireless mouse', 19.99, 'https://picsum.photos/seed/mouse/400/300', 'Electronics', 50),
  ('Mechanical Keyboard', 'RGB backlit mechanical keyboard', 59.99, 'https://picsum.photos/seed/keyboard/400/300', 'Electronics', 30),
  ('Cotton T-Shirt', 'Soft 100% cotton crew-neck tee', 14.99, 'https://picsum.photos/seed/tshirt/400/300', 'Apparel', 100),
  ('Running Shoes', 'Lightweight breathable running shoes', 74.99, 'https://picsum.photos/seed/shoes/400/300', 'Apparel', 40),
  ('Coffee Maker', '12-cup programmable coffee maker', 39.99, 'https://picsum.photos/seed/coffee/400/300', 'Home', 25),
  ('Desk Lamp', 'Adjustable LED desk lamp', 22.50, 'https://picsum.photos/seed/lamp/400/300', 'Home', 60)
) AS v(name, description, price, image_url, category, stock)
WHERE NOT EXISTS (SELECT 1 FROM products);
