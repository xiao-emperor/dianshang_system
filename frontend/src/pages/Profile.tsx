import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, User, Lock, Mail, Shield } from 'lucide-react';

export default function Profile() {
  const { user, setAuth, token } = useAuthStore();
  const { toast } = useToast();
  const [tab, setTab] = useState<'info' | 'password'>('info');
  const [form, setForm] = useState({ nickname: '', email: '', avatar: '' });
  const [pwdForm, setPwdForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({ nickname: user.nickname || '', email: user.email || '', avatar: user.avatar || '' });
    }
  }, [user]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload', fd);
      setForm({ ...form, avatar: res.data.url });
      toast({ type: 'success', title: '头像上传成功' });
    } catch {
      toast({ type: 'error', title: '上传失败' });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveInfo = async () => {
    setLoading(true);
    try {
      const res = await api.put('/auth/profile', form);
      if (token) setAuth(token, res.data.user);
      toast({ type: 'success', title: '个人信息已更新' });
    } catch (err: any) {
      toast({ type: 'error', title: err.response?.data?.message || '更新失败' });
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!pwdForm.oldPassword || !pwdForm.newPassword) {
      return toast({ type: 'warning', title: '请填写完整' });
    }
    if (pwdForm.newPassword.length < 4) {
      return toast({ type: 'warning', title: '新密码至少4位' });
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      return toast({ type: 'warning', title: '两次密码不一致' });
    }
    setLoading(true);
    try {
      await api.put('/auth/password', { oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword });
      toast({ type: 'success', title: '密码修改成功' });
      setPwdForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      toast({ type: 'error', title: err.response?.data?.message || '修改失败' });
    } finally {
      setLoading(false);
    }
  };

  const roleLabels: Record<string, string> = { admin: '管理员', editor: '编辑员', user: '普通用户' };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">个人中心</h1>

      {/* Profile Card */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-6">
        <div className="flex items-center gap-6">
          <div className="relative group">
            {form.avatar ? (
              <img src={form.avatar} alt="" className="w-20 h-20 rounded-full object-cover border-2 border-[hsl(var(--border))]" />
            ) : (
              <div className="w-20 h-20 rounded-full bg-[hsl(var(--primary))]/20 flex items-center justify-center text-[hsl(var(--primary))] text-2xl font-bold">
                {user?.nickname?.charAt(0) || 'U'}
              </div>
            )}
            <label className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity">
              <Upload size={20} className="text-white" />
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploading} />
            </label>
          </div>
          <div>
            <h2 className="text-xl font-bold">{user?.nickname || user?.username}</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">@{user?.username}</p>
            <div className="flex items-center gap-1 mt-1">
              <Shield size={14} className="text-[hsl(var(--primary))]" />
              <span className="text-xs text-[hsl(var(--primary))] font-medium">
                {roleLabels[user?.role || ''] || user?.role}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-[hsl(var(--muted))] p-1 rounded-lg w-fit">
        <button
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'info' ? 'bg-white shadow-sm' : 'hover:bg-white/50'}`}
          onClick={() => setTab('info')}
        >
          <User size={14} className="inline mr-1.5" /> 基本信息
        </button>
        <button
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'password' ? 'bg-white shadow-sm' : 'hover:bg-white/50'}`}
          onClick={() => setTab('password')}
        >
          <Lock size={14} className="inline mr-1.5" /> 修改密码
        </button>
      </div>

      {/* Tab Content */}
      {tab === 'info' ? (
        <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium mb-1.5">
              <User size={14} className="inline mr-1" /> 昵称
            </label>
            <Input value={form.nickname} onChange={e => setForm({ ...form, nickname: e.target.value })} placeholder="请输入昵称" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">
              <Mail size={14} className="inline mr-1" /> 邮箱
            </label>
            <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="请输入邮箱" />
          </div>
          <Button onClick={handleSaveInfo} disabled={loading}>{loading ? '保存中...' : '保存修改'}</Button>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium mb-1.5">当前密码</label>
            <Input type="password" value={pwdForm.oldPassword} onChange={e => setPwdForm({ ...pwdForm, oldPassword: e.target.value })} placeholder="请输入当前密码" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">新密码</label>
            <Input type="password" value={pwdForm.newPassword} onChange={e => setPwdForm({ ...pwdForm, newPassword: e.target.value })} placeholder="至少4位" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">确认新密码</label>
            <Input type="password" value={pwdForm.confirmPassword} onChange={e => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })} placeholder="再次输入新密码" />
          </div>
          <Button onClick={handleChangePassword} disabled={loading}>{loading ? '修改中...' : '修改密码'}</Button>
        </div>
      )}
    </div>
  );
}
