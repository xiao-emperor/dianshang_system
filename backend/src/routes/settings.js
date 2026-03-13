import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

// ── 获取所有设置（按分组） ───────────────────────────────────────────
router.get('/', (req, res) => {
  const { group } = req.query;
  let items;
  if (group) {
    items = db.query('SELECT * FROM system_settings WHERE group_name = ? ORDER BY sort, id', [group]);
  } else {
    items = db.query('SELECT * FROM system_settings ORDER BY group_name, sort, id');
  }
  // Group by group_name
  const grouped = {};
  for (const item of items) {
    if (!grouped[item.group_name]) grouped[item.group_name] = [];
    grouped[item.group_name].push(item);
  }
  res.json({ items, grouped });
});

// ── 获取单个分组 ─────────────────────────────────────────────────────
router.get('/:group', (req, res) => {
  const items = db.query(
    'SELECT * FROM system_settings WHERE group_name = ? ORDER BY sort, id',
    [req.params.group]
  );
  res.json({ group: req.params.group, items });
});

// ── 批量更新一个分组的设置 ───────────────────────────────────────────
router.put('/:group', (req, res) => {
  const { group } = req.params;
  const { settings } = req.body;
  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ message: 'settings 字段必须是一个对象' });
  }

  db.transaction(() => {
    for (const [key, value] of Object.entries(settings)) {
      db.run(
        "UPDATE system_settings SET value = ?, updated_at = datetime('now') WHERE group_name = ? AND key = ?",
        [String(value), group, key]
      );
    }
  });

  res.json({ message: '保存成功' });
});

// ── 更新单条设置 ─────────────────────────────────────────────────────
router.put('/:group/:key', (req, res) => {
  const { group, key } = req.params;
  const { value } = req.body;
  if (value === undefined) return res.status(400).json({ message: 'value 不能为空' });

  const existing = db.queryOne(
    'SELECT id FROM system_settings WHERE group_name = ? AND key = ?',
    [group, key]
  );
  if (!existing) return res.status(404).json({ message: '设置项不存在' });

  db.run(
    "UPDATE system_settings SET value = ?, updated_at = datetime('now') WHERE group_name = ? AND key = ?",
    [String(value), group, key]
  );
  db.save();
  res.json({ message: '更新成功' });
});

export default router;
