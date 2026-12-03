import * as Sentry from '@sentry/react'
import PageTracker from './components/PageTracker'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ThemeSyncProvider } from './context/ThemeSyncContext'
import { GuestRoute, ProtectedRoute, AdminRoute } from './components/RouteGuards'
import Dashboard from './pages/Dashboard'
import Tasks from './pages/Tasks'
import Topics from './pages/Topics'
import TopicDetail from './pages/TopicDetail'
import Leaderboard from './pages/Leaderboard'
import PracticeZone from './pages/PracticeZone'
import PracticeSection from './pages/PracticeSection'
import PublicProfile from './pages/PublicProfile'
import Chat from './pages/Chat'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import Spinner from './components/Spinner'
import { LoadingBlock, EditorSkeleton } from './components/States'
import Submissions from './pages/Submissions'
import Profile from './pages/Profile'
import DashboardLayout from './components/DashboardLayout'

// Pages a signed-in learner doesn't open first (landing, auth, admin, guide) load on demand.
const LandingPage = lazy(() => import('./pages/LandingPage'))
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const AdminStudents = lazy(() => import('./pages/admin/Students'))
const AdminStudentDetail = lazy(() => import('./pages/admin/StudentDetail'))
const AdminAnalytics = lazy(() => import('./pages/admin/Analytics'))
const AdminRunner = lazy(() => import('./pages/admin/Runner'))
const Welcome = lazy(() => import('./pages/Welcome'))
const SharedProfile = lazy(() => import('./pages/SharedProfile'))
const AdminLogs = lazy(() => import('./pages/admin/Logs'))
const AdminEmails = lazy(() => import('./pages/admin/Emails'))
const AdminContest = lazy(() => import('./pages/admin/Contest'))
const Contest = lazy(() => import('./pages/Contest'))
const ContestPast = lazy(() => import('./pages/ContestPast'))
const PythonGuideIndex = lazy(() => import('./pages/PythonGuide').then((m) => ({ default: m.PythonGuideIndex })))
const PythonGuideLesson = lazy(() => import('./pages/PythonGuide').then((m) => ({ default: m.PythonGuideLesson })))

// The IDE page bundles Monaco, so load it only when a task is opened.
const TaskDetail = lazy(() => import('./pages/TaskDetail'))
const Playground = lazy(() => import('./pages/Playground'))
const WebDevelopment = lazy(() => import('./pages/WebDevelopment'))
const HtmlCatalog = lazy(() => import('./pages/HtmlCatalog'))

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="size-8 text-fg-muted" />
    </div>
  )
}

// Shown only if the whole app crashes, outside every page-level boundary.
function CrashScreen() {
  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-semibold text-fg">Something went wrong</h1>
      <p className="max-w-sm text-sm text-fg-muted">VirVerse hit an unexpected problem. We have been told about it. Reloading usually fixes it.</p>
      <button type="button" onClick={() => window.location.reload()} className="rounded-full bg-cta px-5 py-2 text-sm font-medium text-cta-fg">Reload page</button>
    </div>
  )
}

export default function App() {
  return (
    <Sentry.ErrorBoundary fallback={<CrashScreen />}>
    <BrowserRouter>
      <PageTracker />
      <AuthProvider>
        <ThemeSyncProvider>
        <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/s/:slug" element={<SharedProfile />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/welcome" element={<Welcome />} />
            <Route element={<DashboardLayout />}>
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminStudents />} />
                <Route path="/admin/students/:id" element={<AdminStudentDetail />} />
                <Route path="/admin/analytics" element={<AdminAnalytics />} />
                <Route path="/admin/runner" element={<AdminRunner />} />
                <Route path="/admin/logs" element={<AdminLogs />} />
                <Route path="/admin/emails" element={<AdminEmails />} />
                <Route path="/admin/contest" element={<AdminContest />} />
              </Route>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/contest" element={<Contest />} />
              <Route path="/contest/:date" element={<ContestPast />} />
              <Route path="/u/:id" element={<PublicProfile />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/settings/:section?" element={<Settings />} />
              <Route path="/tasks" element={<Topics />} />
              <Route path="/javascript" element={<Topics language="javascript" />} />
              <Route path="/python" element={<Topics language="python" />} />
              <Route path="/python/guide" element={<PythonGuideIndex />} />
              <Route path="/python/guide/:slug" element={<PythonGuideLesson />} />
              <Route path="/javascript/topics/:category" element={<TopicDetail language="javascript" />} />
              <Route path="/python/topics/:category" element={<TopicDetail language="python" />} />
              {/* The all-questions list was folded into Learn (the topics page); old links land there. */}
              <Route path="/javascript/practice" element={<Navigate to="/javascript" replace />} />
              <Route path="/python/practice" element={<Navigate to="/python" replace />} />
              <Route path="/javascript/completed" element={<Tasks language="javascript" view="completed" />} />
              <Route path="/python/completed" element={<Tasks language="python" view="completed" />} />
              <Route
                path="/javascript/tasks/:slug"
                element={
                  <Suspense fallback={<EditorSkeleton />}>
                    <TaskDetail language="javascript" />
                  </Suspense>
                }
              />
              <Route
                path="/python/tasks/:slug"
                element={
                  <Suspense fallback={<EditorSkeleton />}>
                    <TaskDetail language="python" />
                  </Suspense>
                }
              />
              <Route path="/web-development/html" element={<Suspense fallback={<LoadingBlock label="Opening HTML courses…" />}><HtmlCatalog view="overview" /></Suspense>} />
              <Route path="/web-development/html-basics" element={<Suspense fallback={<LoadingBlock label="Opening HTML lessons…" />}><HtmlCatalog view="topics" /></Suspense>} />
              <Route path="/web-development/html-basics/:taskId" element={<Suspense fallback={<LoadingBlock label="Opening HTML lesson…" />}><WebDevelopment /></Suspense>} />
              <Route path="/topics/:category" element={<TopicDetail />} />
              <Route path="/practice" element={<Navigate to="/tasks" replace />} />
              <Route path="/javascript/quiz-zone" element={<PracticeZone language="javascript" />} />
              <Route path="/javascript/quiz-zone/:section" element={<PracticeSection language="javascript" />} />
              <Route path="/python/quiz-zone" element={<PracticeZone language="python" />} />
              <Route path="/python/quiz-zone/:section" element={<PracticeSection language="python" />} />
              <Route path="/quiz-zone" element={<PracticeZone />} />
              <Route path="/quiz-zone/:section" element={<PracticeSection />} />
              <Route
                path="/tasks/:slug"
                element={
                  <Suspense fallback={<EditorSkeleton />}>
                    <TaskDetail />
                  </Suspense>
                }
              />
              <Route
                path="/playground"
                element={
                  <Suspense fallback={<EditorSkeleton />}>
                    <Playground key="c-playground" />
                  </Suspense>
                }
              />
              <Route
                path="/javascript/playground"
                element={
                  <Suspense fallback={<EditorSkeleton />}>
                    <Playground key="javascript-playground" language="javascript" />
                  </Suspense>
                }
              />
              <Route
                path="/python/playground"
                element={
                  <Suspense fallback={<EditorSkeleton />}>
                    <Playground key="python-playground" language="python" />
                  </Suspense>
                }
              />
              <Route path="/completed" element={<Tasks view="completed" />} />
              <Route path="/submissions" element={<Submissions />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
        </ThemeSyncProvider>
      </AuthProvider>
    </BrowserRouter>
    </Sentry.ErrorBoundary>
  )
}
