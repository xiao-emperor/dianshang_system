import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '@/lib/api';
import type { Post, Comment } from '@/types';
import { useAuthStore } from '@/store/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Heart, MessageCircle, Share2, Bookmark, Send, MoreHorizontal, Smile } from 'lucide-react';

const avatarColors = [
  'from-pink-400 to-rose-500', 'from-blue-400 to-indigo-500',
  'from-green-400 to-emerald-500', 'from-purple-400 to-violet-500',
  'from-amber-400 to-orange-500', 'from-cyan-400 to-teal-500',
];
function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const c = avatarColors[name.charCodeAt(0) % avatarColors.length];
  const s = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-12 h-12 text-base' }[size];
  return <div className={`${s} rounded-full bg-gradient-to-br ${c} flex items-center justify-center text-white font-bold shrink-0`}>{name.charAt(0)}</div>;
}

function timeAgo(dateStr: string) {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}天前`;
  return dateStr?.slice(0, 10) || '';
}

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuthStore();
  const [post, setPost] = useState<(Post & { comments: Comment[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const res = await api.get(`/posts/${id}`);
        setPost(res.data);
        if (token) {
          const likeRes = await api.get(`/posts/${id}/like-status`);
          setLiked(likeRes.data.liked);
        }
      } catch {
        toast({ type: 'error', title: '加载帖子失败' });
      } finally {
        setLoading(false);
      }
    };
    fetchPost();
  }, [id, token]);

  const handleLike = async () => {
    if (!token) { navigate('/login'); return; }
    try {
      const res = await api.post(`/posts/${id}/like`);
      setLiked(res.data.liked);
      if (post) {
        setPost({
          ...post,
          like_count: res.data.liked ? post.like_count + 1 : Math.max(0, post.like_count - 1),
        });
      }
    } catch {
      toast({ type: 'error', title: '操作失败' });
    }
  };

  const handleComment = async () => {
    if (!token) { navigate('/login'); return; }
    if (!comment.trim()) return;
    setSending(true);
    try {
      await api.post(`/posts/${id}/comments`, { content: comment });
      setComment('');
      const res = await api.get(`/posts/${id}`);
      setPost(res.data);
      toast({ type: 'success', title: '评论成功' });
    } catch {
      toast({ type: 'error', title: '评论失败' });
    } finally {
      setSending(false);
    }
  };

  const parseImages = (images: string): string[] => {
    try { return JSON.parse(images); } catch { return []; }
  };

  if (loading) return (
    <div className="max-w-2xl mx-auto space-y-4 py-4">
      <div className="flex items-center gap-3">
        <Skeleton className="w-10 h-10 rounded-full" />
        <div className="space-y-1.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-16" /></div>
      </div>
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-72 w-full rounded-2xl" />
      <div className="flex gap-6"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-16" /></div>
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
  if (!post) return <div className="text-center text-gray-400 py-20">帖子不存在或已被删除</div>;

  const images = parseImages(post.images);
  const authorName = post.nickname || post.username || 'U';

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Back Navigation */}
      <button onClick={() => navigate('/community')} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-colors py-1 -ml-1">
        <ArrowLeft size={18} />
        <span className="text-sm font-medium">返回动态</span>
      </button>

      {/* Post Card */}
      <article className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Author Header */}
        <div className="p-5 pb-3 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar name={authorName} size="lg" />
            <div>
              <p className="font-semibold text-gray-900">{authorName}</p>
              <p className="text-xs text-gray-400">{timeAgo(post.created_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="text-xs font-medium text-pink-500 bg-pink-50 hover:bg-pink-100 px-4 py-1.5 rounded-full transition-colors">
              关注
            </button>
            <button className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 transition-colors">
              <MoreHorizontal size={18} />
            </button>
          </div>
        </div>

        {/* Title & Content */}
        <div className="px-5 pb-4">
          <h1 className="text-lg font-bold text-gray-900 mb-2">{post.title}</h1>
          {post.content && (
            <p className="text-gray-600 leading-relaxed whitespace-pre-wrap">{post.content}</p>
          )}
        </div>

        {/* Images */}
        {images.length > 0 && (
          <div className={`px-5 pb-4 ${images.length === 1 ? '' : 'grid grid-cols-2 gap-1.5'}`}>
            {images.map((img, i) => (
              <div key={i} className={`bg-gray-100 overflow-hidden ${
                images.length === 1 ? 'rounded-2xl max-h-[500px]' : 'rounded-xl aspect-square'
              }`}>
                <img src={img} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {/* Engagement Stats */}
        <div className="px-5 py-2 text-xs text-gray-400 flex items-center gap-4">
          <span>{post.like_count} 人喜欢</span>
          <span>{post.comment_count} 条评论</span>
        </div>

        {/* Action Bar */}
        <div className="px-3 py-1.5 border-t border-gray-50 flex items-center">
          <button
            onClick={handleLike}
            className={`flex items-center gap-1.5 px-5 py-2 rounded-full text-sm transition-colors ${
              liked ? 'text-pink-500 bg-pink-50' : 'text-gray-500 hover:text-pink-500 hover:bg-pink-50'
            }`}
          >
            <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
            <span className="font-medium">喜欢</span>
          </button>
          <button className="flex items-center gap-1.5 px-5 py-2 rounded-full text-sm text-gray-500 hover:text-blue-500 hover:bg-blue-50 transition-colors">
            <MessageCircle size={18} />
            <span className="font-medium">评论</span>
          </button>
          <button className="flex items-center gap-1.5 px-5 py-2 rounded-full text-sm text-gray-500 hover:text-green-500 hover:bg-green-50 transition-colors">
            <Share2 size={18} />
            <span className="font-medium">分享</span>
          </button>
          <div className="flex-1" />
          <button className="p-2 rounded-full text-gray-400 hover:text-amber-500 hover:bg-amber-50 transition-colors">
            <Bookmark size={18} />
          </button>
        </div>
      </article>

      {/* Comment Input */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
        <div className="flex gap-3 items-center">
          <Avatar name={user?.nickname || user?.username || 'U'} size="sm" />
          <div className="flex-1 relative">
            <Input
              className="border-0 bg-gray-50 rounded-full px-4 pr-10 h-10 focus-visible:ring-1 focus-visible:ring-pink-300 placeholder:text-gray-400"
              placeholder={token ? '写下你的评论...' : '请先登录后评论'}
              value={comment}
              onChange={e => setComment(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleComment()}
              disabled={!token}
            />
            <button className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-amber-500">
              <Smile size={16} />
            </button>
          </div>
          <Button
            size="icon"
            className="rounded-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 h-9 w-9 shrink-0"
            onClick={handleComment}
            disabled={!token || sending || !comment.trim()}
          >
            <Send size={14} />
          </Button>
        </div>
      </div>

      {/* Comments List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-50">
          <h3 className="font-semibold text-sm text-gray-900">评论 ({post.comments?.length || 0})</h3>
        </div>
        {(!post.comments || post.comments.length === 0) ? (
          <div className="py-12 text-center">
            <MessageCircle size={32} className="text-gray-200 mx-auto mb-2" />
            <p className="text-sm text-gray-400">暂无评论，来说点什么吧</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {post.comments.map(c => {
              const cName = c.nickname || c.username || 'U';
              return (
                <div key={c.id} className="px-5 py-3.5 hover:bg-gray-50/50 transition-colors">
                  <div className="flex gap-3">
                    <Avatar name={cName} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-semibold text-gray-900">{cName}</span>
                        <span className="text-xs text-gray-400">{timeAgo(c.created_at)}</span>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed">{c.content}</p>
                      <div className="flex items-center gap-4 mt-1.5">
                        <button className="text-xs text-gray-400 hover:text-pink-500 transition-colors flex items-center gap-1">
                          <Heart size={13} /> 喜欢
                        </button>
                        <button className="text-xs text-gray-400 hover:text-blue-500 transition-colors">回复</button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
