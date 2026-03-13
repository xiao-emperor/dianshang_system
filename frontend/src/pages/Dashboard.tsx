import { useEffect, useState } from 'react';
import ReactEChartsCore from 'echarts-for-react';
import api from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import {
  Users, Package, ShoppingCart, MessageSquare, DollarSign,
  TrendingUp, TrendingDown, ArrowRight, ArrowLeft,
  Repeat, Target, BarChart3, Activity, UserPlus
} from 'lucide-react';

const statusLabels: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'success' | 'warning' }> = {
  pending: { label: '待支付', variant: 'warning' },
  paid: { label: '已支付', variant: 'default' },
  shipped: { label: '已发货', variant: 'secondary' },
  delivered: { label: '已完成', variant: 'success' },
  cancelled: { label: '已取消', variant: 'destructive' },
};

// ── Stat Card ────────────────────────────────────────────────────────
function StatCard({ title, value, icon, iconBg, trend, trendUp = true }: {
  title: string; value: string | number;
  icon: React.ReactNode; iconBg: string;
  trend?: string; trendUp?: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl p-5 hover:shadow-lg hover:shadow-gray-100/80 transition-all duration-300 border border-gray-100 min-w-[180px] flex-1">
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg}`}>{icon}</div>
      </div>
      <div className="flex items-end gap-2">
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {trend && (
          <span className={`flex items-center text-[11px] font-semibold px-1.5 py-0.5 rounded-md mb-0.5 ${trendUp ? 'text-emerald-600 bg-emerald-50' : 'text-red-500 bg-red-50'}`}>
            {trendUp ? <TrendingUp size={10} className="mr-0.5" /> : <TrendingDown size={10} className="mr-0.5" />}{trend}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Metric Card (conversion / repurchase) ────────────────────────────
function MetricCard({ label, value, unit, icon, color }: {
  label: string; value: number; unit: string; icon: React.ReactNode; color: string;
}) {
  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>{icon}</div>
        <p className="text-sm font-medium text-gray-500">{label}</p>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}<span className="text-sm font-medium text-gray-400 ml-1">{unit}</span></p>
    </div>
  );
}

const weekDays = ['周日','周一','周二','周三','周四','周五','周六'];
const hours = Array.from({length:24},(_,i)=>`${i}:00`);

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    api.get('/dashboard/stats').then(res => setStats(res.data))
      .catch(() => toast({ type: 'error', title: '加载仪表盘数据失败' }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="space-y-6">
      <div className="flex gap-4">{[1,2,3,4,5].map(i=><Skeleton key={i} className="h-28 flex-1 rounded-2xl min-w-[180px]" />)}</div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6"><Skeleton className="lg:col-span-2 h-[400px] rounded-2xl" /><Skeleton className="h-[400px] rounded-2xl" /></div>
    </div>
  );
  if (!stats) return <div className="text-center text-gray-400 py-20">加载失败，请刷新重试</div>;

  // ── shared chart styles ───────────────────────────────────────────
  const axisStyle = { axisLine: { lineStyle: { color: '#e5e7eb' } }, axisLabel: { color: '#9ca3af', fontSize: 11 }, axisTick: { show: false } };
  const splitStyle = { splitLine: { lineStyle: { color: '#f3f4f6', type: 'dashed' as const } }, axisLabel: { color: '#9ca3af', fontSize: 11 }, axisLine: { show: false }, axisTick: { show: false } };
  const gridBase = { left: '3%', right: '4%', bottom: '12%', top: '10%', containLabel: true };

  // ── 1. Sales Trend (7 days) ───────────────────────────────────────
  const salesTrendOpt = {
    tooltip: { trigger: 'axis' as const, backgroundColor: '#fff', borderColor: '#e5e7eb', borderWidth: 1, textStyle: { color: '#374151', fontSize: 12 } },
    legend: { data: ['销售额','订单数'], bottom: 0, textStyle: { fontSize: 11, color: '#6b7280' } },
    grid: gridBase,
    xAxis: { type: 'category' as const, data: stats.recentDays.days, ...axisStyle },
    yAxis: [
      { type: 'value' as const, ...splitStyle, axisLabel: { ...splitStyle.axisLabel, formatter: (v:number) => v>=1000?`${(v/1000).toFixed(0)}k`:String(v) } },
      { type: 'value' as const, ...splitStyle, splitLine: { show: false } },
    ],
    series: [
      { name: '销售额', type: 'line', smooth: true, data: stats.recentDays.sales, symbol: 'circle', symbolSize: 6,
        itemStyle: { color: '#10b981' }, lineStyle: { width: 3 },
        areaStyle: { color: { type: 'linear', x:0,y:0,x2:0,y2:1, colorStops: [{offset:0,color:'rgba(16,185,129,0.2)'},{offset:1,color:'rgba(16,185,129,0)'}] } } },
      { name: '订单数', type: 'bar', yAxisIndex: 1, data: stats.recentDays.orders,
        itemStyle: { color: 'rgba(99,102,241,0.15)', borderRadius: [4,4,0,0] }, barMaxWidth: 18 },
    ]
  };

  // ── 2. User Growth (30 days) ──────────────────────────────────────
  const ug = stats.userGrowth || [];
  const userGrowthOpt = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['新增用户','累计用户'], bottom: 0, textStyle: { fontSize: 11, color: '#6b7280' } },
    grid: gridBase,
    xAxis: { type: 'category' as const, data: ug.map((u:any)=>u.date), ...axisStyle, axisLabel: { ...axisStyle.axisLabel, interval: 4 } },
    yAxis: [
      { type: 'value' as const, ...splitStyle },
      { type: 'value' as const, ...splitStyle, splitLine: { show: false } },
    ],
    series: [
      { name: '新增用户', type: 'bar', data: ug.map((u:any)=>u.newUsers),
        itemStyle: { color: { type:'linear',x:0,y:0,x2:0,y2:1, colorStops:[{offset:0,color:'#a78bfa'},{offset:1,color:'#7c3aed'}] }, borderRadius: [4,4,0,0] }, barMaxWidth: 12 },
      { name: '累计用户', type: 'line', yAxisIndex: 1, smooth: true, data: ug.map((u:any)=>u.cumulative),
        itemStyle: { color: '#f59e0b' }, lineStyle: { width: 2.5, type: 'dashed' as const }, symbol: 'none' },
    ]
  };

  // ── 3. Top 10 Sales Ranking (horizontal bar) ──────────────────────
  const tp = (stats.topProducts || []).slice(0,10).reverse();
  const top10Opt = {
    tooltip: { trigger: 'axis' as const, formatter: (p:any) => `${p[0].name}<br/>销售额: ¥${Number(p[0].value).toLocaleString()}` },
    grid: { left: '3%', right: '8%', bottom: '3%', top: '3%', containLabel: true },
    xAxis: { type: 'value' as const, ...splitStyle, axisLabel: { ...splitStyle.axisLabel, formatter: (v:number) => v>=10000?`${(v/10000).toFixed(0)}w`:v>=1000?`${(v/1000).toFixed(0)}k`:String(v) } },
    yAxis: { type: 'category' as const, data: tp.map((p:any)=>p.name), ...axisStyle,
      axisLabel: { ...axisStyle.axisLabel, width: 80, overflow: 'truncate' as const } },
    series: [{
      type: 'bar', data: tp.map((p:any)=>p.total_revenue), barMaxWidth: 16,
      itemStyle: { borderRadius: [0,6,6,0], color: (params:any) => {
        const colors = ['#10b981','#14b8a6','#06b6d4','#3b82f6','#6366f1','#8b5cf6','#a855f7','#d946ef','#ec4899','#f43f5e'];
        return colors[params.dataIndex % colors.length];
      }},
      label: { show: true, position: 'right' as const, fontSize: 10, color: '#6b7280', formatter: (p:any) => `¥${Number(p.value).toLocaleString()}` }
    }]
  };

  // ── 4. Category Sales Pie ─────────────────────────────────────────
  const cs = stats.categorySales || [];
  const catPieOpt = {
    tooltip: { trigger: 'item' as const, formatter: (p:any) => `${p.name}<br/>¥${Number(p.value).toLocaleString()} (${p.percent}%)` },
    legend: { bottom: 0, textStyle: { fontSize: 11, color: '#6b7280' } },
    color: ['#10b981','#3b82f6','#f59e0b','#ef4444','#8b5cf6','#ec4899','#06b6d4'],
    series: [{
      type: 'pie', radius: ['45%','72%'], center: ['50%','42%'], avoidLabelOverlap: false,
      label: { show: false }, emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold' } },
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 3 },
      data: cs.map((c:any) => ({ name: c.category, value: c.revenue }))
    }]
  };

  // ── 5. Monthly YoY comparison ─────────────────────────────────────
  const mo = stats.monthly || {};
  const monthlyCompOpt = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['今年营收','去年营收','环比增长%'], bottom: 0, textStyle: { fontSize: 11, color: '#6b7280' } },
    grid: gridBase,
    xAxis: { type: 'category' as const, data: mo.months || [], ...axisStyle },
    yAxis: [
      { type: 'value' as const, ...splitStyle, axisLabel: { ...splitStyle.axisLabel, formatter: (v:number) => v>=10000?`${(v/10000).toFixed(0)}w`:v>=1000?`${(v/1000).toFixed(0)}k`:String(v) } },
      { type: 'value' as const, ...splitStyle, splitLine: { show: false }, axisLabel: { ...splitStyle.axisLabel, formatter: (v:number) => `${v}%` } },
    ],
    series: [
      { name: '今年营收', type: 'bar', data: mo.revenue || [], barMaxWidth: 16,
        itemStyle: { color: { type:'linear',x:0,y:0,x2:0,y2:1, colorStops:[{offset:0,color:'#34d399'},{offset:1,color:'#10b981'}] }, borderRadius: [4,4,0,0] } },
      { name: '去年营收', type: 'bar', data: mo.prevRevenue || [], barMaxWidth: 16,
        itemStyle: { color: 'rgba(156,163,175,0.3)', borderRadius: [4,4,0,0] } },
      { name: '环比增长%', type: 'line', yAxisIndex: 1, smooth: true, data: mo.momRevenue || [],
        itemStyle: { color: '#f59e0b' }, lineStyle: { width: 2 }, symbol: 'circle', symbolSize: 5 },
    ]
  };

  // ── 6. Heatmap ────────────────────────────────────────────────────
  const hm = stats.heatmapData || [];
  const hmMax = Math.max(...hm.map((d:number[])=>d[2]), 1);
  const heatmapOpt = {
    tooltip: { formatter: (p:any) => `${weekDays[p.value[1]]} ${hours[p.value[0]]}<br/>订单数: ${p.value[2]}` },
    grid: { left: '10%', right: '8%', bottom: '12%', top: '5%' },
    xAxis: { type: 'category' as const, data: hours, ...axisStyle, axisLabel: { ...axisStyle.axisLabel, interval: 2 } },
    yAxis: { type: 'category' as const, data: weekDays, ...axisStyle },
    visualMap: { min: 0, max: hmMax, calculable: true, orient: 'horizontal' as const, left: 'center', bottom: 0,
      inRange: { color: ['#f0fdf4','#86efac','#22c55e','#15803d','#052e16'] },
      textStyle: { color: '#9ca3af', fontSize: 10 } },
    series: [{ type: 'heatmap', data: hm, label: { show: false },
      itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 3 },
      emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.15)' } } }]
  };

  // ── 7. Funnel ─────────────────────────────────────────────────────
  const fn = stats.funnel || [];
  const funnelOpt = {
    tooltip: { trigger: 'item' as const, formatter: (p:any) => `${p.name}: ${Number(p.value).toLocaleString()}` },
    color: ['#10b981','#14b8a6','#3b82f6','#6366f1','#8b5cf6'],
    series: [{
      type: 'funnel', left: '10%', right: '10%', top: '8%', bottom: '8%', width: '80%',
      min: 0, max: fn[0]?.value || 100, minSize: '15%', maxSize: '100%',
      sort: 'descending' as const, gap: 4,
      label: { show: true, position: 'inside' as const, fontSize: 12, color: '#fff',
        formatter: (p:any) => `${p.name}\n${Number(p.value).toLocaleString()}` },
      emphasis: { label: { fontSize: 14 } },
      itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
      data: fn,
    }]
  };

  // ── 8. Order Status Pie ───────────────────────────────────────────
  const orderPieOpt = {
    tooltip: { trigger: 'item' as const },
    legend: { bottom: 0, textStyle: { fontSize: 11, color: '#6b7280' } },
    color: ['#f59e0b','#3b82f6','#8b5cf6','#10b981','#ef4444'],
    series: [{
      type: 'pie', radius: ['45%','72%'], center: ['50%','42%'], avoidLabelOverlap: false,
      label: { show: false }, emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold' } },
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 3 },
      data: (stats.orderByStatus||[]).map((s:any) => ({ name: statusLabels[s.status]?.label || s.status, value: s.count }))
    }]
  };

  const conv = stats.conversion || {};

  return (
    <div className="space-y-6">
      {/* ── Stat Cards ─────────────────────────────────────── */}
      <div className="flex gap-4 overflow-x-auto pb-1 scrollbar-hide">
        <StatCard title="总营收" value={`¥${stats.totalRevenue.toLocaleString()}`} icon={<DollarSign size={18} className="text-emerald-600" />} iconBg="bg-emerald-50" trend="11%" trendUp />
        <StatCard title="总订单" value={stats.orderCount.toLocaleString()} icon={<ShoppingCart size={18} className="text-blue-600" />} iconBg="bg-blue-50" trend="8%" trendUp />
        <StatCard title="总用户" value={stats.userCount.toLocaleString()} icon={<Users size={18} className="text-purple-600" />} iconBg="bg-purple-50" trend="5%" trendUp />
        <StatCard title="总商品" value={stats.productCount.toLocaleString()} icon={<Package size={18} className="text-amber-600" />} iconBg="bg-amber-50" trend="3%" trendUp />
        <StatCard title="社区帖子" value={stats.postCount.toLocaleString()} icon={<MessageSquare size={18} className="text-rose-500" />} iconBg="bg-rose-50" trend="23%" trendUp />
      </div>

      {/* ── Conversion Metrics ─────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="用户转化率" value={conv.conversionRate || 0} unit="%" icon={<Target size={18} className="text-emerald-600" />} color="bg-emerald-50" />
        <MetricCard label="复购率" value={conv.repurchaseRate || 0} unit="%" icon={<Repeat size={18} className="text-blue-600" />} color="bg-blue-50" />
        <MetricCard label="客单价" value={conv.avgOrderValue || 0} unit="¥" icon={<BarChart3 size={18} className="text-purple-600" />} color="bg-purple-50" />
        <MetricCard label="人均订单" value={conv.avgOrdersPerUser || 0} unit="单" icon={<Activity size={18} className="text-amber-600" />} color="bg-amber-50" />
      </div>

      {/* ── Row: Sales Trend + User Growth ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-1">销售趋势</h3>
          <p className="text-xs text-gray-400 mb-4">近 7 天销售额与订单数</p>
          <ReactEChartsCore option={salesTrendOpt} style={{ height: 300 }} />
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-1">用户增长趋势</h3>
          <p className="text-xs text-gray-400 mb-4">近 30 天新增与累计用户</p>
          <ReactEChartsCore option={userGrowthOpt} style={{ height: 300 }} />
        </div>
      </div>

      {/* ── Row: Top 10 + Category Pie ────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-1">销售排行榜 Top 10</h3>
          <p className="text-xs text-gray-400 mb-4">按销售额排序</p>
          <ReactEChartsCore option={top10Opt} style={{ height: 380 }} />
        </div>
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-1">分类销售占比</h3>
          <p className="text-xs text-gray-400 mb-4">各品类营收贡献</p>
          <ReactEChartsCore option={catPieOpt} style={{ height: 380 }} />
        </div>
      </div>

      {/* ── Row: Monthly YoY + MoM ────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <h3 className="text-base font-bold text-gray-900 mb-1">月度同比 / 环比分析</h3>
        <p className="text-xs text-gray-400 mb-4">今年 vs 去年营收对比 + 环比增长率</p>
        <ReactEChartsCore option={monthlyCompOpt} style={{ height: 340 }} />
      </div>

      {/* ── Row: Heatmap + Funnel ─────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-1">订单时间热力图</h3>
          <p className="text-xs text-gray-400 mb-4">星期 × 小时 订单分布</p>
          <ReactEChartsCore option={heatmapOpt} style={{ height: 320 }} />
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-1">转化漏斗</h3>
          <p className="text-xs text-gray-400 mb-4">浏览 → 加购 → 下单 → 支付 → 收货</p>
          <ReactEChartsCore option={funnelOpt} style={{ height: 320 }} />
        </div>
      </div>

      {/* ── Row: Order Status + Recent Orders ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-4">订单状态分布</h3>
          <ReactEChartsCore option={orderPieOpt} style={{ height: 280 }} />
        </div>
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 flex items-center justify-between border-b border-gray-50">
            <h3 className="text-base font-bold text-gray-900">最新订单</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-gray-50">
                <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">订单号</th>
                <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">客户</th>
                <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase">状态</th>
                <th className="px-6 py-3 text-right text-[11px] font-semibold text-gray-400 uppercase">金额</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {(stats.recentOrders||[]).map((o:any,i:number) => (
                  <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-3 text-sm font-mono text-gray-600">{o.order_no}</td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-[9px] font-bold">{(o.nickname||'U')[0]}</div>
                        <span className="text-sm text-gray-900">{o.nickname||'—'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3"><Badge variant={statusLabels[o.status]?.variant||'secondary'}>{statusLabels[o.status]?.label||o.status}</Badge></td>
                    <td className="px-6 py-3 text-sm font-semibold text-gray-900 text-right">¥{Number(o.total_amount).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
