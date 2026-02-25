import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const routeNames: Record<string, string> = {
  dashboard: '仪表盘',
  products: '商品管理',
  orders: '订单管理',
  users: '用户管理',
  community: '社区',
  create: '发布',
  profile: '个人中心',
};

export default function Breadcrumb() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  if (segments.length <= 1) return null;

  return (
    <nav className="flex items-center gap-1.5 text-sm text-[hsl(var(--muted-foreground))] mb-4">
      <Link to="/" className="hover:text-[hsl(var(--foreground))] transition-colors">
        <Home size={14} />
      </Link>
      {segments.map((seg, i) => {
        const path = '/' + segments.slice(0, i + 1).join('/');
        const isLast = i === segments.length - 1;
        const label = routeNames[seg] || (seg.match(/^\d+$/) ? `#${seg}` : seg);
        return (
          <span key={path} className="flex items-center gap-1.5">
            <ChevronRight size={12} />
            {isLast ? (
              <span className="text-[hsl(var(--foreground))] font-medium">{label}</span>
            ) : (
              <Link to={path} className="hover:text-[hsl(var(--foreground))] transition-colors">{label}</Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
