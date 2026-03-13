import { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import type { Post } from '@/types';
import { useAuthStore } from '@/store/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Heart, MessageCircle, Share2, Bookmark, Loader2,
  Image, Video, Smile, MapPin, Send, TrendingUp, Users, Flame,
  MoreHorizontal, PenSquare, Plus, Pin, Shield, Crown, Star, Flag
} from 'lucide-react';
import ReportModal from '@/components/ReportModal';

const communityRoleBadge: Record<string, { label: string; icon: React.ReactNode; cls: string } | null> = {
  admin:     { label: '管理员', icon: <Crown size={10} />, cls: 'bg-red-50 text-red-500 border-red-200' },
  moderator: { label: '版主',   icon: <Shield size={10} />, cls: 'bg-purple-50 text-purple-500 border-purple-200' },
  vip:       { label: 'VIP',    icon: <Star size={10} />,   cls: 'bg-amber-50 text-amber-600 border-amber-200' },
  member:    null,
  banned:    null,
};

// 模拟用户数据（左侧联系人 & 右侧推荐）
const onlineUsers = [
  { name: '小红薯', avatar: '', online: true },
  { name: '小明同学', avatar: '', online: true },
  { name: '美食达人', avatar: '', online: false },
  { name: '编辑员', avatar: '', online: true },
];

const suggestedUsers = [
  { name: '旅行博主', bio: '环球旅行 | 摄影爱好者', followers: 12800 },
  { name: '程序员阿杰', bio: '全栈开发 | 开源爱好者', followers: 8600 },
  { name: '美食猎人', bio: '探店达人 | 每天分享好吃的', followers: 23400 },
];

const trendingTopics = [
  { tag: '春日穿搭', posts: 2340 },
  { tag: '美食分享', posts: 1820 },
  { tag: '科技数码', posts: 1560 },
  { tag: '读书笔记', posts: 980 },
];

function timeAgo(dateStr: string) {
  const now = Date.now();
  const d = new Date(dateStr).getTime();
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}天前`;
  return dateStr?.slice(0, 10) || '';
}

const avatarColors = [
  'from-pink-400 to-rose-500',
  'from-blue-400 to-indigo-500',
  'from-green-400 to-emerald-500',
  'from-purple-400 to-violet-500',
  'from-amber-400 to-orange-500',
  'from-cyan-400 to-teal-500',
];

function Avatar({ name, size = 'md', className = '' }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const colorIdx = name.charCodeAt(0) % avatarColors.length;
  const sizeMap = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-12 h-12 text-base' };
  return (
    <div className={`${sizeMap[size]} rounded-full bg-gradient-to-br ${avatarColors[colorIdx]} flex items-center justify-center text-white font-bold shrink-0 ${className}`}>
      {name.charAt(0)}
    </div>
  );
}

export default function Feed() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState<number>(0);
  const [quickPost, setQuickPost] = useState('');
  const observerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { token, user } = useAuthStore();
  const { toast } = useToast();
  const [initialLoading, setInitialLoading] = useState(true);
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment'; id: number } | null>(null);

  const fetchPosts = useCallback(async (cursorVal: number) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await api.get('/posts', { params: { cursor: cursorVal, limit: 10 } });
      const { list, hasMore: more, nextCursor } = res.data;
      setPosts(prev => cursorVal === 0 ? list : [...prev, ...list]);
      setHasMore(more);
      setCursor(nextCursor || 0);
    } catch {
      toast({ type: 'error', title: '加载帖子失败' });
    } finally {
      setLoading(false);
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => { fetchPosts(0); }, []);

  useEffect(() => {
    if (!observerRef.current || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && cursor > 0) fetchPosts(cursor);
      },
      { threshold: 0.1 }
    );
    observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [hasMore, loading, cursor, fetchPosts]);

  const handleLike = async (postId: number) => {
    if (!token) { navigate('/login'); return; }
    try {
      const res = await api.post(`/posts/${postId}/like`);
      setPosts(prev => prev.map(p => p.id === postId
        ? { ...p, like_count: res.data.liked ? p.like_count + 1 : Math.max(0, p.like_count - 1) }
        : p
      ));
    } catch {}
  };

  const handleQuickPost = async () => {
    if (!token) { navigate('/login'); return; }
    if (!quickPost.trim()) return;
    try {
      await api.post('/posts', { title: quickPost.trim(), content: '', images: [] });
      toast({ type: 'success', title: '发布成功' });
      setQuickPost('');
      fetchPosts(0);
    } catch {
      toast({ type: 'error', title: '发布失败' });
    }
  };

  const parseImages = (images: string): string[] => {
    try { return JSON.parse(images); } catch { return []; }
  };

  return (
    <div className="flex gap-6 max-w-[1200px] mx-auto -mt-2">

      {/* ── Left Sidebar: Contacts ─────────────────────────── */}
      <aside className="hidden xl:block w-[220px] shrink-0 space-y-5 sticky top-6 self-start">
        {/* Quick Links */}
        <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-1">
          <Link to="/community" className="flex items-center gap-3 px-3 py-2 rounded-xl bg-gradient-to-r from-pink-50 to-rose-50 text-pink-600 font-medium text-sm">
            <Flame size={18} /> 动态
          </Link>
          <Link to="/community/create" className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-600 hover:bg-gray-50 transition-colors text-sm">
            <PenSquare size={18} /> 发帖
          </Link>
          <button className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-600 hover:bg-gray-50 transition-colors text-sm w-full text-left">
            <Bookmark size={18} /> 收藏
          </button>
          <button className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-600 hover:bg-gray-50 transition-colors text-sm w-full text-left">
            <Users size={18} /> 关注
          </button>
        </div>

        {/* Online Contacts */}
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">在线好友</h3>
          <div className="space-y-1">
            {onlineUsers.map((u, i) => (
              <div key={i} className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-gray-50 cursor-pointer transition-colors">
                <div className="relative">
                  <Avatar name={u.name} size="sm" />
                  {u.online && <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-400 border-2 border-white rounded-full" />}
                </div>
                <span className="text-sm text-gray-700 truncate">{u.name}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* ── Center Feed ────────────────────────────────────── */}
      <main className="flex-1 min-w-0 space-y-4">
        {/* Post Creation Card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-4 flex gap-3">
            <Avatar name={user?.nickname || user?.username || 'U'} />
            <div className="flex-1">
              <Input
                className="border-0 bg-gray-50 rounded-full px-4 h-10 focus-visible:ring-1 focus-visible:ring-pink-300 placeholder:text-gray-400"
                placeholder="分享你的想法..."
                value={quickPost}
                onChange={e => setQuickPost(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleQuickPost()}
              />
            </div>
            <Button
              size="icon"
              className="rounded-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 h-10 w-10 shrink-0"
              onClick={handleQuickPost}
              disabled={!quickPost.trim()}
            >
              <Send size={16} />
            </Button>
          </div>
          <div className="px-4 pb-3 flex items-center gap-1 border-t border-gray-50 pt-2">
            <button onClick={() => navigate('/community/create')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:bg-blue-50 hover:text-blue-600 transition-colors">
              <Image size={15} /> 图片
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:bg-green-50 hover:text-green-600 transition-colors">
              <Video size={15} /> 视频
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:bg-amber-50 hover:text-amber-600 transition-colors">
              <Smile size={15} /> 心情
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:bg-rose-50 hover:text-rose-600 transition-colors">
              <MapPin size={15} /> 位置
            </button>
          </div>
        </div>

        {/* Loading Skeletons */}
        {initialLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-2.5 w-16" />
                  </div>
                </div>
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-56 w-full rounded-xl" />
                <div className="flex gap-6">
                  <Skeleton className="h-4 w-14" />
                  <Skeleton className="h-4 w-14" />
                  <Skeleton className="h-4 w-14" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Post Cards */}
        {posts.map(post => {
          const images = parseImages(post.images);
          return (
            <article key={post.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
              {/* Header */}
              <div className="p-4 pb-2 flex items-start justify-between">
                <Link to={`/community/${post.id}`} className="flex items-center gap-3">
                  <Avatar name={post.nickname || post.username || 'U'} />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-gray-900">{post.nickname || post.username}</p>
                      {communityRoleBadge[(post as any).community_role] && (
                        <span className={`inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-medium border ${communityRoleBadge[(post as any).community_role]!.cls}`}>
                          {communityRoleBadge[(post as any).community_role]!.icon} {communityRoleBadge[(post as any).community_role]!.label}
                        </span>
                      )}
                      {(post as any).is_pinned ? <Pin size={12} className="text-amber-500" /> : null}
                    </div>
                    <p className="text-xs text-gray-400">{timeAgo(post.created_at)}</p>
                  </div>
                </Link>
                <button className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 transition-colors">
                  <MoreHorizontal size={18} />
                </button>
              </div>

              {/* Content */}
              <Link to={`/community/${post.id}`} className="block">
                <div className="px-4 pb-3">
                  <h3 className="font-semibold text-gray-900 mb-1">{post.title}</h3>
                  {post.content && (
                    <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">{post.content}</p>
                  )}
                </div>

                {/* Images */}
                {images.length > 0 && (
                  <div className={`px-4 pb-3 ${images.length === 1 ? '' : 'grid grid-cols-2 gap-1'}`}>
                    {images.slice(0, 4).map((img, i) => (
                      <div key={i} className={`bg-gray-100 overflow-hidden ${
                        images.length === 1 ? 'rounded-2xl max-h-[400px]' : 'rounded-xl aspect-square'
                      } ${images.length === 3 && i === 0 ? 'row-span-2 aspect-auto' : ''}`}>
                        <img src={img} alt="" className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                      </div>
                    ))}
                    {images.length > 4 && (
                      <div className="rounded-xl aspect-square bg-gray-900/60 flex items-center justify-center text-white text-xl font-bold">
                        +{images.length - 4}
                      </div>
                    )}
                  </div>
                )}
              </Link>

              {/* Action Bar */}
              <div className="px-4 py-2.5 border-t border-gray-50 flex items-center">
                <button
                  onClick={() => handleLike(post.id)}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm text-gray-500 hover:text-pink-500 hover:bg-pink-50 transition-colors"
                >
                  <Heart size={17} />
                  <span className="font-medium">{post.like_count || ''}</span>
                </button>
                <Link
                  to={`/community/${post.id}`}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm text-gray-500 hover:text-blue-500 hover:bg-blue-50 transition-colors"
                >
                  <MessageCircle size={17} />
                  <span className="font-medium">{post.comment_count || ''}</span>
                </Link>
                <button className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm text-gray-500 hover:text-green-500 hover:bg-green-50 transition-colors">
                  <Share2 size={17} />
                </button>
                <div className="flex-1" />
                {token && (
                  <button onClick={() => setReportTarget({ type: 'post', id: post.id })} className="p-1.5 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors" title="举报">
                    <Flag size={15} />
                  </button>
                )}
                <button className="p-1.5 rounded-full text-gray-400 hover:text-amber-500 hover:bg-amber-50 transition-colors">
                  <Bookmark size={17} />
                </button>
              </div>
            </article>
          );
        })}

        {/* Infinite scroll sentinel */}
        <div ref={observerRef} className="flex justify-center py-6">
          {loading && !initialLoading && <Loader2 size={24} className="animate-spin text-pink-400" />}
          {!hasMore && posts.length > 0 && (
            <p className="text-sm text-gray-400">— 已经到底了 —</p>
          )}
          {!loading && !initialLoading && posts.length === 0 && (
            <div className="flex flex-col items-center py-16">
              <PenSquare size={48} className="text-gray-200 mb-4" />
              <p className="text-gray-400 mb-3">还没有人发帖</p>
              <Button className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600" onClick={() => navigate('/community/create')}>
                <Plus size={16} className="mr-1" /> 发布第一篇
              </Button>
            </div>
          )}
        </div>
      </main>

      {/* ── Right Sidebar ──────────────────────────────────── */}
      <aside className="hidden lg:block w-[260px] shrink-0 space-y-5 sticky top-6 self-start">
        {/* You Might Like */}
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <h3 className="font-semibold text-sm text-gray-900 mb-3">推荐关注</h3>
          <div className="space-y-3">
            {suggestedUsers.map((u, i) => (
              <div key={i} className="flex items-center gap-3">
                <Avatar name={u.name} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{u.name}</p>
                  <p className="text-xs text-gray-400 truncate">{u.bio}</p>
                </div>
                <button className="text-xs font-medium text-pink-500 bg-pink-50 hover:bg-pink-100 px-3 py-1 rounded-full transition-colors shrink-0">
                  关注
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Trending Topics */}
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <h3 className="font-semibold text-sm text-gray-900 mb-3 flex items-center gap-1.5">
            <TrendingUp size={16} className="text-pink-500" /> 热门话题
          </h3>
          <div className="space-y-2">
            {trendingTopics.map((t, i) => (
              <div key={i} className="flex items-center justify-between px-2 py-2 rounded-xl hover:bg-gray-50 cursor-pointer transition-colors">
                <div>
                  <p className="text-sm font-medium text-gray-700">#{t.tag}</p>
                  <p className="text-xs text-gray-400">{t.posts.toLocaleString()} 篇帖子</p>
                </div>
                <span className="text-xs font-bold text-gray-300">#{i + 1}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-gray-400 px-2 space-y-1">
          <p>关于 · 隐私 · 条款 · 广告 · 帮助</p>
          <p>© 2024 EC Community</p>
        </div>
      </aside>

      {/* Report Modal */}
      {reportTarget && (
        <ReportModal targetType={reportTarget.type} targetId={reportTarget.id} onClose={() => setReportTarget(null)} />
      )}
    </div>
  );
}
