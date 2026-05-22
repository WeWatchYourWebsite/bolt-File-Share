import { Share2, LogOut, Shield, FolderOpen } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type View = 'dashboard' | 'admin';

type Props = {
  currentView: View;
  onNavigate: (view: View) => void;
};

export default function Navbar({ currentView, onNavigate }: Props) {
  const { profile, signOut } = useAuth();

  return (
    <nav className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-6">
            <button
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2 text-white font-bold text-lg hover:text-sky-400 transition-colors"
            >
              <div className="w-8 h-8 bg-sky-500 rounded-lg flex items-center justify-center">
                <Share2 size={16} className="text-white" />
              </div>
              FileShare
            </button>

            <div className="flex items-center gap-1">
              <button
                onClick={() => onNavigate('dashboard')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  currentView === 'dashboard'
                    ? 'bg-sky-500/20 text-sky-400'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <FolderOpen size={15} />
                My Files
              </button>

              {profile?.is_admin && (
                <button
                  onClick={() => onNavigate('admin')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    currentView === 'admin'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Shield size={15} />
                  Admin
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-slate-400 text-sm hidden sm:block">{profile?.email}</span>
            {profile?.is_admin && (
              <span className="bg-amber-500/20 text-amber-400 text-xs font-medium px-2 py-0.5 rounded-full border border-amber-500/30">
                Admin
              </span>
            )}
            <button
              onClick={signOut}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
            >
              <LogOut size={15} />
              <span className="hidden sm:block">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
