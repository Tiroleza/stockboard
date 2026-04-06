import { Menu, Search, Bell, Settings, User, LogOut, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth.store';
import { STRINGS } from '@/lib/constants/strings';

interface TopbarProps {
  onMenuClick: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const navigate = useNavigate();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function handleLogout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore logout errors — clear local state regardless
    } finally {
      clearAuth();
      navigate('/login', { replace: true });
    }
  }

  // Fallback for visual match
  const displayName = 'Sérgio Atelier';
  const roleName = 'SÓCIO';

  return (
    <header
      className="
        sticky top-0 z-50
        flex h-[72px] items-center justify-between
        bg-background/95 backdrop-blur-md
        border-b border-border/40
        shadow-sm
        px-4 lg:px-8
      "
    >
      {/* Left side: mobile menu trigger + logo */}
      <div className="flex items-center gap-4 lg:gap-8 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0 text-muted-foreground"
          onClick={onMenuClick}
          aria-label="Abrir menu de navegação"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>

        {/* Logo — always visible */}
        <Link 
          to="/"
          className="text-[25.4px] font-black text-primary tracking-tighter select-none shrink-0 hover:opacity-90 hover:scale-105 active:scale-95 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 rounded-sm inline-block transform-gpu"
          style={{ fontFamily: "'Noto Serif', serif" }}
        >
          {STRINGS.app.name}
        </Link>
      </div>

      {/* Center: Search */}
      <div className="hidden lg:flex flex-1 max-w-md mx-8">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
          <input
            type="text"
            placeholder="Buscar ativos ou clientes..."
            className="w-full h-10 bg-muted/60 hover:bg-muted/80 focus:bg-muted focus:outline-none focus:ring-1 focus:ring-primary/30 rounded-lg pl-9 pr-4 text-sm font-medium transition-colors placeholder:text-muted-foreground/60"
          />
        </div>
      </div>

      {/* Right side: Actions + User info */}
      <div className="flex items-center gap-3 sm:gap-5 shrink-0">
        {/* Icons */}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground h-9 w-9 rounded-full">
            <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" className="hidden sm:flex text-muted-foreground hover:text-foreground h-9 w-9 rounded-full">
            <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
          </Button>
        </div>

        {/* Divider */}
        <div className="hidden sm:block h-6 w-px bg-border/60" />

        {/* User Info */}
        <div className="relative" ref={dropdownRef}>
          <button 
            type="button"
            className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity outline-none"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-bold text-foreground leading-tight">
                {user?.email ? user.email.split('@')[0] : displayName}
              </span>
              <span className="text-[10px] font-bold text-muted-foreground/80 tracking-wider uppercase mt-0.5">
                {roleName}
              </span>
            </div>
            <div className="h-10 w-10 rounded-full overflow-hidden border-2 border-border/50 shadow-sm shrink-0 bg-muted flex items-center justify-center text-muted-foreground">
              <User className="h-5 w-5" />
            </div>
            <ChevronDown className="h-4 w-4 text-muted-foreground hidden sm:block" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-3 w-48 bg-popover rounded-xl border border-border shadow-lg py-1 z-50 shadow-ambient-sm/50">
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/settings/account');
                }}
                className="w-full text-left px-4 py-2.5 text-sm font-medium hover:bg-accent hover:text-accent-foreground flex items-center gap-2.5 transition-colors"
                aria-label="Conta"
              >
                <User className="w-4 h-4 text-muted-foreground" />
                Conta
              </button>
              <div className="h-px bg-border/40 my-1 mx-2" />
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-2.5 text-sm font-medium text-red-900/70 hover:bg-red-900/5 hover:text-red-900 flex items-center gap-2.5 transition-colors"
                aria-label={STRINGS.auth.logout.button}
              >
                <LogOut className="w-4 h-4" />
                {STRINGS.auth.logout.button}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
