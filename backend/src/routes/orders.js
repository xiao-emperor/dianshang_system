import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, rbac } from '../middleware/auth.js';

const router = Router();

const VALID_STATUSES = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];

// ── 生成订单号 ───────────────────────────────────────────────────────
function generateOrderNo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `ORD${y}${m}${d}${h}${min}${s}${rand}`;
}

// ── 订单列表（分页 + 搜索 + 状态筛选）────────────────────────────────
router.get('/', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const { page = 1, pageSize = 10, status = '', keyword = '' } = req.query;
    const pg = Math.max(1, Number(page));
    const ps = Math.min(100, Math.max(1, Number(pageSize)));
    const offset = (pg - 1) * ps;

    let where = 'WHERE 1=1';
    const params = [];
    if (status) { where += ' AND o.status = ?'; params.push(status); }
    if (keyword) { where += ' AND (o.order_no LIKE ? OR u.username LIKE ? OR u.nickname LIKE ?)'; params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }

    const total = db.count(`SELECT COUNT(*) FROM orders o LEFT JOIN users u ON o.user_id=u.id ${where}`, params);
    const list = db.query(
      `SELECT o.*, u.username, u.nickname FROM orders o LEFT JOIN users u ON o.user_id=u.id ${where} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
      [...params, ps, offset]
    );
    res.json({ list, total, page: pg, pageSize: ps });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 订单详情 ─────────────────────────────────────────────────────────
router.get('/:id', authMiddleware, (req, res) => {
  try {
    const order = db.queryOne(
      'SELECT o.*, u.username, u.nickname FROM orders o LEFT JOIN users u ON o.user_id=u.id WHERE o.id = ?',
      [Number(req.params.id)]
    );
    if (!order) return res.status(404).json({ message: '订单不存在' });
    order.items = db.query('SELECT * FROM order_items WHERE order_id = ?', [Number(req.params.id)]);
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 创建订单（前台用户下单）──────────────────────────────────────────
router.post('/', authMiddleware, (req, res) => {
  try {
    const { items, address, phone, receiver, remark } = req.body;
    if (!items?.length) return res.status(400).json({ message: '订单商品不能为空' });
    if (!address?.trim()) return res.status(400).json({ message: '收货地址不能为空' });
    if (!phone?.trim()) return res.status(400).json({ message: '手机号不能为空' });

    let totalAmount = 0;
    const resolvedItems = [];
    for (const item of items) {
      const product = db.queryOne('SELECT id, name, price, image, stock FROM products WHERE id = ? AND status = 1', [Number(item.product_id)]);
      if (!product) return res.status(400).json({ message: `商品 ${item.product_id} 不存在或已下架` });
      if (product.stock < (item.quantity || 1)) return res.status(400).json({ message: `${product.name} 库存不足` });
      const qty = Number(item.quantity) || 1;
      totalAmount += product.price * qty;
      resolvedItems.push({ ...product, quantity: qty });
    }

    const orderNo = generateOrderNo();
    db.run('INSERT INTO orders (order_no,user_id,total_amount,status,address,phone,receiver,remark) VALUES (?,?,?,?,?,?,?,?)',
      [orderNo, req.user.id, totalAmount, 'pending', address.trim(), phone.trim(), receiver?.trim() || '', remark?.trim() || '']);
    const orderId = db.lastInsertId();

    for (const item of resolvedItems) {
      db.run('INSERT INTO order_items (order_id,product_id,product_name,product_image,price,quantity) VALUES (?,?,?,?,?,?)',
        [orderId, item.id, item.name, item.image || '', item.price, item.quantity]);
      db.run('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.id]);
    }
    db.save();
    res.json({ message: '下单成功', order_no: orderNo, order_id: orderId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 更新订单状态 ─────────────────────────────────────────────────────
router.put('/:id/status', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) return res.status(400).json({ message: '无效状态' });

    const order = db.queryOne('SELECT id, status FROM orders WHERE id = ?', [Number(req.params.id)]);
    if (!order) return res.status(404).json({ message: '订单不存在' });

    db.run('UPDATE orders SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [status, Number(req.params.id)]);
    db.save();
    res.json({ message: '状态更新成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 修改订单备注 ─────────────────────────────────────────────────────
router.put('/:id/remark', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const { remark } = req.body;
    const order = db.queryOne('SELECT id FROM orders WHERE id = ?', [Number(req.params.id)]);
    if (!order) return res.status(404).json({ message: '订单不存在' });
    db.run('UPDATE orders SET remark=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [remark ?? '', Number(req.params.id)]);
    db.save();
    res.json({ message: '备注更新成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 删除订单 ─────────────────────────────────────────────────────────
router.delete('/:id', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const order = db.queryOne('SELECT id FROM orders WHERE id = ?', [Number(req.params.id)]);
    if (!order) return res.status(404).json({ message: '订单不存在' });
    db.run('DELETE FROM order_items WHERE order_id = ?', [Number(req.params.id)]);
    db.run('DELETE FROM orders WHERE id = ?', [Number(req.params.id)]);
    db.save();
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
