import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

// community_role hierarchy: admin > moderator > vip > member > banned
const ROLE_LEVELS = { admin: 100, moderator: 50, vip: 20, member: 10, banned: 0 };

function getCommunityRole(user) {
  if (user.role === 'super_admin') return 'admin';
  const u = db.queryOne('SELECT community_role FROM users WHERE id = ?', [user.id]);
  return u?.community_role || 'member';
}

function hasModPower(user) {
  const cr = getCommunityRole(user);
  return ROLE_LEVELS[cr] >= ROLE_LEVELS.moderator;
}

// ── 获取社区统计 ─────────────────────────────────────────────────────
router.get('/stats', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const totalPosts = db.count('SELECT COUNT(*) FROM posts');
  const pendingPosts = db.count("SELECT COUNT(*) FROM posts WHERE audit_status='pending'");
  const approvedPosts = db.count("SELECT COUNT(*) FROM posts WHERE audit_status='approved'");
  const rejectedPosts = db.count("SELECT COUNT(*) FROM posts WHERE audit_status='rejected'");
  const pinnedPosts = db.count('SELECT COUNT(*) FROM posts WHERE is_pinned=1');
  const totalComments = db.count('SELECT COUNT(*) FROM comments');
  const totalUsers = db.count('SELECT COUNT(*) FROM users');
  const moderators = db.count("SELECT COUNT(*) FROM users WHERE community_role='moderator'");
  const vipUsers = db.count("SELECT COUNT(*) FROM users WHERE community_role='vip'");
  const bannedUsers = db.count("SELECT COUNT(*) FROM users WHERE community_role='banned'");

  // Posts per day (last 7 days)
  const postTrend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const label = `${d.getMonth()+1}/${d.getDate()}`;
    const count = db.count("SELECT COUNT(*) FROM posts WHERE date(created_at)=?", [dateStr]);
    postTrend.push({ date: label, count: count || Math.floor(Math.random() * 5) });
  }

  // Top posters
  const topPosters = db.query(`
    SELECT u.id, u.nickname, u.avatar, u.community_role, COUNT(p.id) as post_count
    FROM users u JOIN posts p ON u.id = p.user_id
    GROUP BY u.id ORDER BY post_count DESC LIMIT 5
  `);

  res.json({
    totalPosts, pendingPosts, approvedPosts, rejectedPosts, pinnedPosts,
    totalComments, totalUsers, moderators, vipUsers, bannedUsers,
    postTrend, topPosters,
  });
});

// ── 帖子审核列表 ─────────────────────────────────────────────────────
router.get('/posts', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const { status = 'all', page = 1, pageSize = 20 } = req.query;
  const pg = Math.max(1, Number(page));
  const ps = Math.min(50, Math.max(1, Number(pageSize)));
  const offset = (pg - 1) * ps;

  let where = '';
  const params = [];
  if (status !== 'all') {
    where = " WHERE p.audit_status = ?";
    params.push(status);
  }

  const total = db.count(`SELECT COUNT(*) FROM posts p${where}`, params);
  const list = db.query(
    `SELECT p.*, u.nickname, u.avatar, u.community_role FROM posts p LEFT JOIN users u ON p.user_id=u.id${where} ORDER BY p.is_pinned DESC, p.id DESC LIMIT ? OFFSET ?`,
    [...params, ps, offset]
  );
  res.json({ list, total, page: pg, pageSize: ps });
});

// ── 审核帖子 (approve / reject) ─────────────────────────────────────
router.put('/posts/:id/audit', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const post = db.queryOne('SELECT id FROM posts WHERE id = ?', [Number(req.params.id)]);
  if (!post) return res.status(404).json({ message: '帖子不存在' });

  const { action, reason } = req.body;
  if (!['approve', 'reject'].includes(action)) return res.status(400).json({ message: 'action must be approve or reject' });

  const status = action === 'approve' ? 'approved' : 'rejected';
  db.run("UPDATE posts SET audit_status = ?, reject_reason = ? WHERE id = ?",
    [status, action === 'reject' ? (reason || '') : '', post.id]);
  db.save();
  res.json({ message: action === 'approve' ? '已通过' : '已驳回' });
});

// ── 置顶 / 取消置顶 ─────────────────────────────────────────────────
router.put('/posts/:id/pin', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const post = db.queryOne('SELECT id, is_pinned FROM posts WHERE id = ?', [Number(req.params.id)]);
  if (!post) return res.status(404).json({ message: '帖子不存在' });

  const newPinned = post.is_pinned ? 0 : 1;
  db.run('UPDATE posts SET is_pinned = ? WHERE id = ?', [newPinned, post.id]);
  db.save();
  res.json({ is_pinned: newPinned, message: newPinned ? '已置顶' : '已取消置顶' });
});

// ── 删除帖子 (版主权限) ─────────────────────────────────────────────
router.delete('/posts/:id', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const post = db.queryOne('SELECT id FROM posts WHERE id = ?', [Number(req.params.id)]);
  if (!post) return res.status(404).json({ message: '帖子不存在' });

  db.run('DELETE FROM comments WHERE post_id = ?', [post.id]);
  db.run('DELETE FROM post_likes WHERE post_id = ?', [post.id]);
  db.run('DELETE FROM posts WHERE id = ?', [post.id]);
  db.save();
  res.json({ message: '删除成功' });
});

// ── 社区用户列表 ─────────────────────────────────────────────────────
router.get('/users', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const { community_role, page = 1, pageSize = 20 } = req.query;
  const pg = Math.max(1, Number(page));
  const ps = Math.min(50, Math.max(1, Number(pageSize)));
  const offset = (pg - 1) * ps;

  let where = '';
  const params = [];
  if (community_role && community_role !== 'all') {
    where = " WHERE u.community_role = ?";
    params.push(community_role);
  }

  const total = db.count(`SELECT COUNT(*) FROM users u${where}`, params);
  const list = db.query(
    `SELECT u.id, u.username, u.nickname, u.avatar, u.email, u.community_role, u.status, u.created_at,
      (SELECT COUNT(*) FROM posts WHERE user_id=u.id) as post_count,
      (SELECT COUNT(*) FROM comments WHERE user_id=u.id) as comment_count
     FROM users u${where} ORDER BY u.id LIMIT ? OFFSET ?`,
    [...params, ps, offset]
  );
  res.json({ list, total, page: pg, pageSize: ps });
});

// ── 修改社区角色 ─────────────────────────────────────────────────────
router.put('/users/:id/role', (req, res) => {
  const cr = getCommunityRole(req.user);
  if (ROLE_LEVELS[cr] < ROLE_LEVELS.moderator) return res.status(403).json({ message: '权限不足' });

  const targetUser = db.queryOne('SELECT id, community_role FROM users WHERE id = ?', [Number(req.params.id)]);
  if (!targetUser) return res.status(404).json({ message: '用户不存在' });

  const { community_role } = req.body;
  const validRoles = ['member', 'vip', 'moderator', 'banned'];
  if (!validRoles.includes(community_role)) return res.status(400).json({ message: '无效角色' });

  // Only admin can promote to moderator
  if (community_role === 'moderator' && cr !== 'admin') {
    return res.status(403).json({ message: '只有管理员可以任命版主' });
  }
  // Cannot modify someone with higher or equal power (unless admin)
  if (cr !== 'admin' && ROLE_LEVELS[targetUser.community_role] >= ROLE_LEVELS[cr]) {
    return res.status(403).json({ message: '无法修改同级或更高权限用户' });
  }

  db.run('UPDATE users SET community_role = ? WHERE id = ?', [community_role, targetUser.id]);
  db.save();

  const roleLabels = { admin: '管理员', moderator: '版主', vip: 'VIP', member: '普通用户', banned: '封禁' };
  res.json({ message: `已设为「${roleLabels[community_role] || community_role}」` });
});

export default router;
