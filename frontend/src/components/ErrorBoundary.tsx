import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props { children: ReactNode; }
interface State { hasError: boolean; error: Error | null; }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
            <AlertTriangle size={32} className="text-red-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">页面出错了</h2>
          <p className="text-[hsl(var(--muted-foreground))] text-sm mb-1">
            {this.state.error?.message || '发生了一个未知错误'}
          </p>
          <p className="text-[hsl(var(--muted-foreground))] text-xs mb-6">请刷新页面或联系管理员</p>
          <Button onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}>
            <RefreshCw size={16} className="mr-2" /> 刷新页面
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
