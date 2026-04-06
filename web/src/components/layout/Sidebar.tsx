import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, BarChart2, Plug } from 'lucide-react';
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
];

interface SidebarProps {
  onNavClick?: () => void;
}

export function Sidebar({ onNavClick }: SidebarProps) {
  return (
    <nav
      className="flex h-full flex-col bg-surface-dim"
      aria-label="Navegação principal"
    >
      {/* Brand */}
      <div className="flex h-16 items-center px-6">
        <span className="text-lg font-bold text-foreground font-manrope">{STRINGS.app.name}</span>
      </div>

      {/* Navigation links */}
      <ul className="flex-1 overflow-y-auto px-3 py-4 space-y-1" role="list">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              onClick={onNavClick}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )
              }
              aria-current={undefined}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
