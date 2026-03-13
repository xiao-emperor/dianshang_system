import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

// ── 获取所有角色 ─────────────────────────────────────────────────────
router.get('/', (req, res) => {
  const roles = db.query('SELECT * FROM roles ORDER BY id');
  // Attach permission count
  const result = roles.map(r => {
    const permCount = db.count('SELECT COUNT(*) FROM role_permissions WHERE role_id = ?', [r.id]);
    return { ...r, permission_count: permCount };
  });
  res.json({ list: result });
});

// ── 获取单个角色及其权限 ─────────────────────────────────────────────
router.get('/:id', (req, res) => {
  const role = db.queryOne('SELECT * FROM roles WHERE id = ?', [req.params.id]);
  if (!role) return res.status(404).json({ message: '角色不存在' });

  const permissions = db.query(
    `SELECT p.* FROM permissions p
     INNER JOIN role_permissions rp ON rp.permission_id = p.id
     WHERE rp.role_id = ?
     ORDER BY p.sort, p.id`,
    [role.id]
  );
  res.json({ ...role, permissions });
});

// ── 新增角色 ─────────────────────────────────────────────────────────
router.post('/', (req, res) => {
  const { name, label, description } = req.body;
  if (!name || !label) return res.status(400).json({ message: '角色名和标签不能为空' });

  const existing = db.queryOne('SELECT id FROM roles WHERE name = ?', [name]);
  if (existing) return res.status(400).json({ message: '角色名已存在' });

  db.run('INSERT INTO roles (name, label, description) VALUES (?,?,?)', [name, label, description || '']);
  const id = db.lastInsertId();
  db.save();
  res.json({ id, message: '创建成功' });
});

// ── 编辑角色 ─────────────────────────────────────────────────────────
router.put('/:id', (req, res) => {
  const role = db.queryOne('SELECT * FROM roles WHERE id = ?', [req.params.id]);
  if (!role) return res.status(404).json({ message: '角色不存在' });

  const { label, description } = req.body;
  if (label) db.run('UPDATE roles SET label = ? WHERE id = ?', [label, role.id]);
  if (description !== undefined) db.run('UPDATE roles SET description = ? WHERE id = ?', [description, role.id]);
  db.save();
  res.json({ message: '更新成功' });
});

// ── 删除角色 ─────────────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const role = db.queryOne('SELECT * FROM roles WHERE id = ?', [req.params.id]);
  if (!role) return res.status(404).json({ message: '角色不存在' });
  if (role.is_system) return res.status(400).json({ message: '系统角色不可删除' });

  // Check if any users have this role
  const userCount = db.count('SELECT COUNT(*) FROM users WHERE role = ?', [role.name]);
  if (userCount > 0) return res.status(400).json({ message: `该角色下还有 ${userCount} 个用户，无法删除` });

  db.run('DELETE FROM role_permissions WHERE role_id = ?', [role.id]);
  db.run('DELETE FROM roles WHERE id = ?', [role.id]);
  db.save();
  res.json({ message: '删除成功' });
});

// ── 分配权限给角色 ───────────────────────────────────────────────────
router.put('/:id/permissions', (req, res) => {
  const role = db.queryOne('SELECT * FROM roles WHERE id = ?', [req.params.id]);
  if (!role) return res.status(404).json({ message: '角色不存在' });

  const { permission_ids } = req.body;
  if (!Array.isArray(permission_ids)) return res.status(400).json({ message: 'permission_ids must be an array' });

  db.transaction(() => {
    db.run('DELETE FROM role_permissions WHERE role_id = ?', [role.id]);
    for (const pid of permission_ids) {
      db.run('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [role.id, pid]);
    }
  });

  res.json({ message: '权限分配成功' });
});

// ── 获取所有权限树 ───────────────────────────────────────────────────
router.get('/permissions/all', (req, res) => {
  const perms = db.query('SELECT * FROM permissions ORDER BY sort, id');
  res.json({ list: perms });
});

// ── 分配角色给用户 ───────────────────────────────────────────────────
router.put('/users/:userId/role', (req, res) => {
  const user = db.queryOne('SELECT id FROM users WHERE id = ?', [req.params.userId]);
  if (!user) return res.status(404).json({ message: '用户不存在' });

  const { role } = req.body;
  const roleObj = db.queryOne('SELECT name FROM roles WHERE name = ?', [role]);
  if (!roleObj) return res.status(400).json({ message: '角色不存在' });

  db.run('UPDATE users SET role = ? WHERE id = ?', [role, user.id]);
  db.save();
  res.json({ message: '角色分配成功' });
});

// ── 获取当前用户权限 ─────────────────────────────────────────────────
router.get('/my/permissions', (req, res) => {
  const user = req.user;
  const role = db.queryOne('SELECT * FROM roles WHERE name = ?', [user.role]);
  if (!role) return res.json({ role: user.role, permissions: [], menus: [] });

  const permissions = db.query(
    `SELECT p.* FROM permissions p
     INNER JOIN role_permissions rp ON rp.permission_id = p.id
     WHERE rp.role_id = ?
     ORDER BY p.sort, p.id`,
    [role.id]
  );

  const permNames = permissions.map(p => p.name);
  const menus = permissions.filter(p => p.type === 'menu');
  const buttons = permissions.filter(p => p.type === 'button').map(p => p.name);
  const dataPerms = permissions.filter(p => p.type === 'data').map(p => p.name);

  res.json({
    role: { name: role.name, label: role.label },
    permissions: permNames,
    menus,
    buttons,
    dataPerms,
    department: user.department || '',
  });
});

export default router;
