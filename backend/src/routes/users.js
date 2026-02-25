import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { authMiddleware, rbac } from '../middleware/auth.js';

const router = Router();

// ── 用户列表（分页 + 搜索 + 角色筛选）────────────────────────────────
router.get('/', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const { page = 1, pageSize = 10, keyword = '', role = '' } = req.query;
    const pg = Math.max(1, Number(page));
    const ps = Math.min(100, Math.max(1, Number(pageSize)));
    const offset = (pg - 1) * ps;

    let where = 'WHERE 1=1';
    const params = [];
    if (keyword) { where += ' AND (username LIKE ? OR nickname LIKE ? OR email LIKE ?)'; params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }
    if (role) { where += ' AND role = ?'; params.push(role); }

    const total = db.count(`SELECT COUNT(*) FROM users ${where}`, params);
    const list = db.query(
      `SELECT id, username, nickname, avatar, email, role, status, created_at FROM users ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, ps, offset]
    );
    res.json({ list, total, page: pg, pageSize: ps });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 获取单个用户 ─────────────────────────────────────────────────────
router.get('/:id', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const user = db.queryOne(
      'SELECT id, username, nickname, avatar, email, role, status, created_at FROM users WHERE id = ?',
      [Number(req.params.id)]
    );
    if (!user) return res.status(404).json({ message: '用户不存在' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 更新用户 ─────────────────────────────────────────────────────────
router.put('/:id', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const target = db.queryOne('SELECT id FROM users WHERE id = ?', [Number(req.params.id)]);
    if (!target) return res.status(404).json({ message: '用户不存在' });

    const { nickname, email, role, status } = req.body;
    const validRoles = ['admin', 'editor', 'user'];
    if (role && !validRoles.includes(role)) return res.status(400).json({ message: '无效角色' });

    db.run('UPDATE users SET nickname=?, email=?, role=?, status=? WHERE id=?',
      [nickname ?? '', email ?? '', role ?? 'user', status ?? 1, Number(req.params.id)]);
    db.save();
    res.json({ message: '更新成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 重置密码 ─────────────────────────────────────────────────────────
router.put('/:id/reset-password', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const target = db.queryOne('SELECT id FROM users WHERE id = ?', [Number(req.params.id)]);
    if (!target) return res.status(404).json({ message: '用户不存在' });

    const hashed = bcrypt.hashSync('123456', 10);
    db.run('UPDATE users SET password=? WHERE id=?', [hashed, Number(req.params.id)]);
    db.save();
    res.json({ message: '密码已重置为 123456' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 删除用户 ─────────────────────────────────────────────────────────
router.delete('/:id', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ message: '不能删除自己' });
    const target = db.queryOne('SELECT id FROM users WHERE id = ?', [id]);
    if (!target) return res.status(404).json({ message: '用户不存在' });

    db.run('DELETE FROM comments  WHERE user_id = ?', [id]);
    db.run('DELETE FROM post_likes WHERE user_id = ?', [id]);
    db.run('DELETE FROM posts WHERE user_id = ?', [id]);
    db.run('DELETE FROM users WHERE id = ?', [id]);
    db.save();
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
