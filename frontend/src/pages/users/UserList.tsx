import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { User, PaginatedResponse } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useDebounce } from '@/hooks/useDebounce';
import { Search, Edit, Trash2, KeyRound, ChevronLeft, ChevronRight, X, Download } from 'lucide-react';

export default function UserList() {
  const [data, setData] = useState<PaginatedResponse<User>>({ list: [], total: 0, page: 1, pageSize: 10 });
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ nickname: '', email: '', role: '', status: 1 });
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const debouncedKeyword = useDebounce(keyword, 300);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', { params: { page, pageSize: 10, keyword: debouncedKeyword, role: roleFilter } });
      setData(res.data);
    } catch {
      toast({ type: 'error', title: '加载用户列表失败' });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedKeyword, roleFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useEffect(() => { setPage(1); }, [debouncedKeyword, roleFilter]);

  const handleDelete = async (user: User) => {
    const ok = await confirm({ title: '删除用户', description: `确定删除用户「${user.nickname || user.username}」吗？其所有数据将被清除。`, confirmText: '删除', variant: 'destructive' });
    if (!ok) return;
    try {
      await api.delete(`/users/${user.id}`);
      toast({ type: 'success', title: '用户已删除' });
      fetchUsers();
    } catch (err: any) {
      toast({ type: 'error', title: err.response?.data?.message || '删除失败' });
    }
  };

  const handleResetPassword = async (user: User) => {
    const ok = await confirm({ title: '重置密码', description: `确定将「${user.nickname}」的密码重置为 123456 吗？` });
    if (!ok) return;
    try {
      await api.put(`/users/${user.id}/reset-password`);
      toast({ type: 'success', title: '密码已重置为 123456' });
    } catch {
      toast({ type: 'error', title: '重置失败' });
    }
  };

  const handleEdit = (user: User) => {
    setEditUser(user);
    setEditForm({ nickname: user.nickname, email: user.email, role: user.role, status: user.status });
  };

  const handleSave = async () => {
    if (!editUser) return;
    try {
      await api.put(`/users/${editUser.id}`, editForm);
      toast({ type: 'success', title: '用户信息已更新' });
      setEditUser(null);
      fetchUsers();
    } catch (err: any) {
      toast({ type: 'error', title: err.response?.data?.message || '更新失败' });
    }
  };

  const totalPages = Math.ceil(data.total / 10);
  const roleLabels: Record<string, string> = { admin: '管理员', editor: '编辑员', user: '普通用户' };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">用户管理</h1>

      <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))]" />
            <Input className="pl-9" placeholder="搜索用户名/昵称/邮箱..." value={keyword} onChange={e => setKeyword(e.target.value)} />
          </div>
          <select
            className="h-9 rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="">全部角色</option>
            <option value="admin">管理员</option>
            <option value="editor">编辑员</option>
            <option value="user">普通用户</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/50">
                <th className="text-left p-4 font-medium">ID</th>
                <th className="text-left p-4 font-medium">用户名</th>
                <th className="text-left p-4 font-medium">昵称</th>
                <th className="text-left p-4 font-medium">邮箱</th>
                <th className="text-left p-4 font-medium">角色</th>
                <th className="text-left p-4 font-medium">状态</th>
                <th className="text-left p-4 font-medium">注册时间</th>
                <th className="text-left p-4 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading ? null : data.list.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-[hsl(var(--muted-foreground))]">暂无数据</td></tr>
              ) : (
                data.list.map(user => (
                  <tr key={user.id} className="border-b border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]/30">
                    <td className="p-4">{user.id}</td>
                    <td className="p-4 font-medium">{user.username}</td>
                    <td className="p-4">{user.nickname}</td>
                    <td className="p-4 text-[hsl(var(--muted-foreground))]">{user.email || '-'}</td>
                    <td className="p-4">
                      <Badge variant={user.role === 'admin' ? 'default' : user.role === 'editor' ? 'secondary' : 'outline'}>
                        {roleLabels[user.role] || user.role}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <Badge variant={user.status === 1 ? 'success' : 'destructive'}>
                        {user.status === 1 ? '正常' : '禁用'}
                      </Badge>
                    </td>
                    <td className="p-4 text-[hsl(var(--muted-foreground))]">{user.created_at}</td>
                    <td className="p-4">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(user)} title="编辑"><Edit size={16} /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleResetPassword(user)} title="重置密码"><KeyRound size={16} /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(user)} title="删除"><Trash2 size={16} className="text-red-500" /></Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-[hsl(var(--border))]">
            <span className="text-sm text-[hsl(var(--muted-foreground))]">共 {data.total} 条</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></Button>
              <span className="text-sm">{page} / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></Button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setEditUser(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">编辑用户</h2>
              <Button variant="ghost" size="icon" onClick={() => setEditUser(null)}><X size={20} /></Button>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">昵称</label>
              <Input value={editForm.nickname} onChange={e => setEditForm({ ...editForm, nickname: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">邮箱</label>
              <Input value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">角色</label>
              <select className="h-9 w-full rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm" value={editForm.role} onChange={e => setEditForm({ ...editForm, role: e.target.value })}>
                <option value="admin">管理员</option>
                <option value="editor">编辑员</option>
                <option value="user">普通用户</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">状态</label>
              <select className="h-9 w-full rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm" value={editForm.status} onChange={e => setEditForm({ ...editForm, status: Number(e.target.value) })}>
                <option value={1}>正常</option>
                <option value={0}>禁用</option>
              </select>
            </div>
            <div className="flex gap-3 pt-2">
              <Button onClick={handleSave}>保存</Button>
              <Button variant="outline" onClick={() => setEditUser(null)}>取消</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
