import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, rbac } from '../middleware/auth.js';

const router = Router();

// ── 商品列表（分页 + 搜索 + 分类筛选 + 状态筛选）──────────────────────
router.get('/', authMiddleware, (req, res) => {
  try {
    const { page = 1, pageSize = 10, keyword = '', category = '', status = '' } = req.query;
    const pg = Math.max(1, Number(page));
    const ps = Math.min(100, Math.max(1, Number(pageSize)));
    const offset = (pg - 1) * ps;

    let where = 'WHERE 1=1';
    const params = [];
    if (keyword) { where += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${keyword}%`, `%${keyword}%`); }
    if (category) { where += ' AND category = ?'; params.push(category); }
    if (status !== '') { where += ' AND status = ?'; params.push(Number(status)); }

    const total = db.count(`SELECT COUNT(*) FROM products ${where}`, params);
    const list = db.query(
      `SELECT * FROM products ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, ps, offset]
    );
    res.json({ list, total, page: pg, pageSize: ps });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 商品分类列表 ─────────────────────────────────────────────────────
router.get('/categories/all', authMiddleware, (req, res) => {
  try {
    const rows = db.query("SELECT DISTINCT category FROM products WHERE category != '' ORDER BY category");
    res.json(rows.map(r => r.category));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 商品详情 ─────────────────────────────────────────────────────────
router.get('/:id', authMiddleware, (req, res) => {
  try {
    const product = db.queryOne('SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!product) return res.status(404).json({ message: '商品不存在' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 创建商品 ─────────────────────────────────────────────────────────
router.post('/', authMiddleware, rbac('admin', 'editor'), (req, res) => {
  try {
    const { name, description, price, stock, category, image, status } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: '商品名称不能为空' });
    if (price == null || price < 0) return res.status(400).json({ message: '价格不能为负' });

    db.run(
      'INSERT INTO products (name,description,price,stock,category,image,status) VALUES (?,?,?,?,?,?,?)',
      [name.trim(), description || '', Number(price), Number(stock) || 0, category || '', image || '', status ?? 1]
    );
    const id = db.lastInsertId();
    db.save();
    const product = db.queryOne('SELECT * FROM products WHERE id = ?', [id]);
    res.json({ message: '创建成功', product });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 更新商品 ─────────────────────────────────────────────────────────
router.put('/:id', authMiddleware, rbac('admin', 'editor'), (req, res) => {
  try {
    const existing = db.queryOne('SELECT id FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return res.status(404).json({ message: '商品不存在' });

    const { name, description, price, stock, category, image, status } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: '商品名称不能为空' });

    db.run(
      'UPDATE products SET name=?,description=?,price=?,stock=?,category=?,image=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',
      [name.trim(), description ?? '', Number(price), Number(stock), category ?? '', image ?? '', status ?? 1, Number(req.params.id)]
    );
    db.save();
    const product = db.queryOne('SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    res.json({ message: '更新成功', product });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 批量上下架 ───────────────────────────────────────────────────────
router.put('/batch/status', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const { ids, status } = req.body;
    if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ message: '请选择商品' });
    ids.forEach(id => db.run('UPDATE products SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [status, Number(id)]));
    db.save();
    res.json({ message: `已${status === 1 ? '上架' : '下架'} ${ids.length} 件商品` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 删除商品 ─────────────────────────────────────────────────────────
router.delete('/:id', authMiddleware, rbac('admin'), (req, res) => {
  try {
    const existing = db.queryOne('SELECT id FROM products WHERE id = ?', [Number(req.params.id)]);
    if (!existing) return res.status(404).json({ message: '商品不存在' });
    db.run('DELETE FROM products WHERE id = ?', [Number(req.params.id)]);
    db.save();
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
