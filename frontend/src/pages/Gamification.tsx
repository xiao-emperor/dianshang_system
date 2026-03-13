import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/lib/utils';
import {
  Trophy, Flame, Star, Medal, Calendar, TrendingUp,
  ChevronLeft, ChevronRight, Crown, Shield, Zap, Target,
  CheckCircle, Gift, Award, Users, Heart, MessageCircle, FileText
} from 'lucide-react';

type TabKey = 'profile' | 'checkin' | 'badges' | 'leaderboard' | 'logs';

const categoryColors: Record<string, string> = {
  milestone: 'from-blue-400 to-indigo-500',
  social: 'from-pink-400 to-rose-500',
  checkin: 'from-amber-400 to-orange-500',
  growth: 'from-emerald-400 to-teal-500',
};

const categoryLabels: Record<string, string> = {
  milestone: '里程碑', social: '社交', checkin: '签到', growth: '成长',
};

export default function Gamification() {
  const [tab, setTab] = useState<TabKey>('profile');
  const { toast } = useToast();

  const tabs = [
    { key: 'profile' as TabKey, label: '我的成就', icon: <Trophy size={15} /> },
    { key: 'checkin' as TabKey, label: '每日签到', icon: <Calendar size={15} /> },
    { key: 'badges' as TabKey, label: '勋章墙', icon: <Medal size={15} /> },
    { key: 'leaderboard' as TabKey, label: '排行榜', icon: <TrendingUp size={15} /> },
    { key: 'logs' as TabKey, label: '积分明细', icon: <FileText size={15} /> },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">社区中心</h1>
      <div className="flex gap-2 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all',
              tab === t.key ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50 bg-white border border-gray-100'
            )}>{t.icon} {t.label}</button>
        ))}
      </div>
      {tab === 'profile' && <ProfilePanel />}
      {tab === 'checkin' && <CheckinPanel toast={toast} />}
      {tab === 'badges' && <BadgesPanel />}
      {tab === 'leaderboard' && <LeaderboardPanel />}
      {tab === 'logs' && <LogsPanel />}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Profile Panel
// ═══════════════════════════════════════════════════════════════════════
function ProfilePanel() {
  const [profile, setProfile] = useState<any>(null);
  const [hotPosts, setHotPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/gamification/profile'),
      api.get('/gamification/hot-posts'),
    ]).then(([p, h]) => {
      setProfile(p.data);
      setHotPosts(h.data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-2xl" />)}</div>;
  if (!profile) return <EmptyState title="加载失败" />;

  const expPercent = profile.nextLevelExp
    ? Math.min(100, Math.round(((profile.exp - (profile.nextLevelExp - (profile.nextLevelExp - (getLevelExp(profile.level))))) / (profile.nextLevelExp - getLevelExp(profile.level))) * 100))
    : 100;

  function getLevelExp(lv: number) {
    const table = [0, 0, 100, 300, 600, 1000, 1800, 3000, 5000, 8000, 12000];
    return table[lv] || 0;
  }

  return (
    <div className="space-y-6">
      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={<Zap size={20} />} label="积分" value={profile.points} color="text-amber-600" bg="bg-amber-50" />
        <StatCard icon={<Star size={20} />} label="经验值" value={profile.exp} color="text-blue-600" bg="bg-blue-50" />
        <StatCard icon={<Target size={20} />} label={`Lv.${profile.level}`} value={profile.levelTitle} color="text-emerald-600" bg="bg-emerald-50" />
        <StatCard icon={<Medal size={20} />} label="勋章" value={profile.badges?.length || 0} color="text-purple-600" bg="bg-purple-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Level progress */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-5">
          <h3 className="text-sm font-bold text-gray-900 mb-4">等级进度</h3>
          <div className="flex items-center gap-4 mb-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-xl shadow-lg">
              {profile.level}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold text-gray-900">{profile.levelTitle}</span>
                {profile.nextLevelTitle && <span className="text-xs text-gray-400">下一级: {profile.nextLevelTitle}</span>}
              </div>
              <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${expPercent}%` }} />
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-[11px] text-gray-400">{profile.exp} EXP</span>
                {profile.nextLevelExp && <span className="text-[11px] text-gray-400">{profile.nextLevelExp} EXP</span>}
              </div>
            </div>
          </div>

          {/* Activity stats */}
          <div className="grid grid-cols-4 gap-3 mt-4 pt-4 border-t border-gray-50">
            <MiniStat icon={<FileText size={14} />} label="帖子" value={profile.postCount} />
            <MiniStat icon={<MessageCircle size={14} />} label="评论" value={profile.commentCount} />
            <MiniStat icon={<Heart size={14} />} label="点赞" value={profile.likeCount} />
            <MiniStat icon={<Star size={14} />} label="被赞" value={profile.likedReceived} />
          </div>
        </div>

        {/* Recent Badges */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <h3 className="text-sm font-bold text-gray-900 mb-3">已获勋章</h3>
          {profile.badges?.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {profile.badges.slice(0, 9).map((b: any) => (
                <div key={b.id} className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-gray-50 transition-colors" title={b.description}>
                  <span className="text-2xl">{b.icon}</span>
                  <span className="text-[10px] font-medium text-gray-600 text-center leading-tight">{b.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400 text-center py-6">完成任务获取勋章</p>
          )}
        </div>
      </div>

      {/* Hot Posts */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-1.5">
          <Flame size={16} className="text-orange-500" /> 热门帖子
        </h3>
        {hotPosts.length > 0 ? (
          <div className="space-y-2">
            {hotPosts.map((p: any, i: number) => (
              <div key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 transition-colors">
                <span className={cn('w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0',
                  i === 0 ? 'bg-red-400' : i === 1 ? 'bg-orange-400' : i === 2 ? 'bg-amber-400' : 'bg-gray-300'
                )}>{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900 truncate">{p.title}</p>
                  <p className="text-[11px] text-gray-400">{p.nickname} · ❤ {p.like_count} · 💬 {p.comment_count}</p>
                </div>
                <span className="text-xs font-bold text-orange-500 shrink-0">{p.heat_score}🔥</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-400 text-center py-4">暂无热帖</p>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color, bg }: any) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-3">
      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', bg, color)}>{icon}</div>
      <div>
        <p className="text-xs text-gray-400">{label}</p>
        <p className={cn('text-xl font-bold', color)}>{value}</p>
      </div>
    </div>
  );
}

function MiniStat({ icon, label, value }: any) {
  return (
    <div className="text-center">
      <div className="flex items-center justify-center gap-1 text-gray-400 mb-0.5">{icon}<span className="text-[10px]">{label}</span></div>
      <p className="text-sm font-bold text-gray-700">{value}</p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Check-in Panel
// ═══════════════════════════════════════════════════════════════════════
function CheckinPanel({ toast }: { toast: any }) {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/gamification/checkin/status').then(r => setStatus(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);
  useEffect(() => { fetch(); }, [fetch]);

  const handleCheckin = async () => {
    setChecking(true);
    try {
      const res = await api.post('/gamification/checkin');
      toast({ type: 'success', title: res.data.message });
      if (res.data.newBadges?.length > 0) {
        res.data.newBadges.forEach((b: any) => {
          setTimeout(() => toast({ type: 'success', title: `获得勋章: ${b.icon} ${b.label}` }), 500);
        });
      }
      fetch();
    } catch (e: any) {
      toast({ type: 'error', title: e.response?.data?.message || '签到失败' });
    } finally {
      setChecking(false);
    }
  };

  if (loading) return <div className="space-y-4"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Checkin card */}
      <div className="bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-500 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold mb-1">每日签到</h3>
            <p className="text-emerald-100 text-sm">
              {status?.checkedToday ? '今日已签到 ✅' : '今日未签到，快来打卡吧'}
            </p>
            <div className="flex items-center gap-4 mt-3">
              <div>
                <p className="text-2xl font-bold">{status?.currentStreak || 0}</p>
                <p className="text-[11px] text-emerald-100">连续签到</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{status?.totalCheckins || 0}</p>
                <p className="text-[11px] text-emerald-100">累计签到</p>
              </div>
            </div>
          </div>
          <button onClick={handleCheckin} disabled={status?.checkedToday || checking}
            className={cn('px-6 py-3 rounded-xl font-bold text-base transition-all shadow-md',
              status?.checkedToday
                ? 'bg-white/20 text-white/60 cursor-not-allowed'
                : 'bg-white text-emerald-600 hover:bg-emerald-50 hover:shadow-lg active:scale-95'
            )}>
            {status?.checkedToday ? '已签到' : checking ? '签到中...' : '签到'}
          </button>
        </div>

        {/* Streak bonus hint */}
        {!status?.checkedToday && (status?.currentStreak || 0) > 0 && (
          <div className="mt-3 pt-3 border-t border-white/20 text-xs text-emerald-100">
            连续签到 {(status?.currentStreak || 0) + 1} 天可额外获得 {Math.min(status?.currentStreak || 0, 7) * 2} 积分 + {Math.min(status?.currentStreak || 0, 7) * 5} 经验
          </div>
        )}
      </div>

      {/* Calendar */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <h3 className="text-sm font-bold text-gray-900 mb-4">签到日历（近30天）</h3>
        <div className="grid grid-cols-7 gap-1.5">
          {['日', '一', '二', '三', '四', '五', '六'].map(d => (
            <div key={d} className="text-center text-[10px] font-medium text-gray-400 py-1">{d}</div>
          ))}
          {(() => {
            const cal = status?.calendar || [];
            if (cal.length === 0) return null;
            const firstDate = new Date(cal[0].date);
            const pad = firstDate.getDay();
            const cells = [];
            for (let i = 0; i < pad; i++) cells.push(<div key={`pad-${i}`} />);
            cal.forEach((d: any) => {
              const isToday = d.date === today;
              cells.push(
                <div key={d.date} className={cn(
                  'aspect-square rounded-lg flex flex-col items-center justify-center text-[11px] transition-all',
                  d.checked ? 'bg-emerald-50 text-emerald-600 font-bold' : 'text-gray-400',
                  isToday && 'ring-2 ring-emerald-400'
                )}>
                  <span>{new Date(d.date).getDate()}</span>
                  {d.checked && <CheckCircle size={10} className="text-emerald-500 mt-0.5" />}
                </div>
              );
            });
            return cells;
          })()}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Badges Panel
// ═══════════════════════════════════════════════════════════════════════
function BadgesPanel() {
  const [badges, setBadges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/gamification/badges').then(r => setBadges(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>;

  const grouped = badges.reduce((acc: any, b: any) => {
    const cat = b.category || 'general';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(b);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-500">
          已获得 <span className="font-bold text-emerald-600">{badges.filter(b => b.earned).length}</span> / {badges.length}
        </span>
      </div>

      {Object.entries(grouped).map(([cat, list]: [string, any]) => (
        <div key={cat}>
          <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
            <span className={cn('w-2 h-2 rounded-full bg-gradient-to-r', categoryColors[cat] || 'from-gray-400 to-gray-500')} />
            {categoryLabels[cat] || cat}
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {list.map((b: any) => (
              <div key={b.id} className={cn(
                'bg-white rounded-2xl border p-4 text-center transition-all',
                b.earned ? 'border-emerald-200 shadow-sm' : 'border-gray-100 opacity-50 grayscale'
              )}>
                <span className="text-3xl block mb-2">{b.icon}</span>
                <p className="text-sm font-bold text-gray-900">{b.label}</p>
                <p className="text-[11px] text-gray-400 mt-1">{b.description}</p>
                {b.earned ? (
                  <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-600">已获得</span>
                ) : (
                  <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-50 text-gray-400">未解锁</span>
                )}
                {(b.points_reward > 0 || b.exp_reward > 0) && (
                  <p className="text-[10px] text-amber-500 mt-1">
                    {b.points_reward > 0 && `+${b.points_reward}积分`} {b.exp_reward > 0 && `+${b.exp_reward}经验`}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Leaderboard Panel
// ═══════════════════════════════════════════════════════════════════════
function LeaderboardPanel() {
  const [type, setType] = useState('points');
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/gamification/leaderboard', { params: { type } })
      .then(r => setList(r.data.list)).catch(() => {}).finally(() => setLoading(false));
  }, [type]);
  useEffect(() => { fetch(); }, [fetch]);

  const typeLabels = [
    { k: 'points', l: '积分榜', icon: <Zap size={13} /> },
    { k: 'exp', l: '经验榜', icon: <Star size={13} /> },
    { k: 'posts', l: '发帖榜', icon: <FileText size={13} /> },
    { k: 'likes', l: '人气榜', icon: <Heart size={13} /> },
  ];

  const valueKey: Record<string, string> = { points: 'points', exp: 'exp', posts: 'post_count', likes: 'liked_received' };
  const valueLabel: Record<string, string> = { points: '积分', exp: '经验', posts: '帖子', likes: '被赞' };

  const medalColors = ['from-amber-300 to-yellow-500', 'from-gray-300 to-gray-400', 'from-amber-600 to-amber-700'];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {typeLabels.map(t => (
          <button key={t.k} onClick={() => setType(t.k)}
            className={cn('flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
              type === t.k ? 'bg-emerald-100 text-emerald-700' : 'text-gray-400 hover:bg-gray-50'
            )}>{t.icon} {t.l}</button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
        ) : list.length === 0 ? (
          <EmptyState title="暂无数据" />
        ) : (
          <div className="divide-y divide-gray-50">
            {list.map((u: any, i: number) => (
              <div key={u.id} className="px-5 py-3 flex items-center gap-4 hover:bg-gray-50/50 transition-colors">
                {i < 3 ? (
                  <div className={cn('w-8 h-8 rounded-full bg-gradient-to-br flex items-center justify-center text-white text-xs font-bold shadow-sm', medalColors[i])}>
                    {i + 1}
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-400">{i + 1}</div>
                )}
                {u.avatar ? <img src={u.avatar} className="w-9 h-9 rounded-xl object-cover" /> :
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-xs font-bold">{(u.nickname || 'U')[0]}</div>}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{u.nickname}</p>
                  <p className="text-[11px] text-gray-400">Lv.{u.level}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-gray-700">{u[valueKey[type]] || 0}</p>
                  <p className="text-[10px] text-gray-400">{valueLabel[type]}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Point Logs Panel
// ═══════════════════════════════════════════════════════════════════════
function LogsPanel() {
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/gamification/point-logs', { params: { page, pageSize: 20 } })
      .then(r => { setLogs(r.data.list); setTotal(r.data.total); })
      .catch(() => {}).finally(() => setLoading(false));
  }, [page]);
  useEffect(() => { fetch(); }, [fetch]);

  const actionLabels: Record<string, string> = {
    checkin: '签到', post: '发帖', comment: '评论',
    like_given: '点赞', like_received: '被点赞', badge_earned: '获得勋章',
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
      {loading ? (
        <div className="p-4 space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-xl" />)}</div>
      ) : logs.length === 0 ? (
        <EmptyState title="暂无积分记录" description="参与社区互动获取积分和经验" />
      ) : (
        <div className="divide-y divide-gray-50">
          {logs.map(log => (
            <div key={log.id} className="px-5 py-3 flex items-center gap-4">
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center',
                log.points > 0 ? 'bg-emerald-50' : 'bg-gray-50'
              )}>
                <Zap size={14} className={log.points > 0 ? 'text-emerald-500' : 'text-gray-400'} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-700">{log.detail || actionLabels[log.action] || log.action}</p>
                <p className="text-[11px] text-gray-400">{log.created_at?.slice(0, 16)}</p>
              </div>
              <div className="text-right shrink-0">
                {log.points !== 0 && <p className={cn('text-xs font-bold', log.points > 0 ? 'text-emerald-600' : 'text-red-500')}>
                  {log.points > 0 ? '+' : ''}{log.points} 积分
                </p>}
                {log.exp !== 0 && <p className={cn('text-[11px]', log.exp > 0 ? 'text-blue-500' : 'text-red-400')}>
                  {log.exp > 0 ? '+' : ''}{log.exp} 经验
                </p>}
              </div>
            </div>
          ))}
        </div>
      )}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-50">
          <span className="text-xs text-gray-400">共 {total} 条</span>
          <div className="flex items-center gap-1">
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronLeft size={15} /></button>
            <span className="text-xs text-gray-500 px-2">{page} / {totalPages}</span>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronRight size={15} /></button>
          </div>
        </div>
      )}
    </div>
  );
}
