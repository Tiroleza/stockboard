import { useNavigate } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { STRINGS } from '@/lib/constants/strings';

interface TopbarProps {
  onMenuClick: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);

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

  return (
    <header className="flex h-16 items-center justify-between bg-background/80 backdrop-blur-xl px-4 lg:px-6">
      {/* Mobile menu trigger */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
        aria-label="Abrir menu de navegação"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </Button>

      {/* Spacer for desktop (sidebar occupies the left) */}
      <div className="hidden lg:block" />

      {/* Right side: user info + logout */}
      <div className="flex items-center gap-3">
        {user && (
          <span className="hidden text-sm text-muted-foreground sm:block" aria-label="Usuário logado">
            {user.email}
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="flex items-center gap-2"
          aria-label={STRINGS.auth.logout.button}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{STRINGS.auth.logout.button}</span>
        </Button>
      </div>
    </header>
  );
}
