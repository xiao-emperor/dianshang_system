import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { Notification, Message } from '@/types';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Bell, AlertTriangle, PackageX, Mail, CheckCheck, Trash2,
  ShoppingCart, Box, Shield, ChevronRight, Send, X, User
} from 'lucide-react';
import { cn } from '@/lib/utils';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';

dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

type TabKey = 'all' | 'order_anomaly' | 'low_stock' | 'message';

const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'all', label: '全部通知', icon: <Bell size={16} /> },
  { key: 'order_anomaly', label: '订单异常', icon: <AlertTriangle size={16} /> },
  { key: 'low_stock', label: '库存提醒', icon: <PackageX size={16} /> },
  { key: 'message', label: '站内信', icon: <Mail size={16} /> },
];

const typeConfig: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  order_anomaly: { icon: <ShoppingCart size={18} />, color: 'text-amber-600', bg: 'bg-amber-50' },
  low_stock: { icon: <Box size={18} />, color: 'text-red-500', bg: 'bg-red-50' },
  system: { icon: <Shield size={18} />, color: 'text-blue-500', bg: 'bg-blue-50' },
};

export default function Notifications() {
  const [tab, setTab] = useState<TabKey>('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const { toast } = useToast();

  // Compose message state
  const [showCompose, setShowCompose] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeTitle, setComposeTitle] = useState('');
  const [composeContent, setComposeContent] = useState('');
  const [sending, setSending] = useState(false);
  const [users, setUsers] = useState<{ id: number; nickname: string }[]>([]);

  // Selected notification for detail
  const [selected, setSelected] = useState<Notification | Message | null>(null);
  const [selectedType, setSelectedType] = useState<'notif' | 'msg'>('notif');

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'message') {
        const res = await api.get('/notifications/messages', { params: { pageSize: 50 } });
        setMessages(res.data.items);
        setTotal(res.data.total);
      } else {
        const params: Record<string, string> = { pageSize: '50' };
        if (tab !== 'all') params.type = tab;
        const res = await api.get('/notifications', { params });
        setNotifications(res.data.items);
        setTotal(res.data.total);
      }
    } catch {
      toast({ type: 'error', title: '加载通知失败' });
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const markRead = async (id: number) => {
    await api.put(`/notifications/${id}/read`);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
  };

  const markMsgRead = async (id: number) => {
    await api.put(`/notifications/messages/${id}/read`);
    setMessages(prev => prev.map(m => m.id === id ? { ...m, is_read: 1 } : m));
  };

  const markAllRead = async () => {
    if (tab === 'message') {
      await api.put('/notifications/messages/read-all');
      setMessages(prev => prev.map(m => ({ ...m, is_read: 1 })));
    } else {
      await api.put('/notifications/read-all', { type: tab === 'all' ? undefined : tab });
      if (tab === 'all') {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      } else {
        setNotifications(prev => prev.map(n => n.type === tab ? { ...n, is_read: 1 } : n));
      }
    }
    toast({ type: 'success', title: '已全部标记为已读' });
  };

  const deleteNotif = async (id: number) => {
    await api.delete(`/notifications/${id}`);
    setNotifications(prev => prev.filter(n => n.id !== id));
    if (selected && selectedType === 'notif' && (selected as Notification).id === id) setSelected(null);
    toast({ type: 'success', title: '已删除' });
  };

  const deleteMsg = async (id: number) => {
    await api.delete(`/notifications/messages/${id}`);
    setMessages(prev => prev.filter(m => m.id !== id));
    if (selected && selectedType === 'msg' && (selected as Message).id === id) setSelected(null);
    toast({ type: 'success', title: '已删除' });
  };

  const sendMessage = async () => {
    if (!composeTo || !composeTitle.trim() || !composeContent.trim()) {
      toast({ type: 'error', title: '请填写完整信息' }); return;
    }
    setSending(true);
    try {
      await api.post('/notifications/messages', {
        to_user_id: Number(composeTo), title: composeTitle, content: composeContent,
      });
      toast({ type: 'success', title: '发送成功' });
      setShowCompose(false);
      setComposeTo(''); setComposeTitle(''); setComposeContent('');
      if (tab === 'message') fetchNotifications();
    } catch {
      toast({ type: 'error', title: '发送失败' });
    } finally { setSending(false); }
  };

  // Load user list for compose
  useEffect(() => {
    api.get('/users', { params: { pageSize: 100 } }).then(res => {
      setUsers((res.data.list || []).map((u: any) => ({ id: u.id, nickname: u.nickname || u.username })));
    }).catch(() => {});
  }, []);

  const unreadCount = tab === 'message'
    ? messages.filter(m => !m.is_read).length
    : notifications.filter(n => !n.is_read).length;

  return (
    <div className="flex gap-6 h-[calc(100vh-120px)]">
      {/* ── Left: List ──────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Tab Bar */}
        <div className="flex items-center gap-1 mb-4 bg-white rounded-2xl p-1.5 border border-gray-100">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setSelected(null); }}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                tab === t.key
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-200/50'
                  : 'text-gray-500 hover:bg-gray-50'
              )}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
          <div className="flex-1" />
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:text-emerald-700 px-3 py-1.5 rounded-lg hover:bg-emerald-50 transition-colors">
              <CheckCheck size={14} /> 全部已读
            </button>
          )}
          {tab === 'message' && (
            <button onClick={() => setShowCompose(true)} className="flex items-center gap-1.5 text-xs font-medium text-white bg-gradient-to-r from-emerald-400 to-teal-500 px-3 py-1.5 rounded-lg shadow-sm hover:shadow-md transition-all">
              <Send size={13} /> 发送站内信
            </button>
          )}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl p-4 border border-gray-100 space-y-2">
                <div className="flex gap-3"><Skeleton className="w-10 h-10 rounded-xl" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-full" /></div></div>
              </div>
            ))
          ) : tab === 'message' ? (
            messages.length === 0 ? (
              <EmptyState text="暂无站内信" />
            ) : messages.map(m => (
              <div
                key={m.id}
                onClick={() => { setSelected(m); setSelectedType('msg'); if (!m.is_read) markMsgRead(m.id); }}
                className={cn(
                  'bg-white rounded-2xl p-4 border cursor-pointer transition-all hover:shadow-md group',
                  !m.is_read ? 'border-emerald-200 bg-emerald-50/30' : 'border-gray-100',
                  selected && selectedType === 'msg' && (selected as Message).id === m.id && 'ring-2 ring-emerald-400/50'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {(m.from_nickname || 'U').charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {!m.is_read && <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />}
                      <p className="text-sm font-semibold text-gray-900 truncate">{m.title}</p>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">来自 {m.from_nickname || '未知用户'}</p>
                    <p className="text-xs text-gray-400 mt-1 line-clamp-1">{m.content}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[11px] text-gray-400">{dayjs(m.created_at).fromNow()}</span>
                    <button onClick={(e) => { e.stopPropagation(); deleteMsg(m.id); }} className="p-1 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-all">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            notifications.length === 0 ? (
              <EmptyState text="暂无通知" />
            ) : notifications.map(n => {
              const cfg = typeConfig[n.type] || typeConfig.system;
              return (
                <div
                  key={n.id}
                  onClick={() => { setSelected(n); setSelectedType('notif'); if (!n.is_read) markRead(n.id); }}
                  className={cn(
                    'bg-white rounded-2xl p-4 border cursor-pointer transition-all hover:shadow-md group',
                    !n.is_read ? 'border-emerald-200 bg-emerald-50/30' : 'border-gray-100',
                    selected && selectedType === 'notif' && (selected as Notification).id === n.id && 'ring-2 ring-emerald-400/50'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', cfg.bg, cfg.color)}>
                      {cfg.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {!n.is_read && <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />}
                        <p className="text-sm font-semibold text-gray-900 truncate">{n.title}</p>
                      </div>
                      <p className="text-xs text-gray-400 mt-1 line-clamp-2">{n.content}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[11px] text-gray-400">{dayjs(n.created_at).fromNow()}</span>
                      <button onClick={(e) => { e.stopPropagation(); deleteNotif(n.id); }} className="p-1 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-all">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── Right: Detail Panel ──────────────────────────── */}
      <div className="hidden lg:flex w-[380px] shrink-0">
        {selected ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-6 w-full flex flex-col">
            {selectedType === 'notif' ? (
              <NotifDetail notif={selected as Notification} onDelete={() => deleteNotif((selected as Notification).id)} />
            ) : (
              <MsgDetail msg={selected as Message} onDelete={() => deleteMsg((selected as Message).id)} />
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 w-full flex items-center justify-center text-gray-300">
            <div className="text-center">
              <Bell size={48} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">选择一条通知查看详情</p>
            </div>
          </div>
        )}
      </div>

      {/* ── Compose Modal ────────────────────────────────── */}
      {showCompose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowCompose(false)}>
          <div className="bg-white rounded-2xl w-[480px] max-w-[90vw] shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">发送站内信</h3>
              <button onClick={() => setShowCompose(false)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">收件人</label>
                <select
                  value={composeTo}
                  onChange={e => setComposeTo(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
                >
                  <option value="">选择用户...</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.nickname} (ID: {u.id})</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">标题</label>
                <input
                  value={composeTitle}
                  onChange={e => setComposeTitle(e.target.value)}
                  placeholder="输入标题..."
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">内容</label>
                <textarea
                  value={composeContent}
                  onChange={e => setComposeContent(e.target.value)}
                  placeholder="输入消息内容..."
                  rows={5}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
              <button onClick={() => setShowCompose(false)} className="px-4 py-2 text-sm font-medium text-gray-500 hover:bg-gray-50 rounded-xl transition-colors">取消</button>
              <button onClick={sendMessage} disabled={sending} className="px-5 py-2 text-sm font-medium text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-xl shadow-sm hover:shadow-md disabled:opacity-50 transition-all">
                {sending ? '发送中...' : '发送'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-gray-300">
      <Bell size={48} className="mb-3 opacity-30" />
      <p className="text-sm">{text}</p>
    </div>
  );
}

function NotifDetail({ notif, onDelete }: { notif: Notification; onDelete: () => void }) {
  const cfg = typeConfig[notif.type] || typeConfig.system;
  const typeLabels: Record<string, string> = {
    order_anomaly: '订单异常', low_stock: '库存提醒', system: '系统通知',
  };
  return (
    <>
      <div className="flex items-center gap-3 mb-6">
        <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', cfg.bg, cfg.color)}>
          {cfg.icon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-base font-bold text-gray-900">{notif.title}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {typeLabels[notif.type] || notif.type} · {dayjs(notif.created_at).format('YYYY-MM-DD HH:mm')}
          </p>
        </div>
      </div>
      <div className="flex-1">
        <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-700 leading-relaxed">
          {notif.content}
        </div>
        {notif.ref_type && (
          <div className="mt-4 flex items-center gap-2 text-xs text-gray-400">
            <ChevronRight size={14} />
            <span>关联: {notif.ref_type} #{notif.ref_id}</span>
          </div>
        )}
      </div>
      <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end">
        <button onClick={onDelete} className="flex items-center gap-1.5 text-xs font-medium text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors">
          <Trash2 size={13} /> 删除通知
        </button>
      </div>
    </>
  );
}

function MsgDetail({ msg, onDelete }: { msg: Message; onDelete: () => void }) {
  return (
    <>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center text-white font-bold text-lg shrink-0">
          {(msg.from_nickname || 'U').charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-base font-bold text-gray-900">{msg.title}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            来自 {msg.from_nickname || '未知'} · {dayjs(msg.created_at).format('YYYY-MM-DD HH:mm')}
          </p>
        </div>
      </div>
      <div className="flex-1">
        <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
          {msg.content}
        </div>
      </div>
      <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end">
        <button onClick={onDelete} className="flex items-center gap-1.5 text-xs font-medium text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors">
          <Trash2 size={13} /> 删除
        </button>
      </div>
    </>
  );
}
