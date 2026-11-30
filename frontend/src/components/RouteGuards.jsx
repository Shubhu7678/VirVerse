import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  // A brand-new student answers two quick questions first, then lands on their first question.
  if (user.needsOnboarding && location.pathname !== '/welcome') return <Navigate to="/welcome" replace />
  return <Outlet />
}

export function GuestRoute() {
  const { user, loading, isAdmin } = useAuth()

  if (loading) return <FullPageSpinner />
  if (user) return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />
  return <Outlet />
}

function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="size-8 text-fg-muted" />
    </div>
  )
}

export function AdminRoute() {
  const { isAdmin } = useAuth()
  return isAdmin ? <Outlet /> : <Navigate to="/dashboard" replace />
}
