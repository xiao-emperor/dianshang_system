import { useState, createContext, useContext, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

interface ConfirmOptions {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'default' | 'destructive';
}

interface ConfirmContextType {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | null>(null);

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{
    open: boolean;
    options: ConfirmOptions;
    resolve: ((value: boolean) => void) | null;
  }>({ open: false, options: { title: '' }, resolve: null });

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setState({ open: true, options, resolve });
    });
  }, []);

  const handleClose = (result: boolean) => {
    state.resolve?.(result);
    setState({ open: false, options: { title: '' }, resolve: null });
  };

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {state.open && (
        <div className="fixed inset-0 bg-black/50 z-[90] flex items-center justify-center p-4" onClick={() => handleClose(false)}>
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            <div className="flex items-start gap-4">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                state.options.variant === 'destructive' ? 'bg-red-100' : 'bg-yellow-100'
              }`}>
                <AlertTriangle size={20} className={
                  state.options.variant === 'destructive' ? 'text-red-600' : 'text-yellow-600'
                } />
              </div>
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))]">{state.options.title}</h3>
                {state.options.description && (
                  <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">{state.options.description}</p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <Button variant="outline" size="sm" onClick={() => handleClose(false)}>
                {state.options.cancelText || '取消'}
              </Button>
              <Button
                variant={state.options.variant === 'destructive' ? 'destructive' : 'default'}
                size="sm"
                onClick={() => handleClose(true)}
              >
                {state.options.confirmText || '确定'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
