import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { LogIn, UserPlus, Eye, EyeOff } from 'lucide-react';

export default function Login() {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const body = isRegister ? { username, password, nickname } : { username, password };
      const res = await api.post(endpoint, body);
      setAuth(res.data.token, res.data.user);
      toast({ type: 'success', title: `欢迎回来，${res.data.user.nickname || res.data.user.username}` });
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl border border-[hsl(var(--border))] p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-2xl mx-auto mb-4 shadow-lg shadow-blue-500/25">
              EC
            </div>
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {isRegister ? '创建账号' : '欢迎回来'}
            </h1>
            <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
              {isRegister ? '注册新账号开始使用' : '登录到电商管理后台'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">用户名</label>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入用户名"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">密码</label>
              <div className="relative">
                <Input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  required
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]">
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {isRegister && (
              <div>
                <label className="block text-sm font-medium mb-1.5">昵称</label>
                <Input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="请输入昵称"
                />
              </div>
            )}
            <Button type="submit" className="w-full h-10" disabled={loading}>
              {loading ? '处理中...' : isRegister ? (<><UserPlus size={16} className="mr-1.5" /> 注册</>) : (<><LogIn size={16} className="mr-1.5" /> 登录</>)}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => { setIsRegister(!isRegister); setError(''); }}
              className="text-sm text-[hsl(var(--primary))] hover:underline"
            >
              {isRegister ? '已有账号？去登录' : '没有账号？去注册'}
            </button>
          </div>

          {!isRegister && (
            <div className="mt-4 p-3 rounded-lg bg-gray-50 border border-gray-100 text-xs text-[hsl(var(--muted-foreground))]">
              <p className="font-medium mb-2">快速登录：</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setUsername('admin'); setPassword('admin123'); }} className="flex-1 px-2 py-1.5 rounded-md border border-gray-200 hover:bg-white hover:border-blue-300 transition-colors text-center">
                  <span className="font-medium text-[hsl(var(--foreground))]">admin</span>
                  <span className="block text-[10px] text-[hsl(var(--muted-foreground))]">管理员</span>
                </button>
                <button type="button" onClick={() => { setUsername('editor'); setPassword('123456'); }} className="flex-1 px-2 py-1.5 rounded-md border border-gray-200 hover:bg-white hover:border-blue-300 transition-colors text-center">
                  <span className="font-medium text-[hsl(var(--foreground))]">editor</span>
                  <span className="block text-[10px] text-[hsl(var(--muted-foreground))]">编辑员</span>
                </button>
                <button type="button" onClick={() => { setUsername('user1'); setPassword('123456'); }} className="flex-1 px-2 py-1.5 rounded-md border border-gray-200 hover:bg-white hover:border-blue-300 transition-colors text-center">
                  <span className="font-medium text-[hsl(var(--foreground))]">user1</span>
                  <span className="block text-[10px] text-[hsl(var(--muted-foreground))]">普通用户</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
