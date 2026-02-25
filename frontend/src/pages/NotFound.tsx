import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8">
      <div className="text-8xl font-bold text-[hsl(var(--muted-foreground))]/20 select-none">404</div>
      <h2 className="text-xl font-bold mt-4 mb-2">页面未找到</h2>
      <p className="text-[hsl(var(--muted-foreground))] text-sm mb-6">您访问的页面不存在或已被移除</p>
      <div className="flex gap-3">
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} className="mr-1" /> 返回上一页
        </Button>
        <Button onClick={() => navigate('/')}>
          <Home size={16} className="mr-1" /> 回到首页
        </Button>
      </div>
    </div>
  );
}
