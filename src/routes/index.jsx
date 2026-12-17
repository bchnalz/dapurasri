import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import Login from '@/pages/Login'

// Tiap halaman dimuat saat dibuka, supaya pembukaan pertama di HP lebih ringan.
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const Products = lazy(() => import('@/pages/master/Products'))
const Categories = lazy(() => import('@/pages/master/Categories'))
const PaymentMethods = lazy(() => import('@/pages/master/PaymentMethods'))
const Transactions = lazy(() => import('@/pages/Transactions'))
const Orders = lazy(() => import('@/pages/Orders'))
const Master = lazy(() => import('@/pages/Master'))
const Wages = lazy(() => import('@/pages/Wages'))
const Employees = lazy(() => import('@/pages/master/Employees'))
const WageRates = lazy(() => import('@/pages/master/WageRates'))
const Reports = lazy(() => import('@/pages/Reports'))
const SalesReports = lazy(() => import('@/pages/reports/SalesReports'))
const ExpenseReports = lazy(() => import('@/pages/reports/ExpenseReports'))

function RootLayout() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}

const page = (Component) => (
  <Suspense fallback={<PageSkeleton rows={3} />}>
    <Component />
  </Suspense>
)

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { path: 'login', element: <Login /> },
      {
        path: '',
        element: (
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: 'dashboard', element: page(Dashboard) },
          { path: 'master', element: page(Master) },
          { path: 'master/products', element: page(Products) },
          { path: 'master/categories', element: page(Categories) },
          { path: 'master/payment-methods', element: page(PaymentMethods) },
          { path: 'master/employees', element: page(Employees) },
          { path: 'master/wage-rates', element: page(WageRates) },
          { path: 'transactions', element: page(Transactions) },
          { path: 'wages', element: page(Wages) },
          { path: 'orders', element: page(Orders) },
          // Backward-compatible entrypoint (redirect / landing)
          { path: 'reports', element: page(Reports) },
          { path: 'reports/sales', element: page(SalesReports) },
          { path: 'reports/expenses', element: page(ExpenseReports) },
        ],
      },
    ],
  },
])
