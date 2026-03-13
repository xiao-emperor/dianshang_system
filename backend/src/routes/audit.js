import { Router } from 'express';
import db from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

// ── helpers ──────────────────────────────────────────────────────────
function hasModPower(user) {
  if (user.role === 'super_admin') return true;
  const u = db.queryOne('SELECT community_role FROM users WHERE id = ?', [user.id]);
  return ['admin', 'moderator'].includes(u?.community_role);
}

function logAudit(operatorId, action, targetType, targetId, detail) {
  db.run('INSERT INTO audit_logs (operator_id, action, target_type, target_id, detail) VALUES (?,?,?,?,?)',
    [operatorId, action, targetType, targetId || null, detail || '']);
}

const AUTO_BAN_THRESHOLD = 3; // reports confirmed against a user → auto-ban

// ═══════════════════════════════════════════════════════════════════════
// Sensitive Words
// ═══════════════════════════════════════════════════════════════════════

// List
router.get('/sensitive-words', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const { category, page = 1, pageSize = 50 } = req.query;
  const pg = Math.max(1, Number(page));
  const ps = Math.min(200, Math.max(1, Number(pageSize)));
  const offset = (pg - 1) * ps;
  let where = '';
  const params = [];
  if (category && category !== 'all') { where = ' WHERE category = ?'; params.push(category); }
  const total = db.count(`SELECT COUNT(*) FROM sensitive_words${where}`, params);
  const list = db.query(`SELECT * FROM sensitive_words${where} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, ps, offset]);
  res.json({ list, total, page: pg, pageSize: ps });
});

// Add word(s)
router.post('/sensitive-words', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const { words, category = 'general', level = 1 } = req.body;
  if (!words || !Array.isArray(words) || words.length === 0) return res.status(400).json({ message: 'words 必须是非空数组' });

  let added = 0;
  words.forEach(w => {
    const word = String(w).trim().toLowerCase();
    if (!word) return;
    const existing = db.queryOne('SELECT id FROM sensitive_words WHERE word = ?', [word]);
    if (!existing) {
      db.run('INSERT INTO sensitive_words (word, category, level) VALUES (?,?,?)', [word, category, level]);
      added++;
    }
  });
  db.save();
  logAudit(req.user.id, 'add_sensitive_words', 'sensitive_words', null, `添加 ${added} 个敏感词`);
  res.json({ message: `成功添加 ${added} 个敏感词`, added });
});

// Delete word
router.delete('/sensitive-words/:id', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const word = db.queryOne('SELECT * FROM sensitive_words WHERE id = ?', [Number(req.params.id)]);
  if (!word) return res.status(404).json({ message: '不存在' });
  db.run('DELETE FROM sensitive_words WHERE id = ?', [word.id]);
  db.save();
  logAudit(req.user.id, 'delete_sensitive_word', 'sensitive_words', word.id, `删除敏感词: ${word.word}`);
  res.json({ message: '删除成功' });
});

// Toggle active
router.put('/sensitive-words/:id/toggle', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const word = db.queryOne('SELECT * FROM sensitive_words WHERE id = ?', [Number(req.params.id)]);
  if (!word) return res.status(404).json({ message: '不存在' });
  db.run('UPDATE sensitive_words SET is_active = ? WHERE id = ?', [word.is_active ? 0 : 1, word.id]);
  db.save();
  res.json({ message: word.is_active ? '已禁用' : '已启用' });
});

// ── Content filter check (used internally) ───────────────────────────
export function checkSensitiveWords(text) {
  if (!text) return { passed: true, matched: [] };
  const words = db.query('SELECT word, level FROM sensitive_words WHERE is_active = 1');
  const lower = text.toLowerCase();
  const matched = [];
  for (const w of words) {
    if (lower.includes(w.word)) matched.push({ word: w.word, level: w.level });
  }
  return { passed: matched.length === 0, matched };
}

// ═══════════════════════════════════════════════════════════════════════
// Reports
// ═══════════════════════════════════════════════════════════════════════

// Create report (any logged-in user)
router.post('/reports', (req, res) => {
  const { target_type, target_id, reason, description } = req.body;
  if (!target_type || !target_id || !reason) return res.status(400).json({ message: '缺少必要参数' });
  if (!['post', 'comment', 'user'].includes(target_type)) return res.status(400).json({ message: '无效的举报类型' });

  // Check duplicate
  const dup = db.queryOne('SELECT id FROM reports WHERE reporter_id = ? AND target_type = ? AND target_id = ? AND status = ?',
    [req.user.id, target_type, Number(target_id), 'pending']);
  if (dup) return res.status(400).json({ message: '您已举报过该内容，请等待处理' });

  db.run('INSERT INTO reports (reporter_id, target_type, target_id, reason, description) VALUES (?,?,?,?,?)',
    [req.user.id, target_type, Number(target_id), reason, description || '']);
  db.save();
  logAudit(req.user.id, 'create_report', target_type, Number(target_id), `举报原因: ${reason}`);
  res.json({ message: '举报成功，我们会尽快处理' });
});

// List reports (mod only)
router.get('/reports', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const { status = 'all', target_type = 'all', page = 1, pageSize = 20 } = req.query;
  const pg = Math.max(1, Number(page));
  const ps = Math.min(50, Math.max(1, Number(pageSize)));
  const offset = (pg - 1) * ps;

  const conditions = [];
  const params = [];
  if (status !== 'all') { conditions.push('r.status = ?'); params.push(status); }
  if (target_type !== 'all') { conditions.push('r.target_type = ?'); params.push(target_type); }

  const where = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
  const total = db.count(`SELECT COUNT(*) FROM reports r${where}`, params);
  const list = db.query(`
    SELECT r.*, u1.nickname as reporter_name, u1.avatar as reporter_avatar,
           u2.nickname as handler_name
    FROM reports r
    LEFT JOIN users u1 ON r.reporter_id = u1.id
    LEFT JOIN users u2 ON r.handler_id = u2.id
    ${where} ORDER BY r.status = 'pending' DESC, r.id DESC LIMIT ? OFFSET ?
  `, [...params, ps, offset]);

  // Enrich target info
  list.forEach(r => {
    if (r.target_type === 'post') {
      const p = db.queryOne('SELECT id, title, user_id FROM posts WHERE id = ?', [r.target_id]);
      r.target_title = p?.title || '(已删除)';
      r.target_user_id = p?.user_id;
    } else if (r.target_type === 'comment') {
      const c = db.queryOne('SELECT id, content, user_id FROM comments WHERE id = ?', [r.target_id]);
      r.target_title = c ? c.content.slice(0, 50) : '(已删除)';
      r.target_user_id = c?.user_id;
    } else if (r.target_type === 'user') {
      const u = db.queryOne('SELECT id, nickname FROM users WHERE id = ?', [r.target_id]);
      r.target_title = u?.nickname || '(未知)';
      r.target_user_id = r.target_id;
    }
    if (r.target_user_id) {
      const tu = db.queryOne('SELECT nickname, community_role FROM users WHERE id = ?', [r.target_user_id]);
      r.target_user_name = tu?.nickname;
      r.target_user_role = tu?.community_role;
    }
  });

  res.json({ list, total, page: pg, pageSize: ps });
});

// Handle report (mod only)
router.put('/reports/:id', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const report = db.queryOne('SELECT * FROM reports WHERE id = ?', [Number(req.params.id)]);
  if (!report) return res.status(404).json({ message: '举报不存在' });
  if (report.status !== 'pending') return res.status(400).json({ message: '该举报已处理' });

  const { action, result } = req.body;
  // action: dismiss(忽略), warn(警告), delete_content(删除内容), ban_user(封禁用户)
  if (!['dismiss', 'warn', 'delete_content', 'ban_user'].includes(action)) {
    return res.status(400).json({ message: '无效操作' });
  }

  const status = action === 'dismiss' ? 'dismissed' : 'resolved';
  db.run("UPDATE reports SET status = ?, handler_id = ?, handle_result = ?, handle_time = datetime('now') WHERE id = ?",
    [status, req.user.id, result || action, report.id]);

  // Execute action
  if (action === 'delete_content') {
    if (report.target_type === 'post') {
      db.run('DELETE FROM comments WHERE post_id = ?', [report.target_id]);
      db.run('DELETE FROM post_likes WHERE post_id = ?', [report.target_id]);
      db.run('DELETE FROM posts WHERE id = ?', [report.target_id]);
    } else if (report.target_type === 'comment') {
      const c = db.queryOne('SELECT post_id FROM comments WHERE id = ?', [report.target_id]);
      if (c) {
        db.run('DELETE FROM comments WHERE id = ?', [report.target_id]);
        db.run('UPDATE posts SET comment_count = MAX(0, comment_count - 1) WHERE id = ?', [c.post_id]);
      }
    }
  }

  if (action === 'ban_user') {
    let targetUserId = null;
    if (report.target_type === 'user') targetUserId = report.target_id;
    else if (report.target_type === 'post') {
      const p = db.queryOne('SELECT user_id FROM posts WHERE id = ?', [report.target_id]);
      targetUserId = p?.user_id;
    } else if (report.target_type === 'comment') {
      const c = db.queryOne('SELECT user_id FROM comments WHERE id = ?', [report.target_id]);
      targetUserId = c?.user_id;
    }
    if (targetUserId) {
      db.run("UPDATE users SET community_role = 'banned' WHERE id = ?", [targetUserId]);
      logAudit(req.user.id, 'ban_user', 'user', targetUserId, `因举报 #${report.id} 封禁用户`);
    }
  }

  db.save();
  logAudit(req.user.id, `handle_report_${action}`, report.target_type, report.target_id, `处理举报 #${report.id}: ${action}`);

  // ── Auto-ban check ─────────────────────────────────────────────────
  if (action !== 'dismiss') {
    let targetUserId = null;
    if (report.target_type === 'post') {
      const p = db.queryOne('SELECT user_id FROM posts WHERE id = ?', [report.target_id]);
      targetUserId = p?.user_id;
    } else if (report.target_type === 'comment') {
      const c = db.queryOne('SELECT user_id FROM comments WHERE id = ?', [report.target_id]);
      targetUserId = c?.user_id;
    } else if (report.target_type === 'user') {
      targetUserId = report.target_id;
    }
    if (targetUserId) {
      const confirmedCount = db.count(
        "SELECT COUNT(DISTINCT r.id) FROM reports r WHERE r.status = 'resolved' AND ((r.target_type = 'user' AND r.target_id = ?) OR (r.target_type = 'post' AND r.target_id IN (SELECT id FROM posts WHERE user_id = ?)) OR (r.target_type = 'comment' AND r.target_id IN (SELECT id FROM comments WHERE user_id = ?)))",
        [targetUserId, targetUserId, targetUserId]
      );
      if (confirmedCount >= AUTO_BAN_THRESHOLD) {
        const u = db.queryOne('SELECT community_role FROM users WHERE id = ?', [targetUserId]);
        if (u && u.community_role !== 'banned' && u.community_role !== 'admin') {
          db.run("UPDATE users SET community_role = 'banned' WHERE id = ?", [targetUserId]);
          db.save();
          logAudit(req.user.id, 'auto_ban', 'user', targetUserId, `累计 ${confirmedCount} 次举报确认，自动封禁`);
        }
      }
    }
  }

  const actionLabels = { dismiss: '已忽略', warn: '已警告', delete_content: '已删除内容', ban_user: '已封禁用户' };
  res.json({ message: actionLabels[action] || '已处理' });
});

// ═══════════════════════════════════════════════════════════════════════
// Audit Queue (posts pending review)
// ═══════════════════════════════════════════════════════════════════════
router.get('/queue', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const { page = 1, pageSize = 20 } = req.query;
  const pg = Math.max(1, Number(page));
  const ps = Math.min(50, Math.max(1, Number(pageSize)));
  const offset = (pg - 1) * ps;

  const total = db.count("SELECT COUNT(*) FROM posts WHERE audit_status = 'pending'");
  const list = db.query(`
    SELECT p.*, u.nickname, u.avatar, u.community_role
    FROM posts p LEFT JOIN users u ON p.user_id = u.id
    WHERE p.audit_status = 'pending'
    ORDER BY p.id ASC LIMIT ? OFFSET ?
  `, [ps, offset]);

  // Check sensitive words for each post
  list.forEach(p => {
    const check = checkSensitiveWords(p.title + ' ' + p.content);
    p.sensitive_matches = check.matched;
  });

  res.json({ list, total, page: pg, pageSize: ps });
});

// ═══════════════════════════════════════════════════════════════════════
// Audit Logs
// ═══════════════════════════════════════════════════════════════════════
router.get('/logs', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  const { page = 1, pageSize = 30 } = req.query;
  const pg = Math.max(1, Number(page));
  const ps = Math.min(100, Math.max(1, Number(pageSize)));
  const offset = (pg - 1) * ps;

  const total = db.count('SELECT COUNT(*) FROM audit_logs');
  const list = db.query(`
    SELECT l.*, u.nickname as operator_name, u.avatar as operator_avatar
    FROM audit_logs l LEFT JOIN users u ON l.operator_id = u.id
    ORDER BY l.id DESC LIMIT ? OFFSET ?
  `, [ps, offset]);

  res.json({ list, total, page: pg, pageSize: ps });
});

// ═══════════════════════════════════════════════════════════════════════
// Stats
// ═══════════════════════════════════════════════════════════════════════
router.get('/stats', (req, res) => {
  if (!hasModPower(req.user)) return res.status(403).json({ message: '权限不足' });
  res.json({
    pendingPosts: db.count("SELECT COUNT(*) FROM posts WHERE audit_status = 'pending'"),
    pendingReports: db.count("SELECT COUNT(*) FROM reports WHERE status = 'pending'"),
    resolvedReports: db.count("SELECT COUNT(*) FROM reports WHERE status = 'resolved'"),
    dismissedReports: db.count("SELECT COUNT(*) FROM reports WHERE status = 'dismissed'"),
    totalLogs: db.count('SELECT COUNT(*) FROM audit_logs'),
    sensitiveWords: db.count('SELECT COUNT(*) FROM sensitive_words WHERE is_active = 1'),
    bannedUsers: db.count("SELECT COUNT(*) FROM users WHERE community_role = 'banned'"),
  });
});

export default router;
