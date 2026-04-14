import { Menu, User, LogOut, ChevronDown, Mail } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth.store';
import { useTopbarStore } from '@/stores/topbar.store';
import { STRINGS } from '@/lib/constants/strings';
import { cn } from '@/lib/utils';
import { useNotifPrefs } from '@/hooks/useNotifPrefs';
import { PeriodSelector } from '@/components/PeriodSelector';
import { ExportMenu } from '@/components/ExportMenu';

interface TopbarProps {
  onMenuClick: () => void;
}

const INITIAL_NOTIFICATIONS = [
  {
    id: '1',
    title: 'Pedido sincronizado',
    body: 'Mercado Livre — 3 novos pedidos importados.',
    time: '2 min atrás',
    read: false,
  },
  {
    id: '2',
    title: 'Reconciliação concluída',
    body: 'Shopee — pagamentos de abril conferidos.',
    time: '1 h atrás',
    read: false,
  },
  {
    id: '3',
    title: 'Alerta de margem',
    body: 'Produto "Camiseta Básica" abaixo de 10%.',
    time: '3 h atrás',
    read: true,
  },
  {
    id: '4',
    title: 'Novo funcionário adicionado',
    body: 'Ana Lima foi convidada para a organização.',
    time: 'ontem',
    read: true,
  },
];

const PERIOD_ROUTES = ['/', '/orders', '/reconciliation'];

export function Topbar({ onMenuClick }: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const exportConfig = useTopbarStore((s) => s.exportConfig);

  const showPeriod = PERIOD_ROUTES.includes(pathname);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const { prefs, setPrefs } = useNotifPrefs();

  function openNotifications() {
    setNotifOpen(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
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

  const displayName = 'Sérgio Atelier';
  const roleName = user?.role === 'OWNER' ? 'Sócio' : user?.role === 'ASSISTANT' ? 'Funcionário' : undefined;
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header
      className="
        sticky top-0 z-50
        flex h-[72px] items-center justify-between
        bg-background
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
          className="text-[27.2px] font-black text-primary tracking-tighter select-none shrink-0 hover:opacity-90 hover:scale-105 active:scale-95 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 rounded-sm inline-block transform-gpu"
          style={{ fontFamily: "'Noto Serif', serif" }}
        >
          {STRINGS.app.name}
        </Link>
      </div>

      {/* Right side: Notifications + Export + Period + Divider + User */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0 ml-auto">

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => notifOpen ? setNotifOpen(false) : openNotifications()}
            className="relative h-9 w-9 rounded-full flex items-center justify-center text-primary hover:bg-primary/10 transition-colors"
            aria-label="Notificações"
          >
            {/* Filled bell via SVG */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="h-[18px] w-[18px]"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2a7 7 0 0 0-7 7v3.17L3.41 13.76A1 1 0 0 0 4 15.5h16a1 1 0 0 0 .59-1.74L19 12.17V9a7 7 0 0 0-7-7Z" />
              <path d="M10 18a2 2 0 0 0 4 0h-4Z" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-secondary border border-background" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-3 w-80 bg-background/20 backdrop-blur border border-border/40 rounded-2xl shadow-[0_6px_32px_-4px_rgba(71,71,63,0.26),0_2px_8px_-2px_rgba(71,71,63,0.14)] z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-border/40">
                <span className="text-sm font-bold text-foreground">Notificações</span>
              </div>

              <ul className="divide-y divide-border/30 max-h-[320px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {notifications.slice(0, 10).map((n) => (
                  <li
                    key={n.id}
                    className={cn(
                      'flex gap-3 px-4 py-3 cursor-pointer hover:bg-muted/60 transition-colors',
                      !n.read && 'bg-primary/5'
                    )}
                  >
                    <div className="mt-1 shrink-0">
                      {!n.read ? (
                        <span className="block h-2 w-2 rounded-full bg-primary" />
                      ) : (
                        <span className="block h-2 w-2 rounded-full bg-border" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn('text-sm leading-snug', !n.read ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground')}>
                        {n.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{n.body}</p>
                      <p className="text-[11px] text-muted-foreground/60 mt-1">{n.time}</p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Email toggle */}
              <div className="border-t border-border/40 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setPrefs({ emailEnabled: !prefs.emailEnabled })}
                  className="flex w-full items-center justify-between gap-2 group"
                  aria-pressed={prefs.emailEnabled}
                >
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                    <Mail className="h-3 w-3 shrink-0" />
                    Receber no e-mail
                  </div>
                  <div className={cn(
                    'relative h-4 w-7 rounded-full transition-colors duration-200 shrink-0',
                    prefs.emailEnabled ? 'bg-primary' : 'bg-border'
                  )}>
                    <span className={cn(
                      'absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200',
                      prefs.emailEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                    )} />
                  </div>
                </button>
              </div>

            </div>
          )}
        </div>

        {/* Export — only when the active page registers a config */}
        {exportConfig && (
          <ExportMenu
            data={exportConfig.data}
            columns={exportConfig.columns}
            filenameBase={exportConfig.filenameBase}
            title={exportConfig.title}
            merchantName={exportConfig.merchantName}
            period={exportConfig.period}
            marketplace={exportConfig.marketplace}
          />
        )}

        {/* Period selector — only on data pages */}
        {showPeriod && <PeriodSelector />}

        {/* Divider */}
        <div className="hidden sm:block h-6 w-px bg-border mx-2" />

        {/* User Info */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            className="flex items-center gap-1.5 cursor-pointer hover:opacity-80 transition-opacity outline-none"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <div className="h-10 w-10 rounded-full overflow-hidden border-2 border-primary/40 shadow-sm shrink-0 bg-primary/10 flex items-center justify-center text-primary">
              <User className="h-5 w-5" />
            </div>
            <ChevronDown className="h-4 w-4 text-primary/60" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-3 w-48 bg-background/20 backdrop-blur border border-border/40 rounded-2xl shadow-[0_6px_32px_-4px_rgba(71,71,63,0.26),0_2px_8px_-2px_rgba(71,71,63,0.14)] py-1 z-50">
              <div className="px-4 py-2.5 border-b border-border/40">
                <p className="text-sm font-bold text-foreground leading-tight truncate">
                  {user?.name ?? (user?.email ? user.email.split('@')[0] : displayName)}
                </p>
                {roleName && (
                  <p className="text-[10px] font-bold text-primary tracking-wider uppercase mt-0.5">
                    {roleName}
                  </p>
                )}
              </div>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/settings/account');
                }}
                className="w-full text-left px-4 py-2.5 text-sm font-medium hover:bg-primary/20 hover:text-primary flex items-center gap-2.5 transition-colors"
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
