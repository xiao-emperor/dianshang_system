import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { Product, PaginatedResponse } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useDebounce } from '@/hooks/useDebounce';
import { Plus, Search, Edit, Trash2, ChevronLeft, ChevronRight, Download, Package } from 'lucide-react';
import ProductForm from './ProductForm';

export default function ProductList() {
  const [data, setData] = useState<PaginatedResponse<Product>>({ list: [], total: 0, page: 1, pageSize: 10 });
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const debouncedKeyword = useDebounce(keyword, 300);
  const categories = ['电子产品', '服装', '食品', '图书', '家居'];

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', { params: { page, pageSize: 10, keyword: debouncedKeyword, category, status: statusFilter } });
      setData(res.data);
    } catch {
      toast({ type: 'error', title: '加载商品列表失败' });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedKeyword, category, statusFilter]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => { setPage(1); }, [debouncedKeyword, category, statusFilter]);

  const handleDelete = async (product: Product) => {
    const ok = await confirm({
      title: '删除商品',
      description: `确定要删除「${product.name}」吗？此操作不可撤销。`,
      confirmText: '删除',
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await api.delete(`/products/${product.id}`);
      toast({ type: 'success', title: '删除成功' });
      fetchProducts();
    } catch {
      toast({ type: 'error', title: '删除失败' });
    }
  };

  const handleExportCSV = () => {
    if (!data.list.length) return;
    const headers = ['ID', '名称', '分类', '价格', '库存', '状态'];
    const rows = data.list.map(p => [p.id, p.name, p.category, p.price, p.stock, p.status === 1 ? '上架' : '下架']);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `商品列表_${new Date().toLocaleDateString()}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast({ type: 'success', title: '导出成功' });
  };

  const handleFormClose = () => {
    setShowForm(false);
    setEditingProduct(null);
    fetchProducts();
  };

  const totalPages = Math.ceil(data.total / 10);

  if (showForm) {
    return <ProductForm product={editingProduct} onClose={handleFormClose} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">商品管理</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">管理所有商品信息</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={!data.list.length}>
            <Download size={14} className="mr-1" /> 导出
          </Button>
          <Button onClick={() => setShowForm(true)}>
            <Plus size={16} className="mr-1" /> 添加商品
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))]" />
            <Input className="pl-9" placeholder="搜索商品名称或描述..." value={keyword} onChange={e => setKeyword(e.target.value)} />
          </div>
          <select className="h-9 rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">全部分类</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="h-9 rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">全部状态</option>
            <option value="1">上架</option>
            <option value="0">下架</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : data.list.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <Package size={48} className="text-[hsl(var(--muted-foreground))]/30 mb-4" />
            <p className="text-[hsl(var(--muted-foreground))]">暂无商品数据</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowForm(true)}>
              <Plus size={14} className="mr-1" /> 添加第一件商品
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] bg-gray-50/80">
                    <th className="text-left p-4 font-medium text-[hsl(var(--muted-foreground))]">商品信息</th>
                    <th className="text-left p-4 font-medium text-[hsl(var(--muted-foreground))]">分类</th>
                    <th className="text-left p-4 font-medium text-[hsl(var(--muted-foreground))]">价格</th>
                    <th className="text-left p-4 font-medium text-[hsl(var(--muted-foreground))]">库存</th>
                    <th className="text-left p-4 font-medium text-[hsl(var(--muted-foreground))]">状态</th>
                    <th className="text-right p-4 font-medium text-[hsl(var(--muted-foreground))]">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {data.list.map(product => (
                    <tr key={product.id} className="border-b border-[hsl(var(--border))] hover:bg-gray-50/50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {product.image ? (
                            <img src={product.image} alt="" className="w-11 h-11 rounded-lg object-cover border border-[hsl(var(--border))]" />
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-gray-100 flex items-center justify-center">
                              <Package size={18} className="text-gray-400" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium">{product.name}</p>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">ID: {product.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4"><Badge variant="secondary">{product.category || '-'}</Badge></td>
                      <td className="p-4 font-semibold text-orange-600">¥{product.price.toLocaleString()}</td>
                      <td className="p-4">
                        <span className={product.stock < 20 ? 'text-red-500 font-medium' : ''}>{product.stock}</span>
                        {product.stock < 20 && <span className="text-xs text-red-400 ml-1">低库存</span>}
                      </td>
                      <td className="p-4">
                        <Badge variant={product.status === 1 ? 'success' : 'destructive'}>
                          {product.status === 1 ? '上架' : '下架'}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => { setEditingProduct(product); setShowForm(true); }} title="编辑">
                            <Edit size={15} />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(product)} title="删除">
                            <Trash2 size={15} className="text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between p-4 border-t border-[hsl(var(--border))] bg-gray-50/50">
              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                共 <span className="font-medium text-[hsl(var(--foreground))]">{data.total}</span> 条记录
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  <ChevronLeft size={16} /> 上一页
                </Button>
                <span className="text-sm px-2 font-medium">{page} / {totalPages || 1}</span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                  下一页 <ChevronRight size={16} />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
