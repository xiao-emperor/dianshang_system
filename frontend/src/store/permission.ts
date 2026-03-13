import { create } from 'zustand';
import api from '@/lib/api';

interface PermMenu {
  id: number;
  name: string;
  label: string;
  path: string;
  icon: string;
  sort: number;
}

interface PermState {
  role: { name: string; label: string } | null;
  permissions: string[];
  menus: PermMenu[];
  buttons: string[];
  dataPerms: string[];
  department: string;
  loaded: boolean;
  loading: boolean;
  fetchPermissions: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
  hasButton: (perm: string) => boolean;
  hasMenu: (menuName: string) => boolean;
  hasDataPerm: (perm: string) => boolean;
  reset: () => void;
}

export const usePermissionStore = create<PermState>((set, get) => ({
  role: null,
  permissions: [],
  menus: [],
  buttons: [],
  dataPerms: [],
  department: '',
  loaded: false,
  loading: false,

  fetchPermissions: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const res = await api.get('/roles/my/permissions');
      set({
        role: res.data.role,
        permissions: res.data.permissions || [],
        menus: res.data.menus || [],
        buttons: res.data.buttons || [],
        dataPerms: res.data.dataPerms || [],
        department: res.data.department || '',
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  hasPermission: (perm: string) => {
    const { permissions, role } = get();
    if (role?.name === 'super_admin') return true;
    return permissions.includes(perm);
  },

  hasButton: (perm: string) => {
    const { buttons, role } = get();
    if (role?.name === 'super_admin') return true;
    return buttons.includes(perm);
  },

  hasMenu: (menuName: string) => {
    const { menus, role } = get();
    if (role?.name === 'super_admin') return true;
    return menus.some(m => m.name === menuName);
  },

  hasDataPerm: (perm: string) => {
    const { dataPerms, role } = get();
    if (role?.name === 'super_admin') return true;
    return dataPerms.includes(perm);
  },

  reset: () => set({
    role: null, permissions: [], menus: [], buttons: [],
    dataPerms: [], department: '', loaded: false, loading: false,
  }),
}));
