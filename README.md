# ShopEasy — Basic E-Commerce App

A full-stack online store: product catalog, cart, checkout, order tracking,
and role-based access (Admin/User), built with:

- **Backend:** Node.js + Express, REST API, JWT auth, PostgreSQL (via `pg`)
- **Frontend:** Two plain HTML/JS files (no build step, no framework) — open directly in a browser
- **Database:** PostgreSQL (deployed on Render)

## Project structure

```
ecommerce-app/
  backend/
    config/db.js        Postgres connection pool (uses DATABASE_URL if set)
    middleware/auth.js   JWT verification + role check
    routes/auth.js       register / login / me
    routes/products.js   product catalog CRUD
    routes/orders.js     checkout + order tracking
    server.js             Express app entry point
    schema.sql             table definitions + seed data
    .env.example
    package.json
  frontend/
    index.html   storefront (catalog, cart, checkout, my orders)
    admin.html   admin dashboard (manage products, update order status)
```

## 1. Set up the database

**Locally:** install PostgreSQL, create a database, then:

```bash
psql -U postgres -d ecommerce_db -f backend/schema.sql
```

**On Render:** the Postgres instance and its connection string are
provisioned for you (see the deploy section below) — Render exposes it as
`DATABASE_URL`, which `config/db.js` picks up automatically.

Either way, `schema.sql` creates all tables, a seed admin account, and a
handful of sample products.

**Seed admin login:** `admin@example.com` / `Admin123!`
(Change this password after your first login — there's no "change password"
UI yet, so update it directly in the `users` table or via the register
endpoint plus a manual role update.)

## 2. Configure and run the backend locally

```bash
cd backend
cp .env.example .env
# edit .env with your Postgres credentials
npm install
npm start
```

The API starts on `http://localhost:5000` by default. Check it's alive:

```bash
curl http://localhost:5000/api/health
```

## 3. Open the frontend

Just open the HTML files in a browser (no build step required):

- `frontend/index.html` — the storefront customers use to browse, add to
  cart, log in/register, and check out
- `frontend/admin.html` — the admin dashboard for managing products and
  updating order status

Both files call the API at `http://localhost:5000/api` — once your backend
is deployed on Render, update the `API_BASE` constant near the top of each
file's `<script>` block to your Render service URL (e.g.
`https://your-service.onrender.com/api`).

## How auth & roles work

- New accounts created through the storefront's "Sign up" form are always
  role `user`.
- The seeded account (or any user you manually promote in the `users`
  table) has role `admin` and can log into `admin.html`.
- The backend enforces roles server-side (`requireRole('admin')` middleware)
  on every product-write and order-management endpoint — the admin UI is a
  convenience, not the security boundary.
- Auth uses a JWT returned on login/register, stored in `localStorage`, and
  sent as `Authorization: Bearer <token>` on protected requests.

## API overview

| Method | Endpoint                  | Access        | Purpose                        |
|--------|----------------------------|---------------|---------------------------------|
| POST   | /api/auth/register         | Public        | Create a `user` account         |
| POST   | /api/auth/login             | Public        | Log in, get a JWT               |
| GET    | /api/auth/me                 | Logged in     | Current user info               |
| GET    | /api/products                 | Public        | List/search/filter products     |
| GET    | /api/products/:id              | Public        | Product detail                  |
| POST   | /api/products                   | Admin         | Create product                  |
| PUT    | /api/products/:id                 | Admin         | Update product                  |
| DELETE | /api/products/:id                   | Admin         | Delete product                  |
| POST   | /api/orders                          | Logged in     | Checkout (creates an order)     |
| GET    | /api/orders/mine                      | Logged in     | Your own order history          |
| GET    | /api/orders                            | Admin         | All orders                      |
| PUT    | /api/orders/:id/status                   | Admin         | Update order status             |

## Design notes / what's intentionally simple

- The cart lives in the browser (`localStorage`) until checkout — there's no
  server-side "cart" table. This keeps browsing fast and anonymous; login is
  only required at checkout.
- Checkout re-reads prices and stock from the database inside a transaction
  (never trusts prices sent by the client) and decrements stock atomically.
- No payment gateway integration — `placeOrder` just creates the order
  record. Wiring in Stripe/PayPal would slot in right before the
  `POST /api/orders` call.
- No image upload — products take an `image_url` string (paste any image
  link, or point it at your own CDN/S3 bucket later).

## Natural next steps

- Add a "change password" / "forgot password" flow
- Add product image upload instead of URL-only
- Add pagination to the product list and admin order table
- Add a payment provider (Stripe Checkout is the easiest first integration)
- Add automated tests (Jest + supertest for the API is a good starting point)
- Deploy the frontend too (e.g. as a Render static site) instead of opening
  the HTML files locally
