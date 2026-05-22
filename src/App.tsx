import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import AdminPage from './pages/AdminPage';
import SharePage from './pages/SharePage';
import Navbar from './components/Navbar';

type View = 'dashboard' | 'admin';

function getShareToken(): string | null {
  const path = window.location.pathname;
  const match = path.match(/^\/share\/([a-f0-9]{32})$/);
  return match ? match[1] : null;
}

function AppInner() {
  const { session, profile, loading } = useAuth();
  const [view, setView] = useState<View>('dashboard');
  const [shareToken] = useState<string | null>(getShareToken);

  useEffect(() => {
    if (shareToken) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [shareToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <span className="w-8 h-8 border-2 border-slate-700 border-t-sky-500 rounded-full animate-spin" />
      </div>
    );
  }

  // Public share page - accessible without auth
  if (shareToken) {
    return <SharePage token={shareToken} />;
  }

  if (!session) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <Navbar currentView={view} onNavigate={setView} />
      <main>
        {view === 'admin' && profile?.is_admin ? (
          <AdminPage />
        ) : (
          <DashboardPage />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
