import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Car,
  Compass,
  FolderKanban,
  Globe2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Sparkles,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  onOpenAuth: () => void;
}

export function Navbar({ onOpenAuth }: NavbarProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
      isActive
        ? 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 via-emerald-500 to-cyan-600 text-white shadow-md shadow-teal-500/20 transition-transform group-hover:scale-105">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Trip Genie
            </span>
            <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
              <Sparkles className="h-3 w-3" /> AI
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          <NavLink to="/create" className={navLinkClass}>
            <PlusCircle className="h-4 w-4" />
            AI Trip Studio
          </NavLink>
          <NavLink to="/road-trip" className={navLinkClass}>
            <Car className="h-4 w-4" />
            Road Trip Mode
          </NavLink>
          <NavLink to="/explore-ai" className={navLinkClass}>
            <Globe2 className="h-4 w-4" />
            Compare & Predict
          </NavLink>
          <NavLink to="/community" className={navLinkClass}>
            <Users className="h-4 w-4" />
            Community
          </NavLink>
          <NavLink to="/trips" className={navLinkClass}>
            <FolderKanban className="h-4 w-4" />
            My Trips
          </NavLink>
          <NavLink to="/profile" className={navLinkClass}>
            <User className="h-4 w-4" />
            Profile
          </NavLink>
        </nav>

        {/* Right Controls */}
        <div className="hidden lg:flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark mode"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                  {(user.email?.[0] || 'T').toUpperCase()}
                </span>
                <span className="max-w-[120px] truncate">{user.email}</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                title="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-950 lg:hidden">
          <div className="flex flex-col gap-1.5">
            <NavLink to="/create" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <PlusCircle className="h-4 w-4" /> AI Trip Studio
            </NavLink>
            <NavLink to="/road-trip" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Car className="h-4 w-4" /> Road Trip Mode
            </NavLink>
            <NavLink to="/explore-ai" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Globe2 className="h-4 w-4" /> Compare & Predict
            </NavLink>
            <NavLink to="/community" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Users className="h-4 w-4" /> Community & Buddies
            </NavLink>
            <NavLink to="/trips" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <FolderKanban className="h-4 w-4" /> My Trips
            </NavLink>
            <NavLink to="/profile" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <User className="h-4 w-4" /> Profile & Settings
            </NavLink>
            <div className="mt-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    setMobileOpen(false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
                >
                  <LogOut className="h-4 w-4" /> Sign Out ({user.email})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <LogIn className="h-4 w-4" /> Sign In / Create Account
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
