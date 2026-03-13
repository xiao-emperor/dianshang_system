import db from '../db.js';

// ── Helper: create notification for all admins ──────────────────────
function notifyAdmins(type, title, content, refType = '', refId = null) {
  const admins = db.query("SELECT id FROM users WHERE role = 'admin'");
  for (const admin of admins) {
    db.run(
      'INSERT INTO notifications (user_id, type, title, content, ref_type, ref_id) VALUES (?,?,?,?,?,?)',
      [admin.id, type, title, content, refType, refId]
    );
  }
  if (admins.length) db.save();
}

// ── Helper: create notification for specific user ───────────────────
export function notifyUser(userId, type, title, content, refType = '', refId = null) {
  db.run(
    'INSERT INTO notifications (user_id, type, title, content, ref_type, ref_id) VALUES (?,?,?,?,?,?)',
    [userId, type, title, content, refType, refId]
  );
  db.save();
}

// ── 订单异常检测 ─────────────────────────────────────────────────────
export function checkOrderAnomalies() {
  // 1. 超过24小时未支付的订单
  const unpaid = db.query(
    `SELECT o.id, o.order_no, o.total_amount, o.created_at, u.nickname
     FROM orders o LEFT JOIN users u ON u.id = o.user_id
     WHERE o.status = 'pending'
     AND datetime(o.created_at, '+24 hours') < datetime('now')
     AND o.id NOT IN (
       SELECT DISTINCT ref_id FROM notifications WHERE type = 'order_anomaly' AND ref_type = 'order_unpaid' AND ref_id IS NOT NULL
     )`
  );
  for (const o of unpaid) {
    notifyAdmins(
      'order_anomaly',
      `订单超时未支付`,
      `订单 ${o.order_no}（¥${Number(o.total_amount).toLocaleString()}）已超过24小时未支付，客户：${o.nickname || '未知'}`,
      'order_unpaid', o.id
    );
  }

  // 2. 已取消的高额订单 (>2000)
  const cancelled = db.query(
    `SELECT o.id, o.order_no, o.total_amount, u.nickname
     FROM orders o LEFT JOIN users u ON u.id = o.user_id
     WHERE o.status = 'cancelled' AND o.total_amount > 2000
     AND o.id NOT IN (
       SELECT DISTINCT ref_id FROM notifications WHERE type = 'order_anomaly' AND ref_type = 'order_cancelled_high' AND ref_id IS NOT NULL
     )`
  );
  for (const o of cancelled) {
    notifyAdmins(
      'order_anomaly',
      `高额订单已取消`,
      `订单 ${o.order_no}（¥${Number(o.total_amount).toLocaleString()}）已被取消，客户：${o.nickname || '未知'}`,
      'order_cancelled_high', o.id
    );
  }
}

// ── 库存不足检测 ─────────────────────────────────────────────────────
export function checkLowStock(threshold = 10) {
  const lowItems = db.query(
    `SELECT id, name, stock, category FROM products
     WHERE stock <= ? AND stock > 0 AND status = 1
     AND id NOT IN (
       SELECT DISTINCT ref_id FROM notifications
       WHERE type = 'low_stock' AND ref_id IS NOT NULL
       AND datetime(created_at, '+24 hours') > datetime('now')
     )`,
    [threshold]
  );
  for (const p of lowItems) {
    notifyAdmins(
      'low_stock',
      `库存不足提醒`,
      `商品「${p.name}」(${p.category}) 库存仅剩 ${p.stock} 件，请及时补货`,
      'product', p.id
    );
  }

  // 已售罄
  const outOfStock = db.query(
    `SELECT id, name, category FROM products
     WHERE stock = 0 AND status = 1
     AND id NOT IN (
       SELECT DISTINCT ref_id FROM notifications
       WHERE type = 'low_stock' AND ref_type = 'product_out'
       AND ref_id IS NOT NULL
       AND datetime(created_at, '+24 hours') > datetime('now')
     )`
  );
  for (const p of outOfStock) {
    notifyAdmins(
      'low_stock',
      `商品已售罄`,
      `商品「${p.name}」(${p.category}) 已售罄，请及时补货或下架`,
      'product_out', p.id
    );
  }
}

// ── 定时检查（每5分钟） ──────────────────────────────────────────────
let intervalId = null;

export function startNotificationScheduler() {
  // Run immediately on start
  try {
    checkOrderAnomalies();
    checkLowStock();
    console.log('🔔 通知检查完成');
  } catch (e) {
    console.error('通知检查出错:', e.message);
  }

  // Then every 5 minutes
  intervalId = setInterval(() => {
    try {
      checkOrderAnomalies();
      checkLowStock();
    } catch (e) {
      console.error('通知检查出错:', e.message);
    }
  }, 5 * 60 * 1000);
}

export function stopNotificationScheduler() {
  if (intervalId) clearInterval(intervalId);
}

export default { notifyUser, checkOrderAnomalies, checkLowStock, startNotificationScheduler, stopNotificationScheduler };
