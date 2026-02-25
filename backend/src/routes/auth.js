import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { generateToken, authMiddleware } from '../middleware/auth.js';

const router = Router();

// ── 注册 ────────────────────────────────────────────────────────────────
router.post('/register', (req, res) => {
  try {
    const { username, password, nickname } = req.body;
    if (!username?.trim()) return res.status(400).json({ message: '用户名不能为空' });
    if (!password || password.length < 4) return res.status(400).json({ message: '密码至少4位' });
    if (username.length > 32) return res.status(400).json({ message: '用户名最长32位' });

    const existing = db.queryOne('SELECT id FROM users WHERE username = ?', [username]);
    if (existing) return res.status(400).json({ message: '用户名已存在' });

    const hashed = bcrypt.hashSync(password, 10);
    db.run('INSERT INTO users (username, password, nickname, role) VALUES (?,?,?,?)',
      [username.trim(), hashed, (nickname || username).trim(), 'user']);
    const id = db.lastInsertId();
    db.save();

    const user = db.queryOne('SELECT id, username, nickname, avatar, role FROM users WHERE id = ?', [id]);
    res.json({ token: generateToken(user), user });
  } catch (err) {
    if (err.message?.includes('UNIQUE')) return res.status(400).json({ message: '用户名已存在' });
    res.status(500).json({ message: '注册失败: ' + err.message });
  }
});

// ── 登录 ────────────────────────────────────────────────────────────────
router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: '用户名和密码不能为空' });

    const user = db.queryOne(
      'SELECT id, username, password, nickname, avatar, email, role, status FROM users WHERE username = ?',
      [username]
    );
    if (!user) return res.status(400).json({ message: '用户名或密码错误' });
    if (user.status === 0) return res.status(403).json({ message: '账号已被禁用' });

    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) return res.status(400).json({ message: '用户名或密码错误' });

    const { password: _, ...safeUser } = user;
    res.json({ token: generateToken(safeUser), user: safeUser });
  } catch (err) {
    res.status(500).json({ message: '登录失败: ' + err.message });
  }
});

// ── 获取当前用户 ────────────────────────────────────────────────────────
router.get('/me', authMiddleware, (req, res) => {
  try {
    const user = db.queryOne(
      'SELECT id, username, nickname, avatar, email, role, status, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!user) return res.status(404).json({ message: '用户不存在' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 修改个人信息 ────────────────────────────────────────────────────────
router.put('/profile', authMiddleware, (req, res) => {
  try {
    const { nickname, email, avatar } = req.body;
    db.run('UPDATE users SET nickname=?, email=?, avatar=? WHERE id=?',
      [nickname ?? '', email ?? '', avatar ?? '', req.user.id]);
    db.save();
    const user = db.queryOne(
      'SELECT id, username, nickname, avatar, email, role, status FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ message: '更新成功', user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 修改密码 ─────────────────────────────────────────────────────────────
router.put('/password', authMiddleware, (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) return res.status(400).json({ message: '请填写完整' });
    if (newPassword.length < 4) return res.status(400).json({ message: '新密码至少4位' });

    const user = db.queryOne('SELECT password FROM users WHERE id = ?', [req.user.id]);
    if (!bcrypt.compareSync(oldPassword, user.password)) {
      return res.status(400).json({ message: '原密码错误' });
    }
    db.run('UPDATE users SET password=? WHERE id=?', [bcrypt.hashSync(newPassword, 10), req.user.id]);
    db.save();
    res.json({ message: '密码修改成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
