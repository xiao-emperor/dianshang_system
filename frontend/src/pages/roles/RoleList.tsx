import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissionStore } from '@/store/permission';
import { cn } from '@/lib/utils';
import {
  Shield, Plus, Pencil, Trash2, Check, X, ChevronDown, ChevronRight,
  Users, ShoppingCart, Package, LayoutDashboard, MessageSquare, Bell
} from 'lucide-react';

interface Role {
  id: number; name: string; label: string; description: string;
  is_system: number; permission_count: number;
}
interface Permission {
  id: number; name: string; label: string; type: string;
  module: string; parent_id: number | null; path: string; icon: string; sort: number;
}

export default function RoleList() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [allPerms, setAllPerms] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [rolePerms, setRolePerms] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const { hasButton } = usePermissionStore();

  // Create/Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editRole, setEditRole] = useState<Role | null>(null);
  const [formName, setFormName] = useState('');
  const [formLabel, setFormLabel] = useState('');
  const [formDesc, setFormDesc] = useState('');

  const fetchRoles = useCallback(async () => {
    try {
      const res = await api.get('/roles');
      setRoles(res.data.list);
    } catch { toast({ type: 'error', title: '加载角色失败' }); }
  }, []);

  const fetchPerms = useCallback(async () => {
    try {
      const res = await api.get('/roles/permissions/all');
      setAllPerms(res.data.list);
    } catch {}
  }, []);

  useEffect(() => {
    Promise.all([fetchRoles(), fetchPerms()]).finally(() => setLoading(false));
  }, []);

  const selectRole = async (role: Role) => {
    setSelectedRole(role);
    try {
      const res = await api.get(`/roles/${role.id}`);
      setRolePerms(res.data.permissions.map((p: Permission) => p.id));
    } catch { toast({ type: 'error', title: '加载权限失败' }); }
  };

  const togglePerm = (permId: number) => {
    setRolePerms(prev => prev.includes(permId) ? prev.filter(id => id !== permId) : [...prev, permId]);
  };

  const toggleMenuAndChildren = (menuPerm: Permission) => {
    const children = allPerms.filter(p => p.parent_id === menuPerm.id);
    const allIds = [menuPerm.id, ...children.map(c => c.id)];
    const allChecked = allIds.every(id => rolePerms.includes(id));
    if (allChecked) {
      setRolePerms(prev => prev.filter(id => !allIds.includes(id)));
    } else {
      setRolePerms(prev => [...new Set([...prev, ...allIds])]);
    }
  };

  const savePermissions = async () => {
    if (!selectedRole) return;
    setSaving(true);
    try {
      await api.put(`/roles/${selectedRole.id}/permissions`, { permission_ids: rolePerms });
      toast({ type: 'success', title: '权限保存成功' });
      fetchRoles();
    } catch { toast({ type: 'error', title: '保存失败' }); }
    finally { setSaving(false); }
  };

  const handleCreate = () => {
    setEditRole(null);
    setFormName(''); setFormLabel(''); setFormDesc('');
    setShowModal(true);
  };

  const handleEdit = (role: Role) => {
    setEditRole(role);
    setFormName(role.name); setFormLabel(role.label); setFormDesc(role.description);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formName.trim() || !formLabel.trim()) {
      toast({ type: 'error', title: '名称和标签不能为空' }); return;
    }
    try {
      if (editRole) {
        await api.put(`/roles/${editRole.id}`, { label: formLabel, description: formDesc });
      } else {
        await api.post('/roles', { name: formName, label: formLabel, description: formDesc });
      }
      toast({ type: 'success', title: editRole ? '更新成功' : '创建成功' });
      setShowModal(false);
      fetchRoles();
    } catch (e: any) {
      toast({ type: 'error', title: e.response?.data?.message || '操作失败' });
    }
  };

  const handleDelete = async (role: Role) => {
    const ok = await confirm({ title: '删除角色', description: `确定删除「${role.label}」？`, confirmText: '删除', variant: 'destructive' });
    if (!ok) return;
    try {
      await api.delete(`/roles/${role.id}`);
      toast({ type: 'success', title: '删除成功' });
      if (selectedRole?.id === role.id) setSelectedRole(null);
      fetchRoles();
    } catch (e: any) {
      toast({ type: 'error', title: e.response?.data?.message || '删除失败' });
    }
  };

  // Group permissions: menus -> children
  const menuPerms = allPerms.filter(p => p.type === 'menu');
  const dataPerms = allPerms.filter(p => p.type === 'data');

  const roleLabels: Record<string, string> = {
    super_admin: '超级管理员', operations: '运营', finance: '财务',
    customer_service: '客服', warehouse: '仓库管理员',
  };

  if (loading) return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-32" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Skeleton className="h-[500px] rounded-2xl" />
        <Skeleton className="lg:col-span-2 h-[500px] rounded-2xl" />
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">角色管理</h1>
        {hasButton('roles:create') && (
          <button onClick={handleCreate} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-xl shadow-sm hover:shadow-md transition-all">
            <Plus size={16} /> 新增角色
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Role list ──────────────────────────────────── */}
        <div className="space-y-2">
          {roles.map(role => (
            <div
              key={role.id}
              onClick={() => selectRole(role)}
              className={cn(
                'bg-white rounded-2xl p-4 border cursor-pointer transition-all hover:shadow-md group',
                selectedRole?.id === role.id ? 'border-emerald-300 ring-2 ring-emerald-400/30' : 'border-gray-100'
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  role.name === 'super_admin' ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
                )}>
                  <Shield size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-gray-900">{role.label}</p>
                    {role.is_system ? (
                      <span className="text-[10px] font-medium bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">系统</span>
                    ) : null}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{role.name}</p>
                  <p className="text-xs text-gray-400 mt-1">{role.description}</p>
                  <p className="text-[11px] text-emerald-600 mt-1.5">
                    {role.permission_count} 个权限
                  </p>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {hasButton('roles:edit') && (
                    <button onClick={e => { e.stopPropagation(); handleEdit(role); }} className="p-1.5 rounded-lg hover:bg-gray-50 text-gray-400 hover:text-gray-600">
                      <Pencil size={13} />
                    </button>
                  )}
                  {hasButton('roles:delete') && !role.is_system && (
                    <button onClick={e => { e.stopPropagation(); handleDelete(role); }} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500">
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Permission assignment ──────────────────────── */}
        <div className="lg:col-span-2">
          {selectedRole ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    「{selectedRole.label}」权限配置
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">勾选对应权限后点击保存</p>
                </div>
                {hasButton('roles:assign') && (
                  <button onClick={savePermissions} disabled={saving} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-xl shadow-sm hover:shadow-md disabled:opacity-50 transition-all">
                    <Check size={15} /> {saving ? '保存中...' : '保存权限'}
                  </button>
                )}
              </div>

              {/* Menu permissions */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">菜单权限</p>
                {menuPerms.map(menu => {
                  const children = allPerms.filter(p => p.parent_id === menu.id);
                  const menuChecked = rolePerms.includes(menu.id);
                  const allChildrenChecked = children.length > 0 && children.every(c => rolePerms.includes(c.id));
                  return (
                    <div key={menu.id} className="border border-gray-100 rounded-xl overflow-hidden">
                      <div className="flex items-center gap-3 px-4 py-3 bg-gray-50/50 cursor-pointer" onClick={() => toggleMenuAndChildren(menu)}>
                        <label className="flex items-center gap-3 flex-1 cursor-pointer">
                          <input type="checkbox" checked={menuChecked} readOnly
                            className="w-4 h-4 rounded border-gray-300 text-emerald-500 focus:ring-emerald-400" />
                          <span className="text-sm font-medium text-gray-900">{menu.label}</span>
                          <span className="text-[11px] text-gray-400">{menu.path}</span>
                        </label>
                        {children.length > 0 && (
                          <span className="text-[11px] text-gray-400">
                            {children.filter(c => rolePerms.includes(c.id)).length}/{children.length}
                          </span>
                        )}
                      </div>
                      {children.length > 0 && (
                        <div className="px-4 py-2 flex flex-wrap gap-2 border-t border-gray-50">
                          {children.map(child => (
                            <label key={child.id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                              <input type="checkbox" checked={rolePerms.includes(child.id)} onChange={() => togglePerm(child.id)}
                                className="w-3.5 h-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-400" />
                              <span className="text-xs text-gray-600">{child.label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Data permissions */}
              <div className="mt-6 space-y-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">数据权限</p>
                <div className="flex gap-3">
                  {dataPerms.map(dp => (
                    <label key={dp.id} className={cn(
                      'flex items-center gap-2 px-4 py-3 rounded-xl border cursor-pointer transition-all',
                      rolePerms.includes(dp.id) ? 'border-emerald-300 bg-emerald-50' : 'border-gray-100 hover:bg-gray-50'
                    )}>
                      <input type="checkbox" checked={rolePerms.includes(dp.id)} onChange={() => togglePerm(dp.id)}
                        className="w-4 h-4 rounded border-gray-300 text-emerald-500 focus:ring-emerald-400" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{dp.label}</p>
                        <p className="text-[11px] text-gray-400">{dp.name}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 h-full flex items-center justify-center text-gray-300 min-h-[400px]">
              <div className="text-center">
                <Shield size={48} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">选择一个角色来配置权限</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Create/Edit Modal ────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl w-[440px] max-w-[90vw] shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">{editRole ? '编辑角色' : '新增角色'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">角色标识 (英文)</label>
                <input value={formName} onChange={e => setFormName(e.target.value)} disabled={!!editRole}
                  placeholder="如: marketing" className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 disabled:bg-gray-50 disabled:text-gray-400" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">显示名称</label>
                <input value={formLabel} onChange={e => setFormLabel(e.target.value)}
                  placeholder="如: 市场部" className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">描述</label>
                <textarea value={formDesc} onChange={e => setFormDesc(e.target.value)}
                  placeholder="角色描述..." rows={3} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400/50" />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm font-medium text-gray-500 hover:bg-gray-50 rounded-xl">取消</button>
              <button onClick={handleSave} className="px-5 py-2 text-sm font-medium text-white bg-gradient-to-r from-emerald-400 to-teal-500 rounded-xl shadow-sm hover:shadow-md transition-all">
                {editRole ? '保存' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
