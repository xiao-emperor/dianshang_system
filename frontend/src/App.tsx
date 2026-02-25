import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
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
import NotFound from '@/pages/NotFound';

function RequireAuth({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { token, user } = useAuthStore();
  if (!token) return <Navigate to="/login" replace />;
  if (roles && user && !roles.includes(user.role)) {
    return <Navigate to="/community" replace />;
  }
  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<RequireAuth roles={['admin']}><Dashboard /></RequireAuth>} />
          <Route path="products" element={<RequireAuth roles={['admin', 'editor']}><ProductList /></RequireAuth>} />
          <Route path="orders" element={<RequireAuth roles={['admin']}><OrderList /></RequireAuth>} />
          <Route path="users" element={<RequireAuth roles={['admin']}><UserList /></RequireAuth>} />
          <Route path="community" element={<Feed />} />
          <Route path="community/create" element={<RequireAuth><CreatePost /></RequireAuth>} />
          <Route path="community/:id" element={<PostDetail />} />
          <Route path="profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
