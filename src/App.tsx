/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Loader2, ShieldAlert } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { PendingAdminPage } from './pages/PendingAdminPage';
import { PendingWorkerPage } from './pages/PendingWorkerPage';
import { StudentLayout } from './pages/student/StudentLayout';
import { StudentOverview } from './pages/student/StudentOverview';
import { ReportIssuePage } from './pages/student/ReportIssuePage';
import { MyReportsPage } from './pages/student/MyReportsPage';
import { GreenActivitiesPage } from './pages/student/GreenActivitiesPage';
import { WorkerLayout } from './pages/worker/WorkerLayout';
import { WorkerDashboardPage } from './pages/worker/WorkerDashboardPage';
import { LeaderboardPage } from './pages/shared/LeaderboardPage';
import { SustainabilityTipsPage } from './pages/shared/SustainabilityTipsPage';
import { ProfilePage } from './pages/shared/ProfilePage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverview } from './pages/admin/AdminOverview';
import { ManageIssuesPage } from './pages/admin/ManageIssuesPage';
import { VerifyActivitiesPage } from './pages/admin/VerifyActivitiesPage';
import { UsersDepartmentsPage } from './pages/admin/UsersDepartmentsPage';
import { CategoriesPage } from './pages/admin/CategoriesPage';
import { AnalyticsPage } from './pages/admin/AnalyticsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminLeaderboardPage } from './pages/admin/AdminLeaderboardPage';

const FullPageLoader: React.FC = () => (
  <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center">
    <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#526059]">
      <Loader2 className="w-4 h-4 animate-spin text-[#14532D]" />
      Loading Green Campus...
    </div>
  </div>
);

const StudentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, adminRequest, workerRequest, isAdmin, isWorker, authReady, loadingProfile } = useAuth();
  if (!authReady || loadingProfile) return <FullPageLoader />;
  if (!user) return <Navigate to="/auth?mode=login" replace />;
  if (adminRequest && !isAdmin) return <Navigate to="/admin-pending" replace />;
  if (workerRequest && !isWorker && !isAdmin) return <Navigate to="/worker-pending" replace />;
  if (isWorker && !isAdmin) return <Navigate to="/worker" replace />;
  return <>{children}</>;
};

const WorkerRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isWorker, isAdmin, workerRequest, authReady, loadingProfile } = useAuth();
  if (!authReady || loadingProfile) return <FullPageLoader />;
  if (!user) return <Navigate to="/auth?mode=worker" replace />;
  if (workerRequest && !isWorker && !isAdmin) return <Navigate to="/worker-pending" replace />;
  if (!isWorker) {
    return (
      <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E3EAE4] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#17231C]">Field Worker Access Required</h1>
          <p className="text-sm text-[#526059] leading-relaxed">
            Your account is not registered as an active field worker.
          </p>
          <a
            href={isAdmin ? '/admin' : '/student'}
            className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors"
          >
            Go to Your Dashboard
          </a>
        </div>
      </div>
    );
  }
  return <>{children}</>;
};

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, adminRequest, authReady, loadingProfile } = useAuth();
  if (!authReady || loadingProfile) return <FullPageLoader />;
  if (!user) return <Navigate to="/auth?mode=admin" replace />;
  if (adminRequest && !isAdmin) return <Navigate to="/admin-pending" replace />;
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E3EAE4] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#17231C]">Administrator Access Required</h1>
          <p className="text-sm text-[#526059] leading-relaxed">
            Your account does not have approved administrator privileges and cannot access campus
            administration pages.
          </p>
          <a
            href="/student"
            className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors"
          >
            Go to Student Dashboard
          </a>
        </div>
      </div>
    );
  }
  return <>{children}</>;
};

const PendingRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, isWorker, authReady, loadingProfile } = useAuth();
  if (!authReady || loadingProfile) return <FullPageLoader />;
  if (!user) return <Navigate to="/auth?mode=login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isWorker) return <Navigate to="/worker" replace />;
  return <>{children}</>;
};

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <BrowserRouter>
            {mapsQuotaExceeded && (
              <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
                <span>
                  Google Maps Platform quota reached. If you are the app owner, visit{' '}
                  <a
                    href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold text-amber-950 hover:text-amber-800"
                  >
                    maps developer site
                  </a>{' '}
                  for instructions to update your account.
                </span>
              </div>
            )}
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/admin-pending"
                element={
                  <PendingRoute>
                    <PendingAdminPage />
                  </PendingRoute>
                }
              />
              <Route
                path="/worker-pending"
                element={
                  <PendingRoute>
                    <PendingWorkerPage />
                  </PendingRoute>
                }
              />

              <Route
                path="/worker"
                element={
                  <WorkerRoute>
                    <WorkerLayout />
                  </WorkerRoute>
                }
              >
                <Route index element={<WorkerDashboardPage />} />
                <Route path="completed" element={<WorkerDashboardPage completedOnly />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              <Route
                path="/student"
                element={
                  <StudentRoute>
                    <StudentLayout />
                  </StudentRoute>
                }
              >
                <Route index element={<StudentOverview />} />
                <Route path="report" element={<ReportIssuePage />} />
                <Route path="reports" element={<MyReportsPage />} />
                <Route path="track" element={<MyReportsPage trackingMode />} />
                <Route path="activities" element={<GreenActivitiesPage />} />
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="tips" element={<SustainabilityTipsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminLayout />
                  </AdminRoute>
                }
              >
                <Route index element={<AdminOverview />} />
                <Route path="reports" element={<ManageIssuesPage allowManage={false} />} />
                <Route path="manage" element={<ManageIssuesPage allowManage />} />
                <Route path="activities" element={<VerifyActivitiesPage />} />
                <Route path="users" element={<UsersDepartmentsPage />} />
                <Route path="leaderboard" element={<AdminLeaderboardPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="tips" element={<SustainabilityTipsPage isAdminMode />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
