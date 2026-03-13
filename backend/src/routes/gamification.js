import { Router } from 'express';
import db from '../db.js';
import cache from '../lib/cache.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

// ── 等级配置 ─────────────────────────────────────────────────────
const LEVELS = [
  { level: 1,  expNeeded: 0,      title: '社区新人' },
  { level: 2,  expNeeded: 100,    title: '初来乍到' },
  { level: 3,  expNeeded: 300,    title: '崭露头角' },
  { level: 4,  expNeeded: 600,    title: '小有名气' },
  { level: 5,  expNeeded: 1000,   title: '社区达人' },
  { level: 6,  expNeeded: 1800,   title: '资深玩家' },
  { level: 7,  expNeeded: 3000,   title: '社区之星' },
  { level: 8,  expNeeded: 5000,   title: '社区大神' },
  { level: 9,  expNeeded: 8000,   title: '传奇人物' },
  { level: 10, expNeeded: 12000,  title: '社区至尊' },
];

// ── 积分/经验奖励配置 ─────────────────────────────────────────
const REWARDS = {
  checkin:       { points: 5,  exp: 10 },
  checkin_bonus: { points: 2,  exp: 5  }, // 每连续签到一天额外奖励（最多7天）
  post:          { points: 10, exp: 20 },
  comment:       { points: 3,  exp: 5  },
  like_given:    { points: 1,  exp: 1  },
  like_received: { points: 2,  exp: 3  },
};

function getLevelForExp(exp) {
  let result = LEVELS[0];
  for (const l of LEVELS) {
    if (exp >= l.expNeeded) result = l;
    else break;
  }
  return result;
}

function getNextLevel(currentLevel) {
  return LEVELS.find(l => l.level === currentLevel + 1) || null;
}

/** Award points & exp to a user, update level, log it */
export function awardPoints(userId, action, extraPoints = 0, extraExp = 0, detail = '') {
  const r = REWARDS[action] || { points: 0, exp: 0 };
  const pts = r.points + extraPoints;
  const exp = r.exp + extraExp;
  if (pts === 0 && exp === 0) return;

  db.run('UPDATE users SET points = points + ?, exp = exp + ? WHERE id = ?', [pts, exp, userId]);
  db.run('INSERT INTO point_logs (user_id, action, points, exp, detail) VALUES (?,?,?,?,?)',
    [userId, action, pts, exp, detail || action]);

  // Recalculate level
  const user = db.queryOne('SELECT exp, level FROM users WHERE id = ?', [userId]);
  if (user) {
    const newLevel = getLevelForExp(user.exp);
    if (newLevel.level !== user.level) {
      db.run('UPDATE users SET level = ? WHERE id = ?', [newLevel.level, userId]);
    }
  }

  // Invalidate caches
  cache.del(`user_profile:${userId}`);
  cache.del(`leaderboard:points`);
  cache.del(`leaderboard:exp`);
}

/** Check and award badges for a user */
export function checkBadges(userId) {
  const allBadges = cache.getOrSet('all_badges', () => db.query('SELECT * FROM badges'), 600);
  const earned = db.query('SELECT badge_id FROM user_badges WHERE user_id = ?', [userId]);
  const earnedIds = new Set(earned.map(b => b.badge_id));
  const newBadges = [];

  for (const badge of allBadges) {
    if (earnedIds.has(badge.id)) continue;
    let met = false;
    switch (badge.condition_type) {
      case 'post_count': {
        const c = db.count('SELECT COUNT(*) FROM posts WHERE user_id = ?', [userId]);
        met = c >= badge.condition_value; break;
      }
      case 'comment_count': {
        const c = db.count('SELECT COUNT(*) FROM comments WHERE user_id = ?', [userId]);
        met = c >= badge.condition_value; break;
      }
      case 'like_count': {
        const c = db.count('SELECT COUNT(*) FROM post_likes WHERE user_id = ?', [userId]);
        met = c >= badge.condition_value; break;
      }
      case 'checkin_streak': {
        const latest = db.queryOne('SELECT streak FROM checkins WHERE user_id = ? ORDER BY id DESC LIMIT 1', [userId]);
        met = (latest?.streak || 0) >= badge.condition_value; break;
      }
      case 'checkin_total': {
        const c = db.count('SELECT COUNT(*) FROM checkins WHERE user_id = ?', [userId]);
        met = c >= badge.condition_value; break;
      }
      case 'points': {
        const u = db.queryOne('SELECT points FROM users WHERE id = ?', [userId]);
        met = (u?.points || 0) >= badge.condition_value; break;
      }
      case 'level': {
        const u = db.queryOne('SELECT level FROM users WHERE id = ?', [userId]);
        met = (u?.level || 1) >= badge.condition_value; break;
      }
      case 'liked_received': {
        const c = db.count('SELECT SUM(like_count) FROM posts WHERE user_id = ?', [userId]);
        met = (c || 0) >= badge.condition_value; break;
      }
    }
    if (met) {
      db.run('INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?,?)', [userId, badge.id]);
      if (badge.points_reward || badge.exp_reward) {
        awardPoints(userId, 'badge_earned', badge.points_reward, badge.exp_reward, `获得勋章: ${badge.label}`);
      }
      newBadges.push(badge);
    }
  }
  if (newBadges.length > 0) {
    db.save();
    cache.del(`user_badges:${userId}`);
  }
  return newBadges;
}

// ═══════════════════════════════════════════════════════════════════════
// Check-in (签到)
// ═══════════════════════════════════════════════════════════════════════
router.post('/checkin', (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().slice(0, 10);

    // Already checked in?
    const existing = db.queryOne('SELECT id FROM checkins WHERE user_id = ? AND checkin_date = ?', [userId, today]);
    if (existing) return res.status(400).json({ message: '今日已签到', already: true });

    // Calculate streak
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    const prev = db.queryOne('SELECT streak FROM checkins WHERE user_id = ? AND checkin_date = ?', [userId, yesterdayStr]);
    const streak = (prev?.streak || 0) + 1;

    // Streak bonus (max 7 days extra)
    const bonusDays = Math.min(streak - 1, 7);
    const bonusPts = bonusDays * REWARDS.checkin_bonus.points;
    const bonusExp = bonusDays * REWARDS.checkin_bonus.exp;
    const totalPts = REWARDS.checkin.points + bonusPts;
    const totalExp = REWARDS.checkin.exp + bonusExp;

    db.run('INSERT INTO checkins (user_id, checkin_date, streak, points_earned, exp_earned) VALUES (?,?,?,?,?)',
      [userId, today, streak, totalPts, totalExp]);
    awardPoints(userId, 'checkin', bonusPts, bonusExp, `签到第${streak}天`);
    db.save();

    // Check badges after checkin
    const newBadges = checkBadges(userId);

    cache.del(`checkin_status:${userId}`);
    res.json({
      message: `签到成功！连续${streak}天`,
      streak, points: totalPts, exp: totalExp,
      newBadges: newBadges.map(b => ({ label: b.label, icon: b.icon })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Check-in status
router.get('/checkin/status', (req, res) => {
  const userId = req.user.id;
  const data = cache.getOrSet(`checkin_status:${userId}`, () => {
    const today = new Date().toISOString().slice(0, 10);
    const todayCheckin = db.queryOne('SELECT * FROM checkins WHERE user_id = ? AND checkin_date = ?', [userId, today]);
    const latestCheckin = db.queryOne('SELECT streak, checkin_date FROM checkins WHERE user_id = ? ORDER BY id DESC LIMIT 1', [userId]);
    const totalCheckins = db.count('SELECT COUNT(*) FROM checkins WHERE user_id = ?', [userId]);

    // Calendar: last 30 days
    const calendar = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const c = db.queryOne('SELECT streak, points_earned FROM checkins WHERE user_id = ? AND checkin_date = ?', [userId, dateStr]);
      calendar.push({ date: dateStr, checked: !!c, streak: c?.streak || 0, points: c?.points_earned || 0 });
    }

    return {
      checkedToday: !!todayCheckin,
      currentStreak: latestCheckin?.streak || 0,
      totalCheckins,
      calendar,
    };
  }, 120);
  res.json(data);
});

// ═══════════════════════════════════════════════════════════════════════
// User Profile (gamification data)
// ═══════════════════════════════════════════════════════════════════════
router.get('/profile', (req, res) => {
  const userId = req.user.id;
  const data = cache.getOrSet(`user_profile:${userId}`, () => {
    const user = db.queryOne('SELECT id, nickname, avatar, community_role, points, exp, level FROM users WHERE id = ?', [userId]);
    if (!user) return null;
    const levelInfo = getLevelForExp(user.exp);
    const nextLevel = getNextLevel(levelInfo.level);
    const postCount = db.count('SELECT COUNT(*) FROM posts WHERE user_id = ?', [userId]);
    const commentCount = db.count('SELECT COUNT(*) FROM comments WHERE user_id = ?', [userId]);
    const likeCount = db.count('SELECT COUNT(*) FROM post_likes WHERE user_id = ?', [userId]);
    const likedReceived = db.count('SELECT SUM(like_count) FROM posts WHERE user_id = ?', [userId]) || 0;
    const badges = db.query(`
      SELECT b.*, ub.earned_at FROM user_badges ub
      JOIN badges b ON ub.badge_id = b.id WHERE ub.user_id = ? ORDER BY ub.earned_at DESC
    `, [userId]);
    return {
      ...user, levelTitle: levelInfo.title,
      nextLevelExp: nextLevel?.expNeeded || null,
      nextLevelTitle: nextLevel?.title || null,
      postCount, commentCount, likeCount, likedReceived, badges,
    };
  }, 180);
  if (!data) return res.status(404).json({ message: '用户不存在' });
  res.json(data);
});

// ═══════════════════════════════════════════════════════════════════════
// Leaderboard (排行榜) — cached
// ═══════════════════════════════════════════════════════════════════════
router.get('/leaderboard', (req, res) => {
  const { type = 'points' } = req.query;
  const cacheKey = `leaderboard:${type}`;

  const data = cache.getOrSet(cacheKey, () => {
    let orderBy = 'points DESC';
    if (type === 'exp') orderBy = 'exp DESC';
    else if (type === 'posts') orderBy = 'post_count DESC';
    else if (type === 'likes') orderBy = 'liked_received DESC';

    if (type === 'posts') {
      return db.query(`
        SELECT u.id, u.nickname, u.avatar, u.community_role, u.points, u.exp, u.level,
          COUNT(p.id) as post_count
        FROM users u LEFT JOIN posts p ON u.id = p.user_id
        GROUP BY u.id ORDER BY post_count DESC LIMIT 20
      `);
    }
    if (type === 'likes') {
      return db.query(`
        SELECT u.id, u.nickname, u.avatar, u.community_role, u.points, u.exp, u.level,
          COALESCE(SUM(p.like_count), 0) as liked_received
        FROM users u LEFT JOIN posts p ON u.id = p.user_id
        GROUP BY u.id ORDER BY liked_received DESC LIMIT 20
      `);
    }
    return db.query(`
      SELECT id, nickname, avatar, community_role, points, exp, level
      FROM users ORDER BY ${orderBy} LIMIT 20
    `);
  }, 120);

  res.json({ type, list: data });
});

// ═══════════════════════════════════════════════════════════════════════
// All Badges list
// ═══════════════════════════════════════════════════════════════════════
router.get('/badges', (req, res) => {
  const allBadges = cache.getOrSet('all_badges', () => db.query('SELECT * FROM badges ORDER BY sort, id'), 600);
  const earned = db.query('SELECT badge_id FROM user_badges WHERE user_id = ?', [req.user.id]);
  const earnedIds = new Set(earned.map(b => b.badge_id));
  const list = allBadges.map(b => ({ ...b, earned: earnedIds.has(b.id) }));
  res.json(list);
});

// ═══════════════════════════════════════════════════════════════════════
// Point Logs
// ═══════════════════════════════════════════════════════════════════════
router.get('/point-logs', (req, res) => {
  const { page = 1, pageSize = 20 } = req.query;
  const pg = Math.max(1, Number(page));
  const ps = Math.min(50, Math.max(1, Number(pageSize)));
  const offset = (pg - 1) * ps;
  const total = db.count('SELECT COUNT(*) FROM point_logs WHERE user_id = ?', [req.user.id]);
  const list = db.query('SELECT * FROM point_logs WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?', [req.user.id, ps, offset]);
  res.json({ list, total, page: pg, pageSize: ps });
});

// ═══════════════════════════════════════════════════════════════════════
// Level Config (for frontend display)
// ═══════════════════════════════════════════════════════════════════════
router.get('/levels', (_req, res) => {
  res.json(LEVELS);
});

// ═══════════════════════════════════════════════════════════════════════
// Hot Posts (热帖缓存)
// ═══════════════════════════════════════════════════════════════════════
router.get('/hot-posts', (_req, res) => {
  const data = cache.getOrSet('hot_posts', () => {
    return db.query(`
      SELECT p.id, p.title, p.like_count, p.comment_count, p.is_pinned, p.created_at,
        u.nickname, u.avatar, u.community_role,
        (p.like_count * 3 + p.comment_count * 5 + CASE WHEN p.is_pinned THEN 100 ELSE 0 END) as heat_score
      FROM posts p LEFT JOIN users u ON p.user_id = u.id
      WHERE p.audit_status = 'approved'
      ORDER BY heat_score DESC, p.id DESC LIMIT 10
    `);
  }, 180);
  res.json(data);
});

export default router;
