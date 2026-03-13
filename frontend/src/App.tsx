import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { usePermissionStore } from '@/store/permission';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import ProductList from '@/pages/products/ProductList';
import OrderList from '@/pages/orders/OrderList';
import UserList from '@/pages/users/UserList';
import Feed from '@/pages/community/Feed';
import PostDetail from '@/pages/community/PostDetail';
import CreatePost from '@/pages/community/CreatePost';
import Profile from '@/pages/Profile';
import Notifications from '@/pages/Notifications';
import RoleList from '@/pages/roles/RoleList';
import Settings from '@/pages/Settings';
import Moderator from '@/pages/Moderator';
import ContentAudit from '@/pages/ContentAudit';
import Gamification from '@/pages/Gamification';
import NotFound from '@/pages/NotFound';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { token } = useAuthStore();
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequirePerm({ children, perm }: { children: React.ReactNode; perm: string }) {
  const { token } = useAuthStore();
  const { hasMenu, loaded } = usePermissionStore();
  if (!token) return <Navigate to="/login" replace />;
  if (!loaded) return null;
  if (!hasMenu(perm)) return <Navigate to="/community" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<RequirePerm perm="dashboard"><Dashboard /></RequirePerm>} />
          <Route path="products" element={<RequirePerm perm="products"><ProductList /></RequirePerm>} />
          <Route path="orders" element={<RequirePerm perm="orders"><OrderList /></RequirePerm>} />
          <Route path="users" element={<RequirePerm perm="users"><UserList /></RequirePerm>} />
          <Route path="community" element={<Feed />} />
          <Route path="community/create" element={<RequireAuth><CreatePost /></RequireAuth>} />
          <Route path="community/:id" element={<PostDetail />} />
          <Route path="notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
          <Route path="roles" element={<RequirePerm perm="roles"><RoleList /></RequirePerm>} />
          <Route path="settings" element={<RequirePerm perm="settings"><Settings /></RequirePerm>} />
          <Route path="moderator" element={<RequirePerm perm="moderator"><Moderator /></RequirePerm>} />
          <Route path="audit" element={<RequirePerm perm="audit"><ContentAudit /></RequirePerm>} />
          <Route path="gamification" element={<RequireAuth><Gamification /></RequireAuth>} />
          <Route path="profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
