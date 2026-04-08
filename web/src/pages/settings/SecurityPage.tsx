import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield } from 'lucide-react';

export default function SecurityPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Segurança</CardTitle>
        <CardDescription>Autenticação em dois fatores, sessões ativas e log de auditoria.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Shield className="h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Em desenvolvimento</p>
          <p className="text-xs text-muted-foreground max-w-xs">
            Gerencie 2FA, visualize sessões abertas e consulte o histórico de acessos à sua conta.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
