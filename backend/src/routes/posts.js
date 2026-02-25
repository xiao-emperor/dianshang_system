import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

// ── 帖子列表（cursor 无限滚动）───────────────────────────────────────
router.get('/', (req, res) => {
  try {
    const { cursor = 0, limit = 10 } = req.query;
    const lim = Math.min(50, Math.max(1, Number(limit)));

    let sql = 'SELECT p.*, u.username, u.nickname, u.avatar FROM posts p LEFT JOIN users u ON p.user_id=u.id';
    const params = [];
    if (Number(cursor) > 0) {
      sql += ' WHERE p.id < ?';
      params.push(Number(cursor));
    }
    sql += ' ORDER BY p.id DESC LIMIT ?';
    params.push(lim + 1);

    let list = db.query(sql, params);
    const hasMore = list.length > lim;
    if (hasMore) list = list.slice(0, lim);
    const nextCursor = list.length > 0 ? list[list.length - 1].id : null;

    res.json({ list, hasMore, nextCursor });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 帖子详情 ─────────────────────────────────────────────────────────
router.get('/:id', (req, res) => {
  try {
    const post = db.queryOne(
      'SELECT p.*, u.username, u.nickname, u.avatar FROM posts p LEFT JOIN users u ON p.user_id=u.id WHERE p.id = ?',
      [Number(req.params.id)]
    );
    if (!post) return res.status(404).json({ message: '帖子不存在' });

    post.comments = db.query(
      'SELECT c.*, u.username, u.nickname, u.avatar FROM comments c LEFT JOIN users u ON c.user_id=u.id WHERE c.post_id = ? ORDER BY c.id DESC',
      [Number(req.params.id)]
    );
    res.json(post);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 发帖 ─────────────────────────────────────────────────────────────
router.post('/', authMiddleware, (req, res) => {
  try {
    const { title, content, images } = req.body;
    if (!title?.trim()) return res.status(400).json({ message: '标题不能为空' });
    if (title.length > 200) return res.status(400).json({ message: '标题最长200字' });

    const imgArr = Array.isArray(images) ? images.slice(0, 9) : [];
    db.run(
      'INSERT INTO posts (user_id, title, content, images) VALUES (?,?,?,?)',
      [req.user.id, title.trim(), (content || '').trim(), JSON.stringify(imgArr)]
    );
    const id = db.lastInsertId();
    db.save();

    const post = db.queryOne(
      'SELECT p.*, u.username, u.nickname, u.avatar FROM posts p LEFT JOIN users u ON p.user_id=u.id WHERE p.id = ?',
      [id]
    );
    res.json({ message: '发布成功', post });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 删除帖子（本人或管理员）─────────────────────────────────────────
router.delete('/:id', authMiddleware, (req, res) => {
  try {
    const post = db.queryOne('SELECT id, user_id FROM posts WHERE id = ?', [Number(req.params.id)]);
    if (!post) return res.status(404).json({ message: '帖子不存在' });
    if (post.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: '无权删除' });
    }
    db.run('DELETE FROM comments   WHERE post_id = ?', [post.id]);
    db.run('DELETE FROM post_likes WHERE post_id = ?', [post.id]);
    db.run('DELETE FROM posts      WHERE id = ?',      [post.id]);
    db.save();
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 点赞 / 取消点赞 ─────────────────────────────────────────────────
router.post('/:id/like', authMiddleware, (req, res) => {
  try {
    const postId = Number(req.params.id);
    const userId = req.user.id;

    const post = db.queryOne('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!post) return res.status(404).json({ message: '帖子不存在' });

    const existing = db.queryOne('SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
    if (existing) {
      db.run('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
      db.run('UPDATE posts SET like_count = MAX(0, like_count - 1) WHERE id = ?', [postId]);
      db.save();
      res.json({ liked: false });
    } else {
      db.run('INSERT INTO post_likes (post_id, user_id) VALUES (?,?)', [postId, userId]);
      db.run('UPDATE posts SET like_count = like_count + 1 WHERE id = ?', [postId]);
      db.save();
      res.json({ liked: true });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 点赞状态 ─────────────────────────────────────────────────────────
router.get('/:id/like-status', authMiddleware, (req, res) => {
  try {
    const existing = db.queryOne(
      'SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?',
      [Number(req.params.id), req.user.id]
    );
    res.json({ liked: !!existing });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 发评论 ───────────────────────────────────────────────────────────
router.post('/:id/comments', authMiddleware, (req, res) => {
  try {
    const postId = Number(req.params.id);
    const { content } = req.body;
    if (!content?.trim()) return res.status(400).json({ message: '评论内容不能为空' });
    if (content.length > 500) return res.status(400).json({ message: '评论最长500字' });

    const post = db.queryOne('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!post) return res.status(404).json({ message: '帖子不存在' });

    db.run('INSERT INTO comments (post_id, user_id, content) VALUES (?,?,?)',
      [postId, req.user.id, content.trim()]);
    db.run('UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?', [postId]);
    const id = db.lastInsertId();
    db.save();

    const comment = db.queryOne(
      'SELECT c.*, u.username, u.nickname, u.avatar FROM comments c LEFT JOIN users u ON c.user_id=u.id WHERE c.id = ?',
      [id]
    );
    res.json({ message: '评论成功', comment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── 删除评论（本人或管理员）─────────────────────────────────────────
router.delete('/:postId/comments/:commentId', authMiddleware, (req, res) => {
  try {
    const comment = db.queryOne('SELECT id, user_id, post_id FROM comments WHERE id = ?', [Number(req.params.commentId)]);
    if (!comment) return res.status(404).json({ message: '评论不存在' });
    if (comment.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: '无权删除' });
    }
    db.run('DELETE FROM comments WHERE id = ?', [comment.id]);
    db.run('UPDATE posts SET comment_count = MAX(0, comment_count - 1) WHERE id = ?', [comment.post_id]);
    db.save();
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
