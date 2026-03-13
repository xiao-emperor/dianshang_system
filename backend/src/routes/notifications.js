import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

// ── 获取通知列表 ─────────────────────────────────────────────────────
router.get('/', (req, res) => {
  const userId = req.user.id;
  const { type, is_read, page = 1, pageSize = 20 } = req.query;
  const limit = Math.min(Number(pageSize) || 20, 100);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

  let where = 'WHERE n.user_id = ?';
  const params = [userId];

  if (type && type !== 'all') {
    where += ' AND n.type = ?';
    params.push(type);
  }
  if (is_read !== undefined && is_read !== '') {
    where += ' AND n.is_read = ?';
    params.push(Number(is_read));
  }

  const total = db.count(`SELECT COUNT(*) FROM notifications n ${where}`, params);
  const items = db.query(
    `SELECT n.* FROM notifications n ${where} ORDER BY n.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  res.json({ items, total, page: Number(page), pageSize: limit });
});

// ── 未读数量 ─────────────────────────────────────────────────────────
router.get('/unread-count', (req, res) => {
  const userId = req.user.id;
  const notifCount = db.count(
    'SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0', [userId]
  );
  const msgCount = db.count(
    'SELECT COUNT(*) FROM messages WHERE to_user_id = ? AND is_read = 0', [userId]
  );
  res.json({ notifications: notifCount, messages: msgCount, total: notifCount + msgCount });
});

// ── 标记已读（单条） ─────────────────────────────────────────────────
router.put('/:id/read', (req, res) => {
  const userId = req.user.id;
  db.run('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, userId]);
  db.save();
  res.json({ message: '已标记为已读' });
});

// ── 全部已读 ─────────────────────────────────────────────────────────
router.put('/read-all', (req, res) => {
  const userId = req.user.id;
  const { type } = req.body;
  if (type && type !== 'all') {
    db.run('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND type = ? AND is_read = 0', [userId, type]);
  } else {
    db.run('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]);
  }
  db.save();
  res.json({ message: '已全部标记为已读' });
});

// ── 删除通知 ─────────────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  db.run('DELETE FROM notifications WHERE id = ? AND user_id = ?', [req.params.id, userId]);
  db.save();
  res.json({ message: '已删除' });
});

// ── 站内信列表 ───────────────────────────────────────────────────────
router.get('/messages', (req, res) => {
  const userId = req.user.id;
  const { page = 1, pageSize = 20 } = req.query;
  const limit = Math.min(Number(pageSize) || 20, 100);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

  const total = db.count('SELECT COUNT(*) FROM messages WHERE to_user_id = ?', [userId]);
  const items = db.query(
    `SELECT m.*, u.nickname as from_nickname, u.avatar as from_avatar
     FROM messages m
     LEFT JOIN users u ON u.id = m.from_user_id
     WHERE m.to_user_id = ?
     ORDER BY m.created_at DESC LIMIT ? OFFSET ?`,
    [userId, limit, offset]
  );

  res.json({ items, total, page: Number(page), pageSize: limit });
});

// ── 发送站内信 ───────────────────────────────────────────────────────
router.post('/messages', (req, res) => {
  const fromId = req.user.id;
  const { to_user_id, title, content } = req.body;
  if (!to_user_id || !title || !content) {
    return res.status(400).json({ message: '收件人、标题和内容不能为空' });
  }
  const recipient = db.queryOne('SELECT id FROM users WHERE id = ?', [to_user_id]);
  if (!recipient) return res.status(404).json({ message: '收件人不存在' });

  db.run(
    'INSERT INTO messages (from_user_id, to_user_id, title, content) VALUES (?,?,?,?)',
    [fromId, to_user_id, title, content]
  );
  db.save();
  res.json({ message: '发送成功' });
});

// ── 标记站内信已读 ───────────────────────────────────────────────────
router.put('/messages/:id/read', (req, res) => {
  const userId = req.user.id;
  db.run('UPDATE messages SET is_read = 1 WHERE id = ? AND to_user_id = ?', [req.params.id, userId]);
  db.save();
  res.json({ message: '已标记为已读' });
});

// ── 站内信全部已读 ───────────────────────────────────────────────────
router.put('/messages/read-all', (req, res) => {
  const userId = req.user.id;
  db.run('UPDATE messages SET is_read = 1 WHERE to_user_id = ? AND is_read = 0', [userId]);
  db.save();
  res.json({ message: '已全部标记为已读' });
});

// ── 删除站内信 ───────────────────────────────────────────────────────
router.delete('/messages/:id', (req, res) => {
  const userId = req.user.id;
  db.run('DELETE FROM messages WHERE id = ? AND to_user_id = ?', [req.params.id, userId]);
  db.save();
  res.json({ message: '已删除' });
});

export default router;
