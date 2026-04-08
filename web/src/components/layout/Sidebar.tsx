import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, BarChart2, Plug, HelpCircle, Settings, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STRINGS } from '@/lib/constants/strings';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: STRINGS.nav.dashboard, icon: LayoutDashboard },
  { to: '/orders', label: STRINGS.nav.orders, icon: ShoppingCart },
  { to: '/reconciliation', label: STRINGS.nav.reconciliation, icon: BarChart2 },
  { to: '/connections', label: STRINGS.nav.connections, icon: Plug },
  { to: '/logs', label: 'Logs', icon: Activity },
];

interface SidebarProps {
  onNavClick?: () => void;
  onSupportClick?: () => void;
}

export function Sidebar({ onNavClick, onSupportClick }: SidebarProps) {

  return (
    <nav
      className="flex h-full flex-col bg-transparent relative"
      aria-label="Navegação principal"
    >
      {/* Navigation links */}
      <ul className="flex-1 overflow-y-auto px-2 py-6 space-y-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]" role="list">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              onClick={onNavClick}
              className={({ isActive }) =>
                cn(
                  'flex w-full items-center rounded-xl p-2.5 text-base font-semibold transition-all duration-200 overflow-hidden',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-primary/20 hover:text-primary hover:shadow-sm',
                )
              }
              aria-current={undefined}
            >
              <div className="flex items-center justify-center w-[26px] shrink-0">
                <Icon className="h-[22px] w-[22px]" strokeWidth={2.25} aria-hidden="true" />
              </div>
              <span className={cn(
                "ml-3.5 whitespace-nowrap transition-opacity duration-300 tracking-wide",
                "opacity-100 lg:opacity-0 lg:group-hover/sidebar:opacity-100"
              )}>
                {label}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>

      {/* Bottom Actions */}
      <div className="mt-auto px-2 py-6 space-y-2 border-t border-border/10">
        <NavLink
          to="/settings"
          onClick={onNavClick}
          className={({ isActive }) =>
            cn(
              'flex w-full items-center rounded-xl p-2.5 text-base font-semibold transition-all duration-200 overflow-hidden',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
              isActive
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-primary/20 hover:text-primary hover:shadow-sm',
            )
          }
        >
          <div className="flex items-center justify-center w-[26px] shrink-0">
            <Settings className="h-[22px] w-[22px]" strokeWidth={2.25} aria-hidden="true" />
          </div>
          <span className={cn(
            "ml-3.5 whitespace-nowrap transition-opacity duration-300 tracking-wide",
            "opacity-100 lg:opacity-0 lg:group-hover/sidebar:opacity-100"
          )}>
            Configurações
          </span>
        </NavLink>

        <button
          onClick={onSupportClick}
          className={cn(
            'flex w-full items-center rounded-xl p-2.5 text-base font-semibold transition-all duration-200 overflow-hidden',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
            'text-muted-foreground hover:bg-accent hover:text-accent-foreground hover:shadow-sm'
          )}
          aria-label="Suporte"
        >
          <div className="flex items-center justify-center w-[26px] shrink-0">
            <HelpCircle className="h-[22px] w-[22px]" strokeWidth={2.25} aria-hidden="true" />
          </div>
          <span className={cn(
            "ml-3.5 whitespace-nowrap transition-opacity duration-300 tracking-wide",
            "opacity-100 lg:opacity-0 lg:group-hover/sidebar:opacity-100"
          )}>
            Suporte
          </span>
        </button>
      </div>
    </nav>
  );
}
