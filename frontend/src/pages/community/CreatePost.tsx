import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { ArrowLeft, Upload, X, ImagePlus, Loader2, MapPin, Hash, Send } from 'lucide-react';

const avatarColors = [
  'from-pink-400 to-rose-500', 'from-blue-400 to-indigo-500',
  'from-green-400 to-emerald-500', 'from-purple-400 to-violet-500',
  'from-amber-400 to-orange-500', 'from-cyan-400 to-teal-500',
];

export default function CreatePost() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const authorName = user?.nickname || user?.username || 'U';
  const colorIdx = authorName.charCodeAt(0) % avatarColors.length;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (images.length + files.length > 9) {
      toast({ type: 'warning', title: '最多上传9张图片' });
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach(f => formData.append('files', f));
      const res = await api.post('/upload/multiple', formData);
      setImages([...images, ...res.data.urls]);
    } catch {
      toast({ type: 'error', title: '图片上传失败' });
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!title.trim()) { toast({ type: 'warning', title: '请输入标题' }); return; }
    setLoading(true);
    try {
      await api.post('/posts', { title, content, images });
      toast({ type: 'success', title: '发布成功！' });
      navigate('/community');
    } catch (err: any) {
      toast({ type: 'error', title: err.response?.data?.message || '发布失败' });
    } finally {
      setLoading(false);
    }
  };

  const charCount = content.length;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/community')} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-colors -ml-1">
          <ArrowLeft size={18} />
          <span className="text-sm font-medium">返回动态</span>
        </button>
        <Button
          onClick={handleSubmit}
          disabled={loading || !title.trim()}
          className="rounded-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 px-6 h-9 text-sm"
        >
          {loading ? <><Loader2 size={14} className="animate-spin mr-1.5" /> 发布中...</> : <><Send size={14} className="mr-1.5" /> 发布</>}
        </Button>
      </div>

      {/* Compose Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Author */}
        <div className="p-5 pb-3 flex items-center gap-3">
          <div className={`w-11 h-11 rounded-full bg-gradient-to-br ${avatarColors[colorIdx]} flex items-center justify-center text-white font-bold shrink-0`}>
            {authorName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-sm">{authorName}</p>
            <p className="text-xs text-gray-400">发布动态到社区</p>
          </div>
        </div>

        {/* Title Input */}
        <div className="px-5">
          <input
            type="text"
            className="w-full text-lg font-semibold text-gray-900 placeholder:text-gray-300 border-0 outline-none bg-transparent py-1"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="给帖子起个标题..."
            maxLength={100}
          />
        </div>

        {/* Content Textarea */}
        <div className="px-5 pb-2">
          <textarea
            className="w-full text-gray-600 placeholder:text-gray-300 border-0 outline-none bg-transparent resize-none min-h-[180px] text-sm leading-relaxed"
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="分享你的想法、经历或发现..."
          />
        </div>

        {/* Image Grid */}
        {(images.length > 0 || true) && (
          <div className="px-5 pb-4">
            <div className={`grid gap-2 ${
              images.length === 0 ? '' :
              images.length <= 3 ? 'grid-cols-3' :
              images.length <= 6 ? 'grid-cols-3' : 'grid-cols-3'
            }`}>
              {images.map((img, i) => (
                <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100 group">
                  <img src={img} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                  <button
                    onClick={() => removeImage(i)}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              {images.length < 9 && (
                <label className="aspect-square rounded-xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer hover:border-pink-300 hover:bg-pink-50/50 transition-colors group">
                  {uploading ? (
                    <Loader2 size={22} className="text-pink-400 animate-spin" />
                  ) : (
                    <>
                      <ImagePlus size={22} className="text-gray-300 group-hover:text-pink-400 transition-colors" />
                      <span className="text-xs text-gray-400 group-hover:text-pink-500 mt-1 transition-colors">添加图片</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleImageUpload}
                    disabled={uploading}
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {/* Bottom Toolbar */}
        <div className="px-5 py-3 border-t border-gray-50 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer">
              <ImagePlus size={16} /> 图片
              <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} disabled={uploading} />
            </label>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:bg-green-50 hover:text-green-600 transition-colors">
              <Hash size={16} /> 话题
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:bg-rose-50 hover:text-rose-600 transition-colors">
              <MapPin size={16} /> 位置
            </button>
          </div>
          <div className="flex items-center gap-3">
            {charCount > 0 && (
              <span className={`text-xs ${charCount > 2000 ? 'text-red-500' : 'text-gray-400'}`}>
                {charCount}/2000
              </span>
            )}
            {images.length > 0 && (
              <span className="text-xs text-gray-400">{images.length}/9 张图片</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
