import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

// helper: fill missing data with simulated values
function fillOrSim(real, simFn) { return real || simFn(); }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1) + min); }

// ── 总览统计 ─────────────────────────────────────────────────────────
router.get('/stats', authMiddleware, (req, res) => {
  try {
    const userCount    = db.count('SELECT COUNT(*) FROM users');
    const productCount = db.count('SELECT COUNT(*) FROM products');
    const orderCount   = db.count('SELECT COUNT(*) FROM orders');
    const postCount    = db.count('SELECT COUNT(*) FROM posts');
    const totalRevenue = db.count("SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE status != 'cancelled'");

    const orderByStatus     = db.query('SELECT status, COUNT(*) as count FROM orders GROUP BY status');
    const productByCategory = db.query("SELECT category, COUNT(*) as count FROM products WHERE category != '' GROUP BY category");

    // ── 近7天趋势 ───────────────────────────────────────────────────
    const days = [], salesData = [], orderData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      days.push(`${d.getMonth()+1}/${d.getDate()}`);
      salesData.push(fillOrSim(
        db.count("SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE date(created_at)=? AND status!='cancelled'", [dateStr]),
        () => randInt(2000, 8000)
      ));
      orderData.push(fillOrSim(
        db.count('SELECT COUNT(*) FROM orders WHERE date(created_at)=?', [dateStr]),
        () => randInt(15, 60)
      ));
    }

    // ── 月度数据 + 同比环比 ─────────────────────────────────────────
    const months = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
    const curYear = new Date().getFullYear();
    const prevYear = curYear - 1;
    const monthlyRevenue = [], monthlyOrders = [];
    const prevYearRevenue = [], prevYearOrders = [];
    const momRevenue = [], yoyRevenue = [];
    for (let m = 1; m <= 12; m++) {
      const ms = String(m).padStart(2,'0');
      const curRev = fillOrSim(
        db.count("SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE strftime('%Y-%m',created_at)=? AND status!='cancelled'", [`${curYear}-${ms}`]),
        () => randInt(15000, 65000)
      );
      const curOrd = fillOrSim(
        db.count("SELECT COUNT(*) FROM orders WHERE strftime('%Y-%m',created_at)=?", [`${curYear}-${ms}`]),
        () => randInt(50, 250)
      );
      const prvRev = randInt(12000, 55000);
      const prvOrd = randInt(40, 200);

      monthlyRevenue.push(curRev);
      monthlyOrders.push(curOrd);
      prevYearRevenue.push(prvRev);
      prevYearOrders.push(prvOrd);

      // 环比 MoM
      const prevMonthRev = m > 1 ? monthlyRevenue[m-2] : prvRev;
      momRevenue.push(prevMonthRev > 0 ? Math.round((curRev - prevMonthRev) / prevMonthRev * 10000) / 100 : 0);
      // 同比 YoY
      yoyRevenue.push(prvRev > 0 ? Math.round((curRev - prvRev) / prvRev * 10000) / 100 : 0);
    }

    // ── 热门商品 Top 10 ─────────────────────────────────────────────
    const topProducts = db.query(`
      SELECT p.name, p.category, SUM(oi.quantity) as total_sold, SUM(oi.price * oi.quantity) as total_revenue
      FROM order_items oi JOIN products p ON oi.product_id = p.id
      GROUP BY oi.product_id ORDER BY total_revenue DESC LIMIT 10
    `);

    // ── 分类销售占比 ────────────────────────────────────────────────
    const categorySales = db.query(`
      SELECT p.category, SUM(oi.price * oi.quantity) as revenue, SUM(oi.quantity) as sold
      FROM order_items oi JOIN products p ON oi.product_id = p.id
      WHERE p.category != ''
      GROUP BY p.category ORDER BY revenue DESC
    `);

    // ── 用户增长趋势 (近30天) ───────────────────────────────────────
    const userGrowth = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const label = `${d.getMonth()+1}/${d.getDate()}`;
      const newUsers = fillOrSim(
        db.count("SELECT COUNT(*) FROM users WHERE date(created_at)=?", [dateStr]),
        () => randInt(0, 8)
      );
      const cumulative = fillOrSim(
        db.count("SELECT COUNT(*) FROM users WHERE date(created_at)<=?", [dateStr]),
        () => userCount - (29-i) + randInt(0, 3)
      );
      userGrowth.push({ date: label, newUsers, cumulative });
    }

    // ── 转化率 / 复购率 ─────────────────────────────────────────────
    const totalUsers = userCount || 1;
    const usersWithOrders = db.count('SELECT COUNT(DISTINCT user_id) FROM orders');
    const conversionRate = Math.round(usersWithOrders / totalUsers * 10000) / 100;

    const usersWithMultiple = db.count('SELECT COUNT(*) FROM (SELECT user_id FROM orders GROUP BY user_id HAVING COUNT(*)>1)');
    const repurchaseRate = usersWithOrders > 0 ? Math.round(usersWithMultiple / usersWithOrders * 10000) / 100 : 0;

    const avgOrderValue = db.count("SELECT COALESCE(AVG(total_amount),0) FROM orders WHERE status!='cancelled'");
    const avgOrdersPerUser = usersWithOrders > 0 ? Math.round(orderCount / usersWithOrders * 100) / 100 : 0;

    // ── 订单时间热力图 (hour × weekday) ─────────────────────────────
    const heatmapRaw = db.query(`
      SELECT
        CAST(strftime('%w', created_at) AS INTEGER) as weekday,
        CAST(strftime('%H', created_at) AS INTEGER) as hour,
        COUNT(*) as count
      FROM orders GROUP BY weekday, hour
    `);
    // Fill 7×24 grid
    const heatmapData = [];
    for (let w = 0; w < 7; w++) {
      for (let h = 0; h < 24; h++) {
        const found = heatmapRaw.find(r => r.weekday === w && r.hour === h);
        heatmapData.push([h, w, found ? found.count : randInt(0, 5)]);
      }
    }

    // ── 漏斗图 (模拟 browse→cart→order→paid→delivered) ───────────────
    const browseSim = orderCount * randInt(12, 20);
    const cartSim   = Math.round(browseSim * (randInt(20, 35) / 100));
    const orderSim  = orderCount;
    const paidCount = db.count("SELECT COUNT(*) FROM orders WHERE status IN ('paid','shipped','delivered')");
    const deliveredCount = db.count("SELECT COUNT(*) FROM orders WHERE status='delivered'");
    const funnel = [
      { name: '浏览商品', value: browseSim },
      { name: '加入购物车', value: cartSim },
      { name: '提交订单', value: orderSim },
      { name: '完成支付', value: paidCount || Math.round(orderSim * 0.7) },
      { name: '确认收货', value: deliveredCount || Math.round(orderSim * 0.4) },
    ];

    // ── 最新订单 ────────────────────────────────────────────────────
    const recentOrders = db.query(`
      SELECT o.order_no, o.total_amount, o.status, o.created_at, u.nickname
      FROM orders o LEFT JOIN users u ON o.user_id = u.id ORDER BY o.id DESC LIMIT 5
    `);

    res.json({
      userCount, productCount, orderCount, postCount, totalRevenue,
      orderByStatus, productByCategory,
      recentDays: { days, sales: salesData, orders: orderData },
      monthly: {
        months, revenue: monthlyRevenue, orders: monthlyOrders,
        prevRevenue: prevYearRevenue, prevOrders: prevYearOrders,
        momRevenue, yoyRevenue,
      },
      topProducts,
      categorySales,
      userGrowth,
      conversion: { conversionRate, repurchaseRate, avgOrderValue: Math.round(avgOrderValue), avgOrdersPerUser },
      heatmapData,
      funnel,
      recentOrders,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: err.message });
  }
});

export default router;
