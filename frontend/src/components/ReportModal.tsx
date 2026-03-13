import { useState } from 'react';
import api from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { Flag, X } from 'lucide-react';

interface ReportModalProps {
  targetType: 'post' | 'comment' | 'user';
  targetId: number;
  onClose: () => void;
}

const reasons = [
  '垃圾广告',
  '色情低俗',
  '辱骂攻击',
  '虚假信息',
  '侵权内容',
  '违法违规',
  '其他',
];

export default function ReportModal({ targetType, targetId, onClose }: ReportModalProps) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const typeLabels: Record<string, string> = { post: '帖子', comment: '评论', user: '用户' };

  const handleSubmit = async () => {
    if (!reason) { toast({ type: 'error', title: '请选择举报原因' }); return; }
    setLoading(true);
    try {
      await api.post('/audit/reports', { target_type: targetType, target_id: targetId, reason, description });
      toast({ type: 'success', title: '举报成功，我们会尽快处理' });
      onClose();
    } catch (e: any) {
      toast({ type: 'error', title: e.response?.data?.message || '举报失败' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center">
              <Flag size={16} className="text-red-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">举报{typeLabels[targetType]}</h3>
              <p className="text-[11px] text-gray-400">ID: {targetId}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
        </div>

        <p className="text-xs text-gray-500 mb-2">选择举报原因</p>
        <div className="flex flex-wrap gap-1.5 mb-4">
          {reasons.map(r => (
            <button key={r} onClick={() => setReason(r)}
              className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all border',
                reason === r ? 'border-red-300 bg-red-50 text-red-600' : 'border-gray-100 text-gray-500 hover:bg-gray-50'
              )}>{r}</button>
          ))}
        </div>

        <textarea value={description} onChange={e => setDescription(e.target.value)}
          placeholder="补充说明（选填）" rows={3}
          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-100 mb-4" />

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-500 hover:bg-gray-50 rounded-xl">取消</button>
          <button onClick={handleSubmit} disabled={!reason || loading}
            className="px-4 py-2 text-sm text-white bg-red-500 hover:bg-red-600 rounded-xl disabled:opacity-50 transition-colors">
            {loading ? '提交中...' : '提交举报'}
          </button>
        </div>
      </div>
    </div>
  );
}
