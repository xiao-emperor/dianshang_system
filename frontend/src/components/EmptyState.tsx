import { cn } from '@/lib/utils';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export default function EmptyState({
  icon,
  title = '暂无数据',
  description = '当前没有可显示的内容',
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center py-20 px-6', className)}>
      <div className="w-16 h-16 rounded-2xl bg-gray-50 flex items-center justify-center mb-4">
        {icon || <Inbox size={28} className="text-gray-300" />}
      </div>
      <h3 className="text-base font-semibold text-gray-500 mb-1">{title}</h3>
      <p className="text-sm text-gray-400 text-center max-w-xs">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
