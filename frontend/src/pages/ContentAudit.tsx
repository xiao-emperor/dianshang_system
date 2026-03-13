import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/lib/utils';
import {
  ShieldAlert, FileText, Flag, BookOpen, ScrollText,
  CheckCircle, XCircle, Trash2, Ban, Eye, EyeOff,
  Plus, Search, ChevronLeft, ChevronRight, AlertTriangle,
  Pin, Clock, UserX, X
} from 'lucide-react';

type TabKey = 'overview' | 'queue' | 'reports' | 'words' | 'logs';

const actionLabels: Record<string, string> = {
  approve_post: '通过帖子', reject_post: '驳回帖子', pin_post: '置顶帖子',
  delete_post: '删除帖子', ban_user: '封禁用户', auto_ban: '自动封禁',
  add_sensitive_words: '添加敏感词', delete_sensitive_word: '删除敏感词',
  create_report: '提交举报', handle_report_dismiss: '忽略举报',
  handle_report_warn: '警告处理', handle_report_delete_content: '删除内容',
  handle_report_ban_user: '封禁用户',
};

const categoryLabels: Record<string, { label: string; color: string }> = {
  gambling: { label: '赌博', color: 'bg-red-50 text-red-600' },
  fraud: { label: '欺诈', color: 'bg-orange-50 text-orange-600' },
  adult: { label: '色情', color: 'bg-pink-50 text-pink-600' },
  violence: { label: '暴力', color: 'bg-red-50 text-red-500' },
  spam: { label: '垃圾信息', color: 'bg-amber-50 text-amber-600' },
  abuse: { label: '辱骂', color: 'bg-purple-50 text-purple-600' },
  general: { label: '通用', color: 'bg-gray-50 text-gray-600' },
};

const levelLabels: Record<number, { label: string; color: string }> = {
  1: { label: '低', color: 'bg-green-50 text-green-600' },
  2: { label: '中', color: 'bg-amber-50 text-amber-600' },
  3: { label: '高', color: 'bg-red-50 text-red-500' },
};

function Pagination({ page, total, pageSize, onChange }: { page: number; total: number; pageSize: number; onChange: (p: number) => void }) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-gray-50">
      <span className="text-xs text-gray-400">共 {total} 条</span>
      <div className="flex items-center gap-1">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronLeft size={15} /></button>
        <span className="text-xs text-gray-500 px-2">{page} / {totalPages}</span>
        <button disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 disabled:opacity-30"><ChevronRight size={15} /></button>
      </div>
    </div>
  );
}

export default function ContentAudit() {
  const [tab, setTab] = useState<TabKey>('overview');
  const { toast } = useToast();

  const tabs = [
    { key: 'overview' as TabKey, label: '审核概览', icon: <ShieldAlert size={15} /> },
    { key: 'queue' as TabKey, label: '审核队列', icon: <FileText size={15} /> },
    { key: 'reports' as TabKey, label: '举报管理', icon: <Flag size={15} /> },
    { key: 'words' as TabKey, label: '敏感词库', icon: <BookOpen size={15} /> },
    { key: 'logs' as TabKey, label: '审核日志', icon: <ScrollText size={15} /> },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">内容审核系统</h1>
      <div className="flex gap-2 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all',
              tab === t.key ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50 bg-white border border-gray-100'
            )}>{t.icon} {t.label}</button>
        ))}
      </div>
      {tab === 'overview' && <OverviewPanel />}
      {tab === 'queue' && <QueuePanel toast={toast} />}
      {tab === 'reports' && <ReportsPanel toast={toast} />}
      {tab === 'words' && <WordsPanel toast={toast} />}
      {tab === 'logs' && <LogsPanel />}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Overview
// ═══════════════════════════════════════════════════════════════════════
function OverviewPanel() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/audit/stats').then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>;
  if (!stats) return <EmptyState title="加载失败" />;

  const cards = [
    { label: '待审核帖子', value: stats.pendingPosts, color: 'text-amber-600', bg: 'bg-amber-50', icon: <Clock size={20} className="text-amber-500" /> },
    { label: '待处理举报', value: stats.pendingReports, color: 'text-red-500', bg: 'bg-red-50', icon: <Flag size={20} className="text-red-400" /> },
    { label: '已处理举报', value: stats.resolvedReports, color: 'text-emerald-600', bg: 'bg-emerald-50', icon: <CheckCircle size={20} className="text-emerald-500" /> },
    { label: '已忽略举报', value: stats.dismissedReports, color: 'text-gray-500', bg: 'bg-gray-50', icon: <EyeOff size={20} className="text-gray-400" /> },
    { label: '审核日志', value: stats.totalLogs, color: 'text-blue-600', bg: 'bg-blue-50', icon: <ScrollText size={20} className="text-blue-500" /> },
    { label: '敏感词数', value: stats.sensitiveWords, color: 'text-purple-600', bg: 'bg-purple-50', icon: <BookOpen size={20} className="text-purple-500" /> },
    { label: '封禁用户', value: stats.bannedUsers, color: 'text-red-600', bg: 'bg-red-50', icon: <UserX size={20} className="text-red-500" /> },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map(c => (
        <div key={c.label} className="bg-white rounded-2xl border border-gray-100 p-5 flex items-center gap-4">
          <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center', c.bg)}>{c.icon}</div>
          <div>
            <p className="text-xs text-gray-400">{c.label}</p>
            <p className={cn('text-2xl font-bold', c.color)}>{c.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Audit Queue
// ═══════════════════════════════════════════════════════════════════════
function QueuePanel({ toast }: { toast: any }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/audit/queue', { params: { page, pageSize: 15 } })
      .then(r => { setPosts(r.data.list); setTotal(r.data.total); })
      .catch(() => {}).finally(() => setLoading(false));
  }, [page]);
  useEffect(() => { fetch(); }, [fetch]);

  const handleAudit = async (id: number, action: 'approve' | 'reject', reason = '') => {
    try {
      await api.put(`/community/posts/${id}/audit`, { action, reason });
      toast({ type: 'success', title: action === 'approve' ? '已通过' : '已驳回' });
      setRejectId(null); setRejectReason('');
      fetch();
    } catch { toast({ type: 'error', title: '操作失败' }); }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
      {loading ? (
        <div className="p-4 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : posts.length === 0 ? (
        <EmptyState icon={<CheckCircle size={28} className="text-emerald-300" />} title="审核队列为空" description="所有帖子都已审核完毕" />
      ) : (
        <div className="divide-y divide-gray-50">
          {posts.map(p => (
            <div key={p.id} className="p-4 hover:bg-gray-50/50 transition-colors">
              <div className="flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold text-gray-900">{p.title}</span>
                    {p.sensitive_matches?.length > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-red-50 text-red-500">
                        <AlertTriangle size={10} /> 敏感词 ×{p.sensitive_matches.length}
                      </span>
                    )}
                  </div>
                  {p.content && <p className="text-xs text-gray-500 line-clamp-2 mb-1.5">{p.content}</p>}
                  <div className="flex items-center gap-3 text-[11px] text-gray-400">
                    <span>作者: {p.nickname}</span>
                    <span>{p.created_at?.slice(0, 16)}</span>
                    {p.sensitive_matches?.length > 0 && (
                      <span className="text-red-400">命中: {p.sensitive_matches.map((m: any) => m.word).join(', ')}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button onClick={() => handleAudit(p.id, 'approve')} className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-500 hover:bg-emerald-600 rounded-lg transition-colors flex items-center gap-1">
                    <CheckCircle size={13} /> 通过
                  </button>
                  <button onClick={() => setRejectId(p.id)} className="px-3 py-1.5 text-xs font-medium text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors flex items-center gap-1">
                    <XCircle size={13} /> 驳回
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pagination page={page} total={total} pageSize={15} onChange={setPage} />

      {rejectId !== null && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center" onClick={() => setRejectId(null)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-bold text-gray-900 mb-3">驳回帖子</h3>
            <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="驳回理由（选填）" rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-200" />
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setRejectId(null)} className="px-4 py-2 text-sm text-gray-500 hover:bg-gray-50 rounded-xl">取消</button>
              <button onClick={() => handleAudit(rejectId, 'reject', rejectReason)} className="px-4 py-2 text-sm text-white bg-red-500 hover:bg-red-600 rounded-xl">确认驳回</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Reports
// ═══════════════════════════════════════════════════════════════════════
function ReportsPanel({ toast }: { toast: any }) {
  const [reports, setReports] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [handleModal, setHandleModal] = useState<any>(null);

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/audit/reports', { params: { status: filter, page, pageSize: 15 } })
      .then(r => { setReports(r.data.list); setTotal(r.data.total); })
      .catch(() => {}).finally(() => setLoading(false));
  }, [filter, page]);
  useEffect(() => { fetch(); }, [fetch]);

  const handleReport = async (id: number, action: string, result = '') => {
    try {
      await api.put(`/audit/reports/${id}`, { action, result });
      toast({ type: 'success', title: '处理成功' });
      setHandleModal(null);
      fetch();
    } catch (e: any) { toast({ type: 'error', title: e.response?.data?.message || '操作失败' }); }
  };

  const statusLabels: Record<string, { label: string; color: string }> = {
    pending: { label: '待处理', color: 'bg-amber-50 text-amber-600' },
    resolved: { label: '已处理', color: 'bg-emerald-50 text-emerald-600' },
    dismissed: { label: '已忽略', color: 'bg-gray-50 text-gray-500' },
  };

  const typeLabels: Record<string, string> = { post: '帖子', comment: '评论', user: '用户' };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[{ k: 'all', l: '全部' }, { k: 'pending', l: '待处理' }, { k: 'resolved', l: '已处理' }, { k: 'dismissed', l: '已忽略' }].map(f => (
          <button key={f.k} onClick={() => { setFilter(f.k); setPage(1); }}
            className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
              filter === f.k ? 'bg-emerald-100 text-emerald-700' : 'text-gray-400 hover:bg-gray-50')}>{f.l}</button>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
        ) : reports.length === 0 ? (
          <EmptyState title="暂无举报" description="当前没有需要处理的举报" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-gray-50">
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">举报内容</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">原因</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">举报人</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">状态</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">时间</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-400 uppercase">操作</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {reports.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-600">{typeLabels[r.target_type] || r.target_type}</span>
                        <span className="text-sm text-gray-700 truncate max-w-[180px]">{r.target_title}</span>
                      </div>
                      {r.target_user_name && <p className="text-[11px] text-gray-400 mt-0.5">被举报人: {r.target_user_name}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-gray-700">{r.reason}</p>
                      {r.description && <p className="text-[11px] text-gray-400 truncate max-w-[150px]">{r.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">{r.reporter_name}</td>
                    <td className="px-4 py-3">
                      <span className={cn('px-2 py-0.5 rounded-md text-[11px] font-medium', statusLabels[r.status]?.color)}>
                        {statusLabels[r.status]?.label || r.status}
                      </span>
                      {r.handle_result && <p className="text-[10px] text-gray-400 mt-0.5">{r.handler_name}: {r.handle_result}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">{r.created_at?.slice(0, 16)}</td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'pending' ? (
                        <button onClick={() => setHandleModal(r)} className="px-2.5 py-1 text-[11px] font-medium text-emerald-600 hover:bg-emerald-50 rounded-lg">处理</button>
                      ) : (
                        <span className="text-[11px] text-gray-400">已处理</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} total={total} pageSize={15} onChange={setPage} />
      </div>

      {/* Handle report modal */}
      {handleModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center" onClick={() => setHandleModal(null)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-bold text-gray-900 mb-1">处理举报 #{handleModal.id}</h3>
            <p className="text-xs text-gray-400 mb-4">举报对象: {handleModal.target_title}</p>
            <div className="space-y-2">
              {([
                { action: 'dismiss', label: '忽略举报', desc: '不做任何处理', icon: <EyeOff size={15} />, color: 'text-gray-500' },
                { action: 'warn', label: '警告处理', desc: '记录警告，不删除内容', icon: <AlertTriangle size={15} />, color: 'text-amber-500' },
                { action: 'delete_content', label: '删除内容', desc: '删除被举报的帖子/评论', icon: <Trash2 size={15} />, color: 'text-red-500' },
                { action: 'ban_user', label: '封禁用户', desc: '封禁被举报内容的作者', icon: <Ban size={15} />, color: 'text-red-600' },
              ]).map(a => (
                <button key={a.action} onClick={() => handleReport(handleModal.id, a.action)}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left hover:bg-gray-50 transition-colors border border-gray-100">
                  <span className={a.color}>{a.icon}</span>
                  <div>
                    <p className="text-sm font-medium text-gray-700">{a.label}</p>
                    <p className="text-[11px] text-gray-400">{a.desc}</p>
                  </div>
                </button>
              ))}
            </div>
            <button onClick={() => setHandleModal(null)} className="w-full mt-3 py-2 text-sm text-gray-400 hover:bg-gray-50 rounded-xl">取消</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Sensitive Words
// ═══════════════════════════════════════════════════════════════════════
function WordsPanel({ toast }: { toast: any }) {
  const [words, setWords] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newWords, setNewWords] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [newLevel, setNewLevel] = useState(1);

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/audit/sensitive-words', { params: { page, pageSize: 30 } })
      .then(r => { setWords(r.data.list); setTotal(r.data.total); })
      .catch(() => {}).finally(() => setLoading(false));
  }, [page]);
  useEffect(() => { fetch(); }, [fetch]);

  const handleAdd = async () => {
    const arr = newWords.split(/[,，\n]/).map(w => w.trim()).filter(Boolean);
    if (arr.length === 0) return;
    try {
      const res = await api.post('/audit/sensitive-words', { words: arr, category: newCategory, level: newLevel });
      toast({ type: 'success', title: res.data.message });
      setShowAdd(false); setNewWords('');
      fetch();
    } catch { toast({ type: 'error', title: '添加失败' }); }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/audit/sensitive-words/${id}`);
      toast({ type: 'success', title: '删除成功' });
      fetch();
    } catch { toast({ type: 'error', title: '删除失败' }); }
  };

  const handleToggle = async (id: number) => {
    try {
      const res = await api.put(`/audit/sensitive-words/${id}/toggle`);
      toast({ type: 'success', title: res.data.message });
      fetch();
    } catch { toast({ type: 'error', title: '操作失败' }); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">共 {total} 个敏感词</p>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-lg shadow-sm hover:shadow-md transition-all">
          <Plus size={14} /> 添加敏感词
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div>
        ) : words.length === 0 ? (
          <EmptyState title="暂无敏感词" description="点击上方添加按钮添加敏感词" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-gray-50">
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">敏感词</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">分类</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">等级</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">状态</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-400 uppercase">操作</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {words.map(w => (
                  <tr key={w.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-2.5 text-sm font-medium text-gray-900">{w.word}</td>
                    <td className="px-4 py-2.5">
                      <span className={cn('px-2 py-0.5 rounded-md text-[11px] font-medium', categoryLabels[w.category]?.color || 'bg-gray-50 text-gray-500')}>
                        {categoryLabels[w.category]?.label || w.category}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={cn('px-2 py-0.5 rounded-md text-[11px] font-medium', levelLabels[w.level]?.color || 'bg-gray-50')}>
                        {levelLabels[w.level]?.label || w.level}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={cn('text-[11px] font-medium', w.is_active ? 'text-emerald-600' : 'text-gray-400')}>
                        {w.is_active ? '启用' : '禁用'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => handleToggle(w.id)} title={w.is_active ? '禁用' : '启用'}
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors">
                          {w.is_active ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <button onClick={() => handleDelete(w.id)} title="删除" className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} total={total} pageSize={30} onChange={setPage} />
      </div>

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center" onClick={() => setShowAdd(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-bold text-gray-900 mb-3">批量添加敏感词</h3>
            <textarea value={newWords} onChange={e => setNewWords(e.target.value)}
              placeholder="输入敏感词，用逗号或换行分隔" rows={4}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-200 mb-3" />
            <div className="flex gap-3 mb-4">
              <div className="flex-1">
                <label className="text-[11px] text-gray-400 mb-1 block">分类</label>
                <select value={newCategory} onChange={e => setNewCategory(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200">
                  {Object.entries(categoryLabels).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div className="flex-1">
                <label className="text-[11px] text-gray-400 mb-1 block">严重等级</label>
                <select value={newLevel} onChange={e => setNewLevel(Number(e.target.value))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200">
                  <option value={1}>低 - 提示</option>
                  <option value={2}>中 - 需审核</option>
                  <option value={3}>高 - 直接拦截</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAdd(false)} className="px-4 py-2 text-sm text-gray-500 hover:bg-gray-50 rounded-xl">取消</button>
              <button onClick={handleAdd} disabled={!newWords.trim()}
                className="px-4 py-2 text-sm text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-xl shadow-sm disabled:opacity-50">确认添加</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Audit Logs
// ═══════════════════════════════════════════════════════════════════════
function LogsPanel() {
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/audit/logs', { params: { page, pageSize: 20 } })
      .then(r => { setLogs(r.data.list); setTotal(r.data.total); })
      .catch(() => {}).finally(() => setLoading(false));
  }, [page]);
  useEffect(() => { fetch(); }, [fetch]);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
      {loading ? (
        <div className="p-4 space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
      ) : logs.length === 0 ? (
        <EmptyState title="暂无审核日志" />
      ) : (
        <div className="divide-y divide-gray-50">
          {logs.map(log => (
            <div key={log.id} className="px-5 py-3.5 flex items-center gap-4 hover:bg-gray-50/50 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                <ScrollText size={15} className="text-blue-500" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900">{log.operator_name || '系统'}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-600">
                    {actionLabels[log.action] || log.action}
                  </span>
                  {log.target_type && (
                    <span className="text-[11px] text-gray-400">{log.target_type}{log.target_id ? ` #${log.target_id}` : ''}</span>
                  )}
                </div>
                {log.detail && <p className="text-[11px] text-gray-400 mt-0.5 truncate">{log.detail}</p>}
              </div>
              <span className="text-[11px] text-gray-400 shrink-0">{log.created_at?.slice(0, 16)}</span>
            </div>
          ))}
        </div>
      )}
      <Pagination page={page} total={total} pageSize={20} onChange={setPage} />
    </div>
  );
}
