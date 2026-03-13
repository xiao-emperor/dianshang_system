import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/lib/utils';
import {
  FileText, Users, BarChart3, CheckCircle, XCircle, Pin, PinOff,
  Trash2, Eye, Shield, Crown, Star, Ban, UserCheck, ChevronLeft, ChevronRight
} from 'lucide-react';

type TabKey = 'stats' | 'posts' | 'users';

const communityRoleLabels: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  admin:     { label: '管理员', color: 'bg-red-50 text-red-600 border-red-200',       icon: <Crown size={12} /> },
  moderator: { label: '版主',   color: 'bg-purple-50 text-purple-600 border-purple-200', icon: <Shield size={12} /> },
  vip:       { label: 'VIP',    color: 'bg-amber-50 text-amber-600 border-amber-200',   icon: <Star size={12} /> },
  member:    { label: '普通用户', color: 'bg-gray-50 text-gray-500 border-gray-200',     icon: <UserCheck size={12} /> },
  banned:    { label: '封禁',   color: 'bg-red-50 text-red-500 border-red-200',         icon: <Ban size={12} /> },
};

const auditLabels: Record<string, { label: string; color: string }> = {
  pending:  { label: '待审核', color: 'bg-amber-50 text-amber-600' },
  approved: { label: '已通过', color: 'bg-emerald-50 text-emerald-600' },
  rejected: { label: '已驳回', color: 'bg-red-50 text-red-500' },
};

function RoleBadge({ role }: { role: string }) {
  const r = communityRoleLabels[role] || communityRoleLabels.member;
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border', r.color)}>
      {r.icon} {r.label}
    </span>
  );
}

export default function Moderator() {
  const [tab, setTab] = useState<TabKey>('stats');
  const { toast } = useToast();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">版主管理后台</h1>
      </div>
      <div className="flex gap-2">
        {([
          { key: 'stats' as TabKey, label: '社区概览', icon: <BarChart3 size={15} /> },
          { key: 'posts' as TabKey, label: '帖子审核', icon: <FileText size={15} /> },
          { key: 'users' as TabKey, label: '用户管理', icon: <Users size={15} /> },
        ]).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all',
              tab === t.key ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50 bg-white border border-gray-100'
            )}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      {tab === 'stats' && <StatsPanel />}
      {tab === 'posts' && <PostsPanel toast={toast} />}
      {tab === 'users' && <UsersPanel toast={toast} />}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Stats Panel
// ═══════════════════════════════════════════════════════════════════════
function StatsPanel() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/community/stats').then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">{Array.from({length:5}).map((_,i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>;
  if (!stats) return <EmptyState title="加载失败" description="无法获取社区数据" />;

  const cards = [
    { label: '总帖子', value: stats.totalPosts, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: '待审核', value: stats.pendingPosts, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: '已通过', value: stats.approvedPosts, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: '已驳回', value: stats.rejectedPosts, color: 'text-red-500', bg: 'bg-red-50' },
    { label: '置顶帖', value: stats.pinnedPosts, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: '总评论', value: stats.totalComments, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: '版主数', value: stats.moderators, color: 'text-violet-600', bg: 'bg-violet-50' },
    { label: 'VIP用户', value: stats.vipUsers, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: '封禁用户', value: stats.bannedUsers, color: 'text-red-500', bg: 'bg-red-50' },
    { label: '总用户', value: stats.totalUsers, color: 'text-gray-600', bg: 'bg-gray-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {cards.map(c => (
          <div key={c.label} className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400 mb-1">{c.label}</p>
            <p className={cn('text-2xl font-bold', c.color)}>{c.value}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Post Trend */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <h3 className="text-sm font-bold text-gray-900 mb-3">近 7 天发帖趋势</h3>
          <div className="flex items-end gap-2 h-32">
            {(stats.postTrend || []).map((d: any, i: number) => {
              const max = Math.max(...stats.postTrend.map((t: any) => t.count), 1);
              const h = Math.max((d.count / max) * 100, 4);
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[10px] text-gray-400 font-medium">{d.count}</span>
                  <div className="w-full rounded-t-lg bg-gradient-to-t from-emerald-400 to-teal-300 transition-all" style={{ height: `${h}%` }} />
                  <span className="text-[10px] text-gray-400">{d.date}</span>
                </div>
              );
            })}
          </div>
        </div>
        {/* Top Posters */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5">
          <h3 className="text-sm font-bold text-gray-900 mb-3">发帖活跃 Top 5</h3>
          <div className="space-y-3">
            {(stats.topPosters || []).map((u: any, i: number) => (
              <div key={u.id} className="flex items-center gap-3">
                <span className={cn('w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white',
                  i === 0 ? 'bg-amber-400' : i === 1 ? 'bg-gray-400' : i === 2 ? 'bg-amber-600' : 'bg-gray-300'
                )}>{i + 1}</span>
                {u.avatar ? <img src={u.avatar} className="w-7 h-7 rounded-lg object-cover" /> :
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-[10px] font-bold">{(u.nickname || 'U')[0]}</div>}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium text-gray-900 truncate">{u.nickname}</span>
                    <RoleBadge role={u.community_role} />
                  </div>
                </div>
                <span className="text-sm font-bold text-gray-600">{u.post_count} 帖</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Posts Panel
// ═══════════════════════════════════════════════════════════════════════
function PostsPanel({ toast }: { toast: any }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchPosts = useCallback(() => {
    setLoading(true);
    api.get('/community/posts', { params: { status: filter, page, pageSize: 15 } })
      .then(r => { setPosts(r.data.list); setTotal(r.data.total); })
      .catch(() => toast({ type: 'error', title: '加载失败' }))
      .finally(() => setLoading(false));
  }, [filter, page]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const handleAudit = async (id: number, action: 'approve' | 'reject', reason = '') => {
    try {
      await api.put(`/community/posts/${id}/audit`, { action, reason });
      toast({ type: 'success', title: action === 'approve' ? '已通过' : '已驳回' });
      setRejectId(null); setRejectReason('');
      fetchPosts();
    } catch { toast({ type: 'error', title: '操作失败' }); }
  };

  const handlePin = async (id: number) => {
    try {
      const res = await api.put(`/community/posts/${id}/pin`);
      toast({ type: 'success', title: res.data.message });
      fetchPosts();
    } catch { toast({ type: 'error', title: '操作失败' }); }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('确认删除此帖子？')) return;
    try {
      await api.delete(`/community/posts/${id}`);
      toast({ type: 'success', title: '删除成功' });
      fetchPosts();
    } catch { toast({ type: 'error', title: '删除失败' }); }
  };

  const totalPages = Math.ceil(total / 15);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex gap-2">
        {[{ k: 'all', l: '全部' }, { k: 'pending', l: '待审核' }, { k: 'approved', l: '已通过' }, { k: 'rejected', l: '已驳回' }].map(f => (
          <button key={f.k} onClick={() => { setFilter(f.k); setPage(1); }}
            className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
              filter === f.k ? 'bg-emerald-100 text-emerald-700' : 'text-gray-400 hover:bg-gray-50'
            )}>{f.l}</button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">{Array.from({length:5}).map((_,i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
        ) : posts.length === 0 ? (
          <EmptyState title="暂无帖子" description="当前筛选条件下没有帖子" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-gray-50">
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">帖子</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">作者</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">状态</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase">互动</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">发布时间</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-400 uppercase">操作</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {posts.map(p => (
                  <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {p.is_pinned ? <Pin size={13} className="text-amber-500 shrink-0" /> : null}
                        <span className="text-sm font-medium text-gray-900 truncate max-w-[200px]">{p.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {p.avatar ? <img src={p.avatar} className="w-6 h-6 rounded-lg object-cover" /> :
                          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-[9px] font-bold">{(p.nickname||'U')[0]}</div>}
                        <div>
                          <span className="text-xs text-gray-700">{p.nickname}</span>
                          <div><RoleBadge role={p.community_role} /></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('px-2 py-0.5 rounded-md text-[11px] font-medium', auditLabels[p.audit_status]?.color || 'bg-gray-50 text-gray-500')}>
                        {auditLabels[p.audit_status]?.label || p.audit_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-gray-500">
                      ❤ {p.like_count} &nbsp; 💬 {p.comment_count}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">{p.created_at?.slice(0, 16)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {p.audit_status === 'pending' && (
                          <>
                            <button onClick={() => handleAudit(p.id, 'approve')} title="通过" className="p-1.5 rounded-lg text-emerald-500 hover:bg-emerald-50 transition-colors"><CheckCircle size={15} /></button>
                            <button onClick={() => setRejectId(p.id)} title="驳回" className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 transition-colors"><XCircle size={15} /></button>
                          </>
                        )}
                        <button onClick={() => handlePin(p.id)} title={p.is_pinned ? '取消置顶' : '置顶'}
                          className={cn('p-1.5 rounded-lg transition-colors', p.is_pinned ? 'text-amber-500 hover:bg-amber-50' : 'text-gray-400 hover:bg-gray-100')}>
                          {p.is_pinned ? <PinOff size={15} /> : <Pin size={15} />}
                        </button>
                        <button onClick={() => handleDelete(p.id)} title="删除" className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-50">
            <span className="text-xs text-gray-400">共 {total} 条</span>
            <div className="flex items-center gap-1">
              <button disabled={page<=1} onClick={() => setPage(p => p-1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronLeft size={15} /></button>
              <span className="text-xs text-gray-500 px-2">{page} / {totalPages}</span>
              <button disabled={page>=totalPages} onClick={() => setPage(p => p+1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronRight size={15} /></button>
            </div>
          </div>
        )}
      </div>

      {/* Reject modal */}
      {rejectId !== null && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center" onClick={() => setRejectId(null)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-bold text-gray-900 mb-3">驳回帖子</h3>
            <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)}
              placeholder="请输入驳回理由（选填）" rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-200" />
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setRejectId(null)} className="px-4 py-2 text-sm text-gray-500 hover:bg-gray-50 rounded-xl">取消</button>
              <button onClick={() => handleAudit(rejectId, 'reject', rejectReason)}
                className="px-4 py-2 text-sm text-white bg-red-500 hover:bg-red-600 rounded-xl">确认驳回</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Users Panel
// ═══════════════════════════════════════════════════════════════════════
function UsersPanel({ toast }: { toast: any }) {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [editUser, setEditUser] = useState<any>(null);
  const [newRole, setNewRole] = useState('');

  const fetchUsers = useCallback(() => {
    setLoading(true);
    api.get('/community/users', { params: { community_role: filter, page, pageSize: 15 } })
      .then(r => { setUsers(r.data.list); setTotal(r.data.total); })
      .catch(() => toast({ type: 'error', title: '加载失败' }))
      .finally(() => setLoading(false));
  }, [filter, page]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleRoleChange = async () => {
    if (!editUser || !newRole) return;
    try {
      const res = await api.put(`/community/users/${editUser.id}/role`, { community_role: newRole });
      toast({ type: 'success', title: res.data.message });
      setEditUser(null); setNewRole('');
      fetchUsers();
    } catch (e: any) {
      toast({ type: 'error', title: e.response?.data?.message || '操作失败' });
    }
  };

  const totalPages = Math.ceil(total / 15);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[{ k: 'all', l: '全部' }, { k: 'moderator', l: '版主' }, { k: 'vip', l: 'VIP' }, { k: 'member', l: '普通' }, { k: 'banned', l: '封禁' }].map(f => (
          <button key={f.k} onClick={() => { setFilter(f.k); setPage(1); }}
            className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
              filter === f.k ? 'bg-emerald-100 text-emerald-700' : 'text-gray-400 hover:bg-gray-50'
            )}>{f.l}</button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">{Array.from({length:5}).map((_,i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
        ) : users.length === 0 ? (
          <EmptyState title="暂无用户" description="当前筛选条件下没有用户" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-gray-50">
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">用户</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">社区角色</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase">帖子</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase">评论</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">注册时间</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-400 uppercase">操作</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {u.avatar ? <img src={u.avatar} className="w-8 h-8 rounded-xl object-cover" /> :
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-xs font-bold">{(u.nickname||'U')[0]}</div>}
                        <div>
                          <p className="text-sm font-medium text-gray-900">{u.nickname || u.username}</p>
                          <p className="text-[11px] text-gray-400">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><RoleBadge role={u.community_role} /></td>
                    <td className="px-4 py-3 text-center text-sm text-gray-600">{u.post_count}</td>
                    <td className="px-4 py-3 text-center text-sm text-gray-600">{u.comment_count}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">{u.created_at?.slice(0, 10)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => { setEditUser(u); setNewRole(u.community_role); }}
                        className="px-2.5 py-1 text-[11px] font-medium text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors">修改角色</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-50">
            <span className="text-xs text-gray-400">共 {total} 条</span>
            <div className="flex items-center gap-1">
              <button disabled={page<=1} onClick={() => setPage(p => p-1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronLeft size={15} /></button>
              <span className="text-xs text-gray-500 px-2">{page} / {totalPages}</span>
              <button disabled={page>=totalPages} onClick={() => setPage(p => p+1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronRight size={15} /></button>
            </div>
          </div>
        )}
      </div>

      {/* Role change modal */}
      {editUser && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center" onClick={() => setEditUser(null)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-bold text-gray-900 mb-1">修改社区角色</h3>
            <p className="text-xs text-gray-400 mb-4">用户: {editUser.nickname || editUser.username}</p>
            <div className="space-y-2">
              {(['moderator', 'vip', 'member', 'banned'] as const).map(role => {
                const r = communityRoleLabels[role];
                return (
                  <button key={role} onClick={() => setNewRole(role)}
                    className={cn('w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all border',
                      newRole === role ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-gray-100 text-gray-600 hover:bg-gray-50'
                    )}>
                    {r.icon}
                    <span>{r.label}</span>
                    {role === 'banned' && <span className="text-[10px] text-red-400 ml-auto">禁止发帖/评论</span>}
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setEditUser(null)} className="px-4 py-2 text-sm text-gray-500 hover:bg-gray-50 rounded-xl">取消</button>
              <button onClick={handleRoleChange} disabled={newRole === editUser.community_role}
                className="px-4 py-2 text-sm text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-xl shadow-sm hover:shadow-md disabled:opacity-50 transition-all">确认修改</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
