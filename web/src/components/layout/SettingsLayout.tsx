import { NavLink, Outlet } from 'react-router-dom';
import { User, SlidersHorizontal, Bell, Shield, CreditCard, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const SETTINGS_NAV = [
  { to: '/settings/account',       label: 'Conta',          icon: User },
  { to: '/settings/organization',  label: 'Organização',    icon: Building2 },
  { to: '/settings/preferences',   label: 'Preferências',   icon: SlidersHorizontal },
  { to: '/settings/notifications', label: 'Notificações',   icon: Bell },
  { to: '/settings/security',      label: 'Segurança',      icon: Shield },
  { to: '/settings/billing',       label: 'Plano',          icon: CreditCard },
];

export function SettingsLayout() {
  return (
    <div className="space-y-6 md:pt-2">
      {/* Page header */}
      <div>
        <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">
          Configurações
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie sua conta, preferências e integrações.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Settings sidebar */}
        <aside className="w-full shrink-0 lg:w-52">
          <nav aria-label="Menu de configurações">
            <ul className="flex flex-row gap-1 overflow-x-auto lg:flex-col lg:overflow-x-visible" role="list">
              {SETTINGS_NAV.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        {/* Page content */}
        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
