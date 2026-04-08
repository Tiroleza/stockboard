import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Bell } from 'lucide-react';

export default function NotificationsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Notificações</CardTitle>
        <CardDescription>Alertas de margem, falhas de sync e relatórios automáticos.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Bell className="h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Em desenvolvimento</p>
          <p className="text-xs text-muted-foreground max-w-xs">
            Configure limites de alerta por marketplace, frequência de e-mail e notificações de sincronização.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
