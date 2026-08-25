const express = require('express');
const pool = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// POST /api/orders -- checkout. Body: { items: [{product_id, quantity}], shipping_address }
router.post('/', requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const { items, shipping_address } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart items are required' });
    }
    if (!shipping_address) {
      return res.status(400).json({ error: 'Shipping address is required' });
    }

    await client.query('BEGIN');

    let total = 0;
    const lineItems = [];

    // Validate stock and compute total using current DB prices (never trust client prices)
    for (const item of items) {
      const result = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [
        item.product_id,
      ]);
      if (result.rows.length === 0) {
        throw { status: 404, message: `Product ${item.product_id} not found` };
      }
      const product = result.rows[0];
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) {
        throw { status: 400, message: `Invalid quantity for ${product.name}` };
      }
      if (product.stock < qty) {
        throw { status: 400, message: `Not enough stock for ${product.name}` };
      }
      total += Number(product.price) * qty;
      lineItems.push({ product_id: product.id, quantity: qty, price: product.price });
    }

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, total_amount, status, shipping_address)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [req.user.id, total.toFixed(2), 'pending', shipping_address]
    );
    const orderId = orderResult.rows[0].id;

    for (const li of lineItems) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)',
        [orderId, li.product_id, li.quantity, li.price]
      );
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [
        li.quantity,
        li.product_id,
      ]);
    }

    await client.query('COMMIT');

    const orderRows = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    res.status(201).json(orderRows.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.status) {
      res.status(err.status).json({ error: err.message });
    } else {
      console.error(err);
      res.status(500).json({ error: 'Failed to place order' });
    }
  } finally {
    client.release();
  }
});

// GET /api/orders/mine -- current user's own order history
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const ordersResult = await pool.query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    const orders = ordersResult.rows;
    for (const order of orders) {
      const itemsResult = await pool.query(
        `SELECT oi.*, p.name AS product_name FROM order_items oi
         JOIN products p ON p.id = oi.product_id WHERE oi.order_id = $1`,
        [order.id]
      );
      order.items = itemsResult.rows;
    }
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch your orders' });
  }
});

// GET /api/orders -- admin only, all orders
router.get('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// PUT /api/orders/:id/status -- admin only, update order status
router.put('/:id/status', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { status } = req.body;
    const valid = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!valid.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${valid.join(', ')}` });
    }
    const result = await pool.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [
      status,
      req.params.id,
    ]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Order not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

module.exports = router;
