import { type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Dumbbell, UserCircle } from 'lucide-react';
import { logout } from '../api/auth';
import { useAuth } from '../context/AuthContext';

interface LayoutProps {
  children: ReactNode;
  title?: string;
  back?: string;
}

export default function Layout({ children, title, back }: LayoutProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top nav */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="flex items-center justify-between px-4 h-14 max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            {back && (
              <button
                onClick={() => navigate(back)}
                className="text-gray-500 hover:text-gray-700 p-1 -ml-1"
                aria-label="Back"
              >
                ←
              </button>
            )}
            <div className="flex items-center gap-2">
              <Dumbbell className="h-5 w-5 text-sky-500" />
              <span className="font-bold text-gray-900">{title || 'PTFlow'}</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {user && (
              <button
                onClick={() => navigate('/profile')}
                className="flex items-center gap-1.5 px-2 py-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Profile"
              >
                {user.avatar ? (
                  <img src={user.avatar} alt="" className="w-6 h-6 rounded-full object-cover" />
                ) : (
                  <UserCircle className="h-5 w-5" />
                )}
                <span className="text-sm hidden sm:block">{user.name}</span>
              </button>
            )}
            <button
              onClick={logout}
              className="p-2 text-gray-400 hover:text-gray-700 rounded-lg"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-2xl mx-auto px-4 py-4">
        {children}
      </main>
    </div>
  );
}
