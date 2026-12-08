import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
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

function AdminRoute({ children }) {
  const token = sessionStorage.getItem('token');
  const isAdmin = sessionStorage.getItem('isAdmin') === 'true';

  if (!token || !isAdmin) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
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
            path="/admin/tickets"
            element={
              <AdminRoute>
                <AllTickets />
              </AdminRoute>
            }
          />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/my-tickets" element={<MyTickets />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;