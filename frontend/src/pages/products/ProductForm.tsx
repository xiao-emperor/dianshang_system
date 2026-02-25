import { useState } from 'react';
import api from '@/lib/api';
import type { Product } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ArrowLeft, Upload } from 'lucide-react';

interface Props {
  product: Product | null;
  onClose: () => void;
}

export default function ProductForm({ product, onClose }: Props) {
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    price: product?.price || 0,
    stock: product?.stock || 0,
    category: product?.category || '',
    image: product?.image || '',
    status: product?.status ?? 1,
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const categories = ['电子产品', '服装', '食品', '图书', '家居'];

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/upload', formData);
      setForm({ ...form, image: res.data.url });
      toast({ type: 'success', title: '图片上传成功' });
    } catch {
      toast({ type: 'error', title: '上传失败' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return toast({ type: 'warning', title: '请输入商品名称' });
    setLoading(true);
    try {
      if (product) {
        await api.put(`/products/${product.id}`, form);
      } else {
        await api.post('/products', form);
      }
      toast({ type: 'success', title: product ? '商品更新成功' : '商品创建成功' });
      onClose();
    } catch (err: any) {
      toast({ type: 'error', title: err.response?.data?.message || '操作失败' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onClose}><ArrowLeft size={20} /></Button>
        <h1 className="text-2xl font-bold">{product ? '编辑商品' : '添加商品'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[hsl(var(--border))] p-6 max-w-2xl space-y-5">
        <div>
          <label className="block text-sm font-medium mb-1.5">商品名称 *</label>
          <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="请输入商品名称" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">商品描述</label>
          <textarea
            className="flex w-full rounded-md border border-[hsl(var(--input))] bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-[hsl(var(--muted-foreground))] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[hsl(var(--ring))] min-h-[100px]"
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            placeholder="请输入商品描述"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">价格 *</label>
            <Input type="number" step="0.01" value={form.price} onChange={e => setForm({ ...form, price: Number(e.target.value) })} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">库存</label>
            <Input type="number" value={form.stock} onChange={e => setForm({ ...form, stock: Number(e.target.value) })} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">分类</label>
            <select
              className="h-9 w-full rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
              value={form.category}
              onChange={e => setForm({ ...form, category: e.target.value })}
            >
              <option value="">请选择</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">状态</label>
            <select
              className="h-9 w-full rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
              value={form.status}
              onChange={e => setForm({ ...form, status: Number(e.target.value) })}
            >
              <option value={1}>上架</option>
              <option value={0}>下架</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">商品图片</label>
          <div className="flex items-center gap-4">
            {form.image ? (
              <img src={form.image} alt="" className="w-24 h-24 rounded-lg object-cover border" />
            ) : (
              <div className="w-24 h-24 rounded-lg border-2 border-dashed border-[hsl(var(--border))] flex items-center justify-center text-[hsl(var(--muted-foreground))]">
                <Upload size={24} />
              </div>
            )}
            <div>
              <label className="cursor-pointer">
                <Button type="button" variant="outline" size="sm" disabled={uploading} asChild>
                  <span>{uploading ? '上传中...' : '选择图片'}</span>
                </Button>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">支持 JPG、PNG、GIF，最大 5MB</p>
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <Button type="submit" disabled={loading}>{loading ? '保存中...' : '保存'}</Button>
          <Button type="button" variant="outline" onClick={onClose}>取消</Button>
        </div>
      </form>
    </div>
  );
}
