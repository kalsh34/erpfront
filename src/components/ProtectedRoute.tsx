import { Navigate, useLocation } from 'react-router-dom';
import { mayOpen } from '../config/access';
import { can, useAuthStore } from '../stores/authStore';
import AccessDenied from './AccessDenied';

export default function ProtectedRoute({ children, roles, permission }: { children: React.ReactNode; roles?: string[]; permission?: string }) {
  const { isAuthenticated, user } = useAuthStore();
  const { pathname } = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // A page needs its own right (config/access.ts); the role list only still
  // counts for accounts whose access has not been set yet.
  if ((roles || permission) && user && !mayOpen(user, pathname, roles)) {
    return <AccessDenied />;
  }

  if (permission && user && !can(user.permissions, permission)) {
    return <AccessDenied />;
  }

  return <>{children}</>;
}
