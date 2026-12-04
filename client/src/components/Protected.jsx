import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Protected({ role }) { const { user, loading } = useAuth(); if (loading) return <p className="center">Loading…</p>; if (!user) return <Navigate to="/login" replace/>; if (role && user.role !== role) return <Navigate to="/" replace/>; return <Outlet/>; }
