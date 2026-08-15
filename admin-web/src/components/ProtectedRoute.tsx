import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../stores/authStore';

// 路由守卫：未登录跳 /login
export default function ProtectedRoute() {
  const { isLoggedIn } = useAuth();
  if (!isLoggedIn()) return <Navigate to="/login" replace />;
  return <Outlet />;
}
