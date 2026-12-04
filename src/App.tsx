import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminAuthProvider } from './admin/AdminAuthContext';
import { AdminLayout } from './admin/AdminLayout';
import { AdminLoginPage } from './admin/AdminLoginPage';
import { OrdersView } from './admin/views/OrdersView';
import { OverviewView } from './admin/views/OverviewView';
import { ProductsView } from './admin/views/ProductsView';
import { ReviewsView } from './admin/views/ReviewsView';
import { trackPageView } from './lib/metaPixel';
import { StorefrontPage } from './pages/StorefrontPage';

function MetaPixelRouteTracker() {
  const location = useLocation();
  const isInitialMountRef = useRef(true);

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    if (location.pathname === '/') {
      trackPageView();
    }
  }, [location.pathname]);

  return null;
}

function AdminRoutes() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route
          path="*"
          element={
            <AdminLayout>
              <Routes>
                <Route index element={<OverviewView />} />
                <Route path="orders" element={<OrdersView />} />
                <Route path="products" element={<ProductsView />} />
                <Route path="reviews" element={<ReviewsView />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </AdminLayout>
          }
        />
      </Routes>
    </AdminAuthProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MetaPixelRouteTracker />
      <Routes>
        <Route path="/" element={<StorefrontPage />} />
        <Route path="/admin/*" element={<AdminRoutes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
