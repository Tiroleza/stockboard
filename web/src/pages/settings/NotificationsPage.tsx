import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useNotifPrefs, type NotifPrefs } from '@/hooks/useNotifPrefs';
import { Mail, Bell } from 'lucide-react';

// ─── Toggle row ───────────────────────────────────────────────────────────────

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        'flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left transition-colors',
        disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-muted/50 cursor-pointer',
      )}
      aria-pressed={checked}
      disabled={disabled}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground leading-snug">{label}</p>
        {description && (
          <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{description}</p>
        )}
      </div>
      <div
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-primary' : 'bg-border',
        )}
      >
        <span
          className={cn(
            'absolute top-1 h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200',
            checked ? 'translate-x-5' : 'translate-x-1',
          )}
        />
      </div>
    </button>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-1">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <span className="text-sm font-semibold text-foreground">{title}</span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const { prefs, setPrefs } = useNotifPrefs();

  function toggle(key: keyof NotifPrefs) {
    setPrefs({ [key]: !prefs[key] } as Partial<NotifPrefs>);
  }

  return (
    <div className="space-y-3">
      {/* E-mail */}
      <Card>
        <CardHeader className="p-4 pb-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-base font-semibold">Notificações por e-mail</CardTitle>
              <CardDescription>Escolha quais eventos geram um e-mail para você.</CardDescription>
            </div>
            {/* Master toggle */}
            <button
              type="button"
              onClick={() => toggle('emailEnabled')}
              className="flex items-center gap-2 shrink-0 group mt-0.5"
              aria-pressed={prefs.emailEnabled}
            >
              <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                {prefs.emailEnabled ? 'Ativo' : 'Inativo'}
              </span>
              <div
                className={cn(
                  'relative h-5 w-9 rounded-full transition-colors duration-200',
                  prefs.emailEnabled ? 'bg-primary' : 'bg-border',
                )}
              >
                <span
                  className={cn(
                    'absolute top-1 h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200',
                    prefs.emailEnabled ? 'translate-x-5' : 'translate-x-1',
                  )}
                />
              </div>
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-2 space-y-0.5">
          <SectionHeader icon={Mail} title="Receber e-mail quando" />
          <ToggleRow
            label="Novo acesso à conta"
            description="E-mail de alerta toda vez que sua conta for acessada."
            checked={prefs.emailLoginAlert}
            onChange={(v) => setPrefs({ emailLoginAlert: v })}
            disabled={!prefs.emailEnabled}
          />
          <ToggleRow
            label="Alerta de margem baixa"
            description="Produto ou canal com margem abaixo do limite configurado."
            checked={prefs.emailMarginAlert}
            onChange={(v) => setPrefs({ emailMarginAlert: v })}
            disabled={!prefs.emailEnabled}
          />
          <ToggleRow
            label="Falha de sincronização"
            description="Erro ao importar pedidos de um marketplace por 3 ciclos consecutivos."
            checked={prefs.emailSyncFailure}
            onChange={(v) => setPrefs({ emailSyncFailure: v })}
            disabled={!prefs.emailEnabled}
          />
          <ToggleRow
            label="Reconciliação concluída"
            description="Ciclo de conciliação de pagamentos finalizado com sucesso."
            checked={prefs.emailReconciliation}
            onChange={(v) => setPrefs({ emailReconciliation: v })}
            disabled={!prefs.emailEnabled}
          />
          <ToggleRow
            label="Novos pedidos importados"
            description="Lote de pedidos sincronizados de qualquer marketplace."
            checked={prefs.emailNewOrders}
            onChange={(v) => setPrefs({ emailNewOrders: v })}
            disabled={!prefs.emailEnabled}
          />
        </CardContent>
      </Card>

      {/* In-app */}
      <Card>
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-base font-semibold">Notificações no painel</CardTitle>
          <CardDescription>O que aparece no sino de notificações.</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-2 space-y-0.5">
          <SectionHeader icon={Bell} title="Mostrar no painel" />
          <ToggleRow
            label="Alertas de margem"
            description="Produto ou canal com margem abaixo do limite."
            checked={prefs.panelMarginAlert}
            onChange={(v) => setPrefs({ panelMarginAlert: v })}
          />
          <ToggleRow
            label="Sincronizações concluídas"
            description="Confirmação de importação de novos pedidos."
            checked={prefs.panelSyncDone}
            onChange={(v) => setPrefs({ panelSyncDone: v })}
          />
          <ToggleRow
            label="Reconciliações"
            description="Resultado do ciclo de conciliação de pagamentos."
            checked={prefs.panelReconciliation}
            onChange={(v) => setPrefs({ panelReconciliation: v })}
          />
        </CardContent>
      </Card>
    </div>
  );
}
