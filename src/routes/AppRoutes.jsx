import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { updateUser } from '../redux/authSlice';
import authService from '../services/authService';
import { resolveProfileImageUrl } from '../utils/imageUrl';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import BottomNav from '../components/BottomNav';
import Footer from '../components/Footer';
import Dashboard from '../pages/Dashboard';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Profile from '../pages/Profile';
import Products from '../pages/Products';
import Categories from '../pages/Categories';
import Sales from '../pages/Sales';
import Parties from '../pages/Parties';
import InvoiceTemplates from '../pages/InvoiceTemplates';
import WhatsAppConnect from '../pages/WhatsAppConnect';
import Plans from '../pages/Plans';

// Protected Route Guard
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useSelector((state) => state.auth);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

// Active Subscription Route Guard (blocks operational modules when plan expired)
const ActivePlanRoute = ({ children }) => {
  const { isAuthenticated, isPlanExpired } = useSelector((state) => state.auth);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (isPlanExpired) {
    return <Navigate to="/plans" replace />;
  }
  return children;
};

// Public Route Guard (prevents logged-in users from seeing login/register)
const PublicRoute = ({ children }) => {
  const { isAuthenticated } = useSelector((state) => state.auth);
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
};

// Main App Layout Wrapper with Theme Sidebar and Header
const MainLayout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const dispatch = useDispatch();

  // Auto-sync profile on load to ensure avatar and credentials are fresh
  useEffect(() => {
    authService
      .getMyProfile()
      .then((res) => {
        if (res?.status && res?.data) {
          const u = res.data;
          const resolved = resolveProfileImageUrl(u.profile_image || u.image || null);
          dispatch(updateUser({ ...u, profile_image: resolved, image: resolved }));
        }
      })
      .catch(() => {});
  }, [dispatch]);

  return (
    <div className="app">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="main">
        <Header onToggleSidebar={() => setSidebarOpen(true)} />
        <div className="flex-1">
          {children}
        </div>
        <Footer />
      </main>
      <BottomNav onToggleSidebar={() => setSidebarOpen(true)} />
    </div>
  );
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        }
      />

      {/* Protected App Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Dashboard />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      {/* Sales & Orders */}
      <Route
        path="/sales"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <Sales />
            </MainLayout>
          </ActivePlanRoute>
        }
      />
      <Route
        path="/products"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <Products />
            </MainLayout>
          </ActivePlanRoute>
        }
      />
      <Route
        path="/categories"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <Categories />
            </MainLayout>
          </ActivePlanRoute>
        }
      />
      {/* Customers & Parties */}
      <Route
        path="/parties"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <Parties />
            </MainLayout>
          </ActivePlanRoute>
        }
      />
      {/* Invoice Templates & Branding */}
      <Route
        path="/invoice-templates"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <InvoiceTemplates />
            </MainLayout>
          </ActivePlanRoute>
        }
      />
      {/* WhatsApp Connect */}
      <Route
        path="/whatsapp"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <WhatsAppConnect />
            </MainLayout>
          </ActivePlanRoute>
        }
      />
      <Route
        path="/whatsapp-connect"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <WhatsAppConnect />
            </MainLayout>
          </ActivePlanRoute>
        }
      />
      <Route
        path="/plans"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Plans />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ActivePlanRoute>
            <MainLayout>
              <Profile />
            </MainLayout>
          </ActivePlanRoute>
        }
      />

      {/* 404 Catch All */}
      <Route
        path="*"
        element={
          <div className="auth-page">
            <div className="auth-card text-center">
              <i className="bi bi-exclamation-triangle text-5xl text-[var(--amber)] mb-3 block"></i>
              <h2 className="text-2xl font-bold mb-1">Page Not Found</h2>
              <p className="text-xs text-[var(--mut)] mb-6">
                The page you are looking for doesn't exist or has moved.
              </p>
              <a href="/" className="btn-b justify-center w-full">
                Back to Dashboard
              </a>
            </div>
          </div>
        }
      />
    </Routes>
  );
};

export default AppRoutes;
