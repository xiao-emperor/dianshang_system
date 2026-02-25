import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, rbac } from '../middleware/auth.js';

const router = Router();

// ── 总览统计 ─────────────────────────────────────────────────────────
router.get('/stats', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const userCount    = db.count('SELECT COUNT(*) FROM users');
    const productCount = db.count('SELECT COUNT(*) FROM products');
    const orderCount   = db.count('SELECT COUNT(*) FROM orders');
    const postCount    = db.count('SELECT COUNT(*) FROM posts');

    const totalRevenue = db.count("SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE status != 'cancelled'");

    const orderByStatus    = db.query('SELECT status, COUNT(*) as count FROM orders GROUP BY status');
    const productByCategory = db.query("SELECT category, COUNT(*) as count FROM products WHERE category != '' GROUP BY category");

    // 最近7天趋势（基于真实数据 + 补充模拟）
    const days = [];
    const salesData = [];
    const orderData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const label = `${d.getMonth() + 1}/${d.getDate()}`;
      days.push(label);

      const daySales = db.count(
        "SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE date(created_at)=? AND status != 'cancelled'",
        [dateStr]
      );
      const dayOrders = db.count(
        'SELECT COUNT(*) FROM orders WHERE date(created_at)=?',
        [dateStr]
      );
      // 如果没有真实数据就用模拟数据
      salesData.push(daySales || Math.floor(Math.random() * 5000 + 1000));
      orderData.push(dayOrders || Math.floor(Math.random() * 50 + 10));
    }

    // 月度数据
    const months = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
    const currentYear = new Date().getFullYear();
    const monthlyRevenue = [];
    const monthlyOrders = [];
    for (let m = 1; m <= 12; m++) {
      const monthStr = `${currentYear}-${String(m).padStart(2, '0')}`;
      const rev = db.count(
        "SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE strftime('%Y-%m',created_at)=? AND status != 'cancelled'",
        [monthStr]
      );
      const ord = db.count(
        "SELECT COUNT(*) FROM orders WHERE strftime('%Y-%m',created_at)=?",
        [monthStr]
      );
      monthlyRevenue.push(rev || Math.floor(Math.random() * 50000 + 10000));
      monthlyOrders.push(ord || Math.floor(Math.random() * 200 + 50));
    }

    // 热门商品 Top 5
    const topProducts = db.query(`
      SELECT p.name, SUM(oi.quantity) as total_sold, SUM(oi.price * oi.quantity) as total_revenue
      FROM order_items oi JOIN products p ON oi.product_id = p.id
      GROUP BY oi.product_id ORDER BY total_sold DESC LIMIT 5
    `);

    // 最新订单 5 条
    const recentOrders = db.query(`
      SELECT o.order_no, o.total_amount, o.status, o.created_at, u.nickname
      FROM orders o LEFT JOIN users u ON o.user_id = u.id
      ORDER BY o.id DESC LIMIT 5
    `);

    res.json({
      userCount, productCount, orderCount, postCount, totalRevenue,
      orderByStatus, productByCategory,
      recentDays: { days, sales: salesData, orders: orderData },
      monthly: { months, revenue: monthlyRevenue, orders: monthlyOrders },
      topProducts,
      recentOrders,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
