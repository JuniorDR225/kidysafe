import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ScannerPage from './pages/scanner/ScannerPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import LoginPage from './pages/auth/LoginPage';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import './index.css';

function getUser() {
    try { return JSON.parse(localStorage.getItem('sc_user')); } catch { return null; }
}

function ProtectedRoute({ children, allowedRoles }) {
    const token = localStorage.getItem('sc_token');
    const user = getUser();
    if (!token || !user) return <Navigate to="/login" replace />;
    if (allowedRoles && !allowedRoles.includes(user.role)) {
        if (user.role === 'super_admin') return <Navigate to="/superadmin" replace />;
        if (user.role === 'admin_ecole') return <Navigate to="/admin" replace />;
        return <Navigate to="/scanner" replace />;
    }
    return children;
}

function RootRedirect() {
    const user = getUser();
    if (!user) return <Navigate to="/login" replace />;
    if (user.role === 'super_admin') return <Navigate to="/superadmin" replace />;
    if (user.role === 'admin_ecole') return <Navigate to="/admin" replace />;
    return <Navigate to="/scanner" replace />;
}

export default function App() {
    return (
        <Router>
            <Routes>
                {/* Single login entry point for everyone */}
                <Route path="/login" element={<LoginPage />} />

                {/* Scanner – agents & admin */}
                <Route path="/scanner" element={
                    <ProtectedRoute allowedRoles={['admin_ecole', 'surveillant', 'chauffeur', 'super_admin']}>
                        <ScannerPage />
                    </ProtectedRoute>
                } />

                {/* Admin dashboard – admin_ecole only */}
                <Route path="/admin" element={
                    <ProtectedRoute allowedRoles={['admin_ecole']}>
                        <AdminDashboard />
                    </ProtectedRoute>
                } />

                {/* Super Admin dashboard – super_admin only */}
                <Route path="/superadmin" element={
                    <ProtectedRoute allowedRoles={['super_admin']}>
                        <SuperAdminDashboard />
                    </ProtectedRoute>
                } />

                {/* Root → smart redirect */}
                <Route path="/" element={<RootRedirect />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Router>
    );
}