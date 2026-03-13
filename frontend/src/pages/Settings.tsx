import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  Settings as SettingsIcon, CreditCard, Mail, FileText, Cloud,
  Save, Eye, EyeOff, RefreshCw
} from 'lucide-react';

interface SettingItem {
  id: number;
  group_name: string;
  key: string;
  value: string;
  label: string;
  type: string;
  options: string;
  sort: number;
  description: string;
}

type TabKey = 'general' | 'payment' | 'email' | 'log' | 'oss';

const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'general', label: '基础设置', icon: <SettingsIcon size={16} /> },
  { key: 'payment', label: '支付配置', icon: <CreditCard size={16} /> },
  { key: 'email',   label: '邮件配置', icon: <Mail size={16} /> },
  { key: 'log',     label: '日志配置', icon: <FileText size={16} /> },
  { key: 'oss',     label: 'OSS存储',  icon: <Cloud size={16} /> },
];

export default function Settings() {
  const [tab, setTab] = useState<TabKey>('general');
  const [items, setItems] = useState<SettingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const { toast } = useToast();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/settings/${tab}`);
      const list: SettingItem[] = res.data.items || [];
      setItems(list);
      const formState: Record<string, string> = {};
      list.forEach(item => { formState[item.key] = item.value; });
      setForm(formState);
    } catch {
      toast({ type: 'error', title: '加载设置失败' });
    } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/settings/${tab}`, { settings: form });
      toast({ type: 'success', title: '保存成功' });
    } catch {
      toast({ type: 'error', title: '保存失败' });
    } finally { setSaving(false); }
  };

  const togglePassword = (key: string) => {
    setShowPasswords(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const parseOptions = (optStr: string): { value: string; label: string }[] => {
    if (!optStr) return [];
    return optStr.split(',').map(o => {
      const [value, label] = o.split(':');
      return { value, label: label || value };
    });
  };

  const renderField = (item: SettingItem) => {
    const val = form[item.key] ?? '';

    switch (item.type) {
      case 'switch':
        return (
          <button
            type="button"
            onClick={() => setForm(prev => ({ ...prev, [item.key]: val === 'true' ? 'false' : 'true' }))}
            className={cn(
              'relative w-11 h-6 rounded-full transition-colors duration-200',
              val === 'true' ? 'bg-emerald-500' : 'bg-gray-200'
            )}
          >
            <span className={cn(
              'absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200',
              val === 'true' && 'translate-x-5'
            )} />
          </button>
        );

      case 'select':
        return (
          <select
            value={val}
            onChange={e => setForm(prev => ({ ...prev, [item.key]: e.target.value }))}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
          >
            {parseOptions(item.options).map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        );

      case 'password':
        return (
          <div className="relative">
            <input
              type={showPasswords[item.key] ? 'text' : 'password'}
              value={val}
              onChange={e => setForm(prev => ({ ...prev, [item.key]: e.target.value }))}
              placeholder={`请输入${item.label}`}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 pr-10 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={() => togglePassword(item.key)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPasswords[item.key] ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        );

      case 'number':
        return (
          <input
            type="number"
            value={val}
            onChange={e => setForm(prev => ({ ...prev, [item.key]: e.target.value }))}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
          />
        );

      case 'textarea':
        return (
          <textarea
            value={val}
            onChange={e => setForm(prev => ({ ...prev, [item.key]: e.target.value }))}
            rows={4}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
          />
        );

      default:
        return (
          <input
            type="text"
            value={val}
            onChange={e => setForm(prev => ({ ...prev, [item.key]: e.target.value }))}
            placeholder={`请输入${item.label}`}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:border-emerald-400"
          />
        );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">系统设置</h1>
      </div>

      <div className="flex gap-6">
        {/* ── Left: Tab Nav ────────────────────────────────── */}
        <div className="w-[200px] shrink-0 space-y-1">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-left',
                tab === t.key
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-200/50'
                  : 'text-gray-500 hover:bg-gray-50'
              )}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* ── Right: Settings Form ─────────────────────────── */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {tabs.find(t => t.key === tab)?.label}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">修改后点击保存按钮生效</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={fetchSettings}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-500 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  <RefreshCw size={13} /> 重置
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-xl shadow-sm hover:shadow-md disabled:opacity-50 transition-all"
                >
                  <Save size={14} /> {saving ? '保存中...' : '保存设置'}
                </button>
              </div>
            </div>

            {/* Form Body */}
            <div className="p-6">
              {loading ? (
                <div className="space-y-6">
                  {[1,2,3,4].map(i => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-10 w-full rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : items.length === 0 ? (
                <div className="text-center text-gray-300 py-16">
                  <SettingsIcon size={48} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">暂无配置项</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {items.map(item => (
                    <div key={item.id} className={cn(
                      'grid gap-2',
                      item.type === 'switch' ? 'grid-cols-[1fr_auto] items-center' : ''
                    )}>
                      <div>
                        <label className="text-sm font-medium text-gray-700">{item.label}</label>
                        {item.description && (
                          <p className="text-[11px] text-gray-400 mt-0.5">{item.description}</p>
                        )}
                      </div>
                      {item.type === 'switch' ? (
                        renderField(item)
                      ) : (
                        <div className="mt-1">
                          {renderField(item)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
