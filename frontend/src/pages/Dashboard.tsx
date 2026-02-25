import { useEffect, useState } from 'react';
import ReactEChartsCore from 'echarts-for-react';
import api from '@/lib/api';
import type { DashboardStats } from '@/types';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import {
  Users, Package, ShoppingCart, MessageSquare, DollarSign,
  TrendingUp, TrendingDown, ArrowUpRight, ArrowRight, ArrowLeft,
  Target, ChevronDown
} from 'lucide-react';

const statusLabels: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'success' | 'warning' }> = {
  pending: { label: '待支付', variant: 'warning' },
  paid: { label: '已支付', variant: 'default' },
  shipped: { label: '已发货', variant: 'secondary' },
  delivered: { label: '已完成', variant: 'success' },
  cancelled: { label: '已取消', variant: 'destructive' },
};

// ── Stat Card (matches screenshot style) ──────────────────────────────
function StatCard({ title, subtitle, value, icon, iconBg, trend, trendUp = true }: {
  title: string; subtitle: string; value: string | number;
  icon: React.ReactNode; iconBg: string;
  trend?: string; trendUp?: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl p-5 hover:shadow-lg hover:shadow-gray-100/80 transition-all duration-300 border border-gray-100 min-w-[200px]">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">{subtitle}</p>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconBg}`}>
          {icon}
        </div>
      </div>
      <div className="flex items-end gap-3">
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {trend && (
          <span className={`flex items-center text-xs font-semibold px-1.5 py-0.5 rounded-md mb-1 ${
            trendUp ? 'text-emerald-600 bg-emerald-50' : 'text-red-500 bg-red-50'
          }`}>
            {trendUp ? <TrendingUp size={11} className="mr-0.5" /> : <TrendingDown size={11} className="mr-0.5" />}
            {trend}
          </span>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    api.get('/dashboard/stats').then(res => {
      setStats(res.data);
    }).catch(() => {
      toast({ type: 'error', title: '加载仪表盘数据失败' });
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="space-y-6">
      <Skeleton className="h-7 w-24" />
      <div className="flex gap-4 overflow-hidden">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="bg-white rounded-2xl p-5 min-w-[200px] flex-1 space-y-3 border border-gray-100">
            <div className="flex justify-between"><Skeleton className="h-4 w-20" /><Skeleton className="w-10 h-10 rounded-xl" /></div>
            <Skeleton className="h-7 w-28" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Skeleton className="lg:col-span-2 h-[420px] rounded-2xl" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    </div>
  );
  if (!stats) return <div className="text-center text-gray-400 py-20">加载失败，请刷新重试</div>;

  // ── Chart: Sales Analytics (matches screenshot area chart) ──────────
  const salesAnalyticOption = {
    tooltip: {
      trigger: 'axis' as const,
      backgroundColor: '#fff',
      borderColor: '#e5e7eb',
      borderWidth: 1,
      textStyle: { color: '#374151', fontSize: 12 },
      axisPointer: { type: 'cross' as const, crossStyle: { color: '#d1d5db' } }
    },
    grid: { left: '2%', right: '3%', bottom: '8%', top: '10%', containLabel: true },
    xAxis: {
      type: 'category' as const,
      data: stats.recentDays.days,
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#9ca3af', fontSize: 11 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value' as const,
      splitLine: { lineStyle: { color: '#f3f4f6', type: 'dashed' as const } },
      axisLabel: { color: '#9ca3af', fontSize: 11, formatter: (v: number) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    series: [{
      type: 'line',
      smooth: true,
      data: stats.recentDays.sales,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { color: '#10b981', borderWidth: 2, borderColor: '#fff' },
      lineStyle: { width: 3, color: '#10b981' },
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(16,185,129,0.25)' },
            { offset: 0.5, color: 'rgba(16,185,129,0.08)' },
            { offset: 1, color: 'rgba(16,185,129,0)' }
          ]
        }
      },
    }]
  };

  // ── Chart: Order Status Pie ─────────────────────────────────────────
  const orderPieOption = {
    tooltip: { trigger: 'item' as const },
    legend: { bottom: '0%', textStyle: { fontSize: 11, color: '#6b7280' } },
    color: ['#f59e0b', '#3b82f6', '#8b5cf6', '#10b981', '#ef4444'],
    series: [{
      type: 'pie', radius: ['50%', '75%'], avoidLabelOverlap: false, center: ['50%', '42%'],
      label: { show: false },
      emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold' } },
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 3 },
      data: stats.orderByStatus.map(s => ({
        name: statusLabels[s.status]?.label || s.status,
        value: s.count
      }))
    }]
  };

  // ── Chart: Monthly ──────────────────────────────────────────────────
  const monthlyOption = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['月营收', '月订单'], bottom: 0, textStyle: { fontSize: 11, color: '#6b7280' } },
    grid: { left: '3%', right: '4%', bottom: '14%', top: '10%', containLabel: true },
    xAxis: {
      type: 'category' as const, data: stats.monthly.months,
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#9ca3af', fontSize: 11 }, axisTick: { show: false }
    },
    yAxis: [
      { type: 'value' as const, splitLine: { lineStyle: { color: '#f3f4f6', type: 'dashed' as const } }, axisLabel: { color: '#9ca3af', fontSize: 11 }, axisLine: { show: false } },
      { type: 'value' as const, splitLine: { show: false }, axisLabel: { color: '#9ca3af', fontSize: 11 }, axisLine: { show: false } }
    ],
    series: [
      {
        name: '月营收', type: 'bar', data: stats.monthly.revenue,
        itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#34d399' }, { offset: 1, color: '#10b981' }] }, borderRadius: [6, 6, 0, 0] },
        barMaxWidth: 20,
      },
      {
        name: '月订单', type: 'line', yAxisIndex: 1, smooth: true, data: stats.monthly.orders,
        itemStyle: { color: '#f59e0b' }, lineStyle: { width: 2.5 }, symbol: 'circle', symbolSize: 5
      }
    ]
  };

  // Income / Expenses / Balance
  const income = stats.totalRevenue;
  const expenses = Math.round(income * 0.48);
  const balance = income + Math.round(income * 0.3);

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Overview</h1>
      </div>

      {/* ── Stat Cards (horizontal scroll on small screens) ──── */}
      <div className="flex gap-4 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
        <StatCard
          title="Total Revenue" subtitle="Last 30 days"
          value={`¥${stats.totalRevenue.toLocaleString()}`}
          icon={<DollarSign size={20} className="text-emerald-600" />} iconBg="bg-emerald-50"
          trend="11%" trendUp
        />
        <StatCard
          title="Total Order" subtitle="Last 30 days"
          value={stats.orderCount.toLocaleString()}
          icon={<ShoppingCart size={20} className="text-blue-600" />} iconBg="bg-blue-50"
          trend="11%" trendUp
        />
        <StatCard
          title="Total Customer" subtitle="Last 30 days"
          value={stats.userCount.toLocaleString()}
          icon={<Users size={20} className="text-purple-600" />} iconBg="bg-purple-50"
          trend="17%" trendUp={false}
        />
        <StatCard
          title="Total Products" subtitle="Last 30 days"
          value={stats.productCount.toLocaleString()}
          icon={<Package size={20} className="text-amber-600" />} iconBg="bg-amber-50"
          trend="5%" trendUp
        />
        <StatCard
          title="Community" subtitle="Total posts"
          value={stats.postCount.toLocaleString()}
          icon={<MessageSquare size={20} className="text-rose-500" />} iconBg="bg-rose-50"
          trend="23%" trendUp
        />
      </div>

      {/* ── Sales Analytics + Sales Target ──────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Analytics */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-bold text-gray-900">Sales Analytic</h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">Sort by</span>
              <button className="flex items-center gap-1.5 text-xs font-medium text-gray-700 bg-gray-50 border border-gray-100 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                <span>Last 7 days</span>
                <ChevronDown size={13} />
              </button>
            </div>
          </div>

          {/* Summary stats row */}
          <div className="flex gap-8 mb-4">
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Income</p>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-900">¥{income.toLocaleString()}</span>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                  <TrendingUp size={10} /> +0.05%
                </span>
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Expenses</p>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-900">¥{expenses.toLocaleString()}</span>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                  <TrendingUp size={10} /> +0.03%
                </span>
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Balance</p>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-900">¥{balance.toLocaleString()}</span>
                <span className="text-[10px] font-semibold text-red-500 bg-red-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                  <TrendingDown size={10} /> -0.05%
                </span>
              </div>
            </div>
          </div>

          <ReactEChartsCore option={salesAnalyticOption} style={{ height: 280 }} />
        </div>

        {/* Sales Target */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6 flex flex-col">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Sales Target</h3>

          {/* Daily Target */}
          <div className="flex-1 flex flex-col justify-center space-y-8">
            <div className="flex items-center gap-4">
              <div className="w-3 h-3 rounded-full bg-gray-300" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 mb-1">Daily Target</p>
                <div className="flex items-center gap-2">
                  <TrendingDown size={16} className="text-red-500" />
                  <span className="text-2xl font-bold text-gray-900">650</span>
                </div>
              </div>
            </div>

            {/* Monthly Target */}
            <div className="flex items-center gap-4">
              <div className="w-3 h-3 rounded-full bg-emerald-400" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 mb-1">Monthly Target</p>
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-emerald-500" />
                  <span className="text-2xl font-bold text-gray-900">¥{Math.round(stats.totalRevenue * 0.8).toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Progress */}
            <div>
              <div className="flex justify-between text-xs text-gray-400 mb-2">
                <span>Target Progress</span>
                <span className="font-medium text-emerald-600">72%</span>
              </div>
              <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full" style={{ width: '72%' }} />
              </div>
            </div>
          </div>

          {/* Order Pie */}
          <div className="mt-4 pt-4 border-t border-gray-50">
            <p className="text-xs font-medium text-gray-500 mb-2">Order Status</p>
            <ReactEChartsCore option={orderPieOption} style={{ height: 180 }} />
          </div>
        </div>
      </div>

      {/* ── Top Selling Products ────────────────────────────── */}
      {stats.topProducts && stats.topProducts.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-bold text-gray-900">Top Selling Products</h3>
            <div className="flex items-center gap-2">
              <button className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-400 hover:bg-gray-50 transition-colors">
                <ArrowLeft size={14} />
              </button>
              <button className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-400 hover:bg-gray-50 transition-colors">
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
            {stats.topProducts.map((p: any, i: number) => (
              <div key={i} className="min-w-[160px] flex-shrink-0">
                <div className="aspect-square bg-gray-50 rounded-2xl flex items-center justify-center mb-3 border border-gray-100 overflow-hidden group">
                  <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-emerald-100 to-teal-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Package size={28} className="text-emerald-500" />
                  </div>
                </div>
                <p className="text-sm font-semibold text-gray-900 truncate">{p.name}</p>
                <p className="text-xs text-gray-400">{p.total_sold} Pcs</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Charts Row: Category + Monthly ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Bar */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-4">Product Categories</h3>
          <ReactEChartsCore option={{
            tooltip: { trigger: 'axis' as const },
            grid: { left: '3%', right: '4%', bottom: '3%', top: '8%', containLabel: true },
            xAxis: {
              type: 'category' as const, data: stats.productByCategory.map((c: any) => c.category),
              axisLine: { lineStyle: { color: '#e5e7eb' } }, axisLabel: { color: '#9ca3af', fontSize: 11 }, axisTick: { show: false }
            },
            yAxis: { type: 'value' as const, splitLine: { lineStyle: { color: '#f3f4f6', type: 'dashed' } }, axisLabel: { color: '#9ca3af', fontSize: 11 }, axisLine: { show: false } },
            series: [{
              type: 'bar', data: stats.productByCategory.map((c: any) => c.count),
              itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#34d399' }, { offset: 1, color: '#10b981' }] }, borderRadius: [8, 8, 0, 0] },
              barMaxWidth: 36,
            }]
          }} style={{ height: 280 }} />
        </div>

        {/* Monthly Revenue + Orders */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-4">Monthly Revenue & Orders</h3>
          <ReactEChartsCore option={monthlyOption} style={{ height: 280 }} />
        </div>
      </div>

      {/* ── Recent Orders ──────────────────────────────────── */}
      {stats.recentOrders && stats.recentOrders.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 flex items-center justify-between border-b border-gray-50">
            <h3 className="text-base font-bold text-gray-900">Recent Orders</h3>
            <button className="text-xs font-medium text-emerald-600 hover:text-emerald-700 transition-colors">
              View All →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-50">
                  <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Order No.</th>
                  <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Customer</th>
                  <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-right text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {stats.recentOrders.map((o: any, i: number) => (
                  <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-3.5 text-sm font-mono text-gray-600">{o.order_no}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                          {(o.nickname || 'U').charAt(0)}
                        </div>
                        <span className="text-sm font-medium text-gray-900">{o.nickname || '—'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-sm text-gray-500">{o.created_at?.slice(0, 10)}</td>
                    <td className="px-6 py-3.5">
                      <Badge variant={statusLabels[o.status]?.variant || 'secondary'}>
                        {statusLabels[o.status]?.label || o.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-sm font-semibold text-gray-900 text-right">¥{Number(o.total_amount).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
