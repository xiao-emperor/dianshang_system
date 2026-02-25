import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { Order, PaginatedResponse } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useDebounce } from '@/hooks/useDebounce';
import { Search, Eye, Trash2, ChevronLeft, ChevronRight, X, Download, ShoppingCart } from 'lucide-react';

const statusMap: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'success' | 'warning' }> = {
  pending: { label: '待支付', variant: 'warning' },
  paid: { label: '已支付', variant: 'default' },
  shipped: { label: '已发货', variant: 'secondary' },
  delivered: { label: '已完成', variant: 'success' },
  cancelled: { label: '已取消', variant: 'destructive' },
};

export default function OrderList() {
  const [data, setData] = useState<PaginatedResponse<Order>>({ list: [], total: 0, page: 1, pageSize: 10 });
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Order | null>(null);
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const debouncedKeyword = useDebounce(keyword, 300);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/orders', { params: { page, pageSize: 10, keyword: debouncedKeyword, status } });
      setData(res.data);
    } catch {
      toast({ type: 'error', title: '加载订单列表失败' });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedKeyword, status]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);
  useEffect(() => { setPage(1); }, [debouncedKeyword, status]);

  const handleStatusChange = async (id: number, newStatus: string) => {
    await api.put(`/orders/${id}/status`, { status: newStatus });
    fetchOrders();
    if (detail?.id === id) {
      setDetail({ ...detail, status: newStatus });
    }
  };

  const handleDelete = async (order: Order) => {
    const ok = await confirm({ title: '删除订单', description: `确定删除订单 ${order.order_no} 吗？`, confirmText: '删除', variant: 'destructive' });
    if (!ok) return;
    try {
      await api.delete(`/orders/${order.id}`);
      toast({ type: 'success', title: '订单已删除' });
      fetchOrders();
    } catch {
      toast({ type: 'error', title: '删除失败' });
    }
  };

  const viewDetail = async (id: number) => {
    const res = await api.get(`/orders/${id}`);
    setDetail(res.data);
  };

  const totalPages = Math.ceil(data.total / 10);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">订单管理</h1>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))]" />
            <Input className="pl-9" placeholder="搜索订单号/用户名..." value={keyword} onChange={e => setKeyword(e.target.value)} />
          </div>
          <select
            className="h-9 rounded-md border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
            value={status}
            onChange={e => setStatus(e.target.value)}
          >
            <option value="">全部状态</option>
            {Object.entries(statusMap).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/50">
                <th className="text-left p-4 font-medium">订单号</th>
                <th className="text-left p-4 font-medium">用户</th>
                <th className="text-left p-4 font-medium">金额</th>
                <th className="text-left p-4 font-medium">状态</th>
                <th className="text-left p-4 font-medium">下单时间</th>
                <th className="text-left p-4 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading ? null : data.list.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-[hsl(var(--muted-foreground))]">暂无数据</td></tr>
              ) : (
                data.list.map(order => (
                  <tr key={order.id} className="border-b border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]/30">
                    <td className="p-4 font-mono text-xs">{order.order_no}</td>
                    <td className="p-4">{order.nickname || order.username}</td>
                    <td className="p-4 text-red-500 font-medium">¥{order.total_amount}</td>
                    <td className="p-4">
                      <Badge variant={statusMap[order.status]?.variant || 'secondary'}>
                        {statusMap[order.status]?.label || order.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-[hsl(var(--muted-foreground))]">{order.created_at}</td>
                    <td className="p-4">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => viewDetail(order.id)}><Eye size={16} /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(order)}><Trash2 size={16} className="text-red-500" /></Button>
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

      {/* Order Detail Modal */}
      {detail && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setDetail(null)}>
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">订单详情</h2>
              <Button variant="ghost" size="icon" onClick={() => setDetail(null)}><X size={20} /></Button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">订单号</span><span className="font-mono">{detail.order_no}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">用户</span><span>{detail.nickname || detail.username}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">金额</span><span className="text-red-500 font-medium">¥{detail.total_amount}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">地址</span><span>{detail.address}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">电话</span><span>{detail.phone}</span></div>
              <div className="flex justify-between items-center">
                <span className="text-[hsl(var(--muted-foreground))]">状态</span>
                <select
                  className="h-8 rounded-md border border-[hsl(var(--input))] bg-transparent px-2 text-sm"
                  value={detail.status}
                  onChange={e => handleStatusChange(detail.id, e.target.value)}
                >
                  {Object.entries(statusMap).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              {detail.items && detail.items.length > 0 && (
                <div className="pt-3 border-t border-[hsl(var(--border))]">
                  <p className="font-medium mb-2">订单商品</p>
                  {detail.items.map(item => (
                    <div key={item.id} className="flex justify-between py-1">
                      <span>{item.product_name} x{item.quantity}</span>
                      <span className="text-[hsl(var(--muted-foreground))]">¥{item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
