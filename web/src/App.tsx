import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { SettingsLayout } from '@/components/layout/SettingsLayout';
import { STRINGS } from '@/lib/constants/strings';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Toaster } from '@/components/ui/toaster';

// Auth pages are included in the initial bundle (ADR-008, Rule 12)
// Dashboard routes are lazy-loaded on demand to minimize initial bundle size
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const OrdersPage = lazy(() => import('@/pages/OrdersPage'));
const ProfitCalculatorPage = lazy(() => import('@/pages/ProfitCalculatorPage'));
const ProductsPage = lazy(() => import('@/pages/ProductsPage'));
const ConnectionsPage = lazy(() => import('@/pages/ConnectionsPage'));
const PendenciasPage = lazy(() => import('@/pages/PendenciasPage'));
const SettingsAccountPage = lazy(() => import('@/pages/settings/AccountPage'));
const SettingsOrganizationPage = lazy(() => import('@/pages/settings/OrganizationPage'));
const SettingsNotificationsPage = lazy(() => import('@/pages/settings/NotificationsPage'));
const SettingsSecurityPage = lazy(() => import('@/pages/settings/SecurityPage'));
const SettingsBillingPage = lazy(() => import('@/pages/settings/BillingPage'));

function GlobalFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">{STRINGS.app.loading}</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={<GlobalFallback />}>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/demo/pedidos" element={<OrdersPage demonstration />} />
            <Route path="/calculadora" element={<ProfitCalculatorPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected routes — require authenticated user */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/assistente" element={<Navigate to="/" replace />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/connections" element={<ConnectionsPage />} />
                <Route path="/pendencias" element={<PendenciasPage />} />

                {/* Settings — nested layout with its own sub-navigation */}
                <Route path="/settings" element={<SettingsLayout />}>
                  <Route index element={<Navigate to="/settings/account" replace />} />
                  <Route path="account" element={<SettingsAccountPage />} />
                  <Route path="organization" element={<SettingsOrganizationPage />} />
                  <Route path="notifications" element={<SettingsNotificationsPage />} />
                  <Route path="security" element={<SettingsSecurityPage />} />
                  <Route path="billing" element={<SettingsBillingPage />} />
                </Route>
              </Route>
            </Route>

            {/* Fallback — redirect unknown paths to home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      <Toaster />
    </BrowserRouter>
  );
}
