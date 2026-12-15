import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import MovieDetail from './pages/MovieDetail';
import Booking from './pages/Booking';
import MyTickets from './pages/MyTickets';
import AddMovie from './pages/AddMovie';
import EditMovie from './pages/EditMovie';
import ForgotPassword from './pages/ForgotPassword';
import AllTickets from './pages/AllTickets';
import Wishlist from './pages/Wishlist';
import FeaturePremiere from './pages/FeaturePremiere';
import MovieStatus from './pages/MovieStatus';

function AdminRoute({ children }) {
  const token = sessionStorage.getItem('token');
  const isAdmin = sessionStorage.getItem('isAdmin') === 'true';

  if (!token || !isAdmin) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function NavigationLoadingScreen() {
  const { pathname, search } = useLocation();
  const currentLocation = `${pathname}${search}`;
  const previousLocation = useRef(currentLocation);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (previousLocation.current === currentLocation) return undefined;

    previousLocation.current = currentLocation;
    setIsLoading(true);

    const timeoutId = window.setTimeout(() => setIsLoading(false), 500);
    return () => window.clearTimeout(timeoutId);
  }, [currentLocation]);

  if (!isLoading) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0a0a0f] text-white"
      role="status"
      aria-live="polite"
      aria-label="Loading page"
    >
      <div className="flex flex-col items-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#ff3366]/30 bg-[#ff3366]/10 text-3xl shadow-lg shadow-[#ff3366]/10">
          🎟️
        </div>
        <p className="text-sm font-black uppercase tracking-[0.3em] text-[#ff3366]">
          CinePulse
        </p>
        <p className="mt-2 text-xs tracking-widest text-slate-400">Getting things ready</p>
        <div className="mt-6 h-1 w-40 overflow-hidden rounded-full bg-white/10">
          <div className="route-loading-progress h-full rounded-full bg-gradient-to-r from-[#ff3366] to-[#ff7a00]" />
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <NavigationLoadingScreen />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#12121a',
            color: '#f8fafc',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          },
          success: { iconTheme: { primary: '#ff3366', secondary: '#ffffff' } },
          error: { iconTheme: { primary: '#ff7a00', secondary: '#ffffff' } },
        }}
      />
      <div className="min-h-screen bg-gray-900 font-sans pb-10">
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/movie/:id" element={<MovieDetail />} />
          <Route path="/book/:id" element={<Booking />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AddMovie />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/add"
            element={
              <AdminRoute>
                <AddMovie />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/edit"
            element={
              <AdminRoute>
                <EditMovie />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/featured-premiere"
            element={
              <AdminRoute>
                <FeaturePremiere />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/movie-status"
            element={
              <AdminRoute>
                <MovieStatus />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/tickets"
            element={
              <AdminRoute>
                <AllTickets />
              </AdminRoute>
            }
          />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/my-tickets" element={<MyTickets />} />
          <Route path="/wishlist" element={<Wishlist />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;