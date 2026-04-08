import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CreditCard } from 'lucide-react';

export default function BillingPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Plano & Faturamento</CardTitle>
        <CardDescription>Seu plano atual, histórico de faturas e método de pagamento.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <CreditCard className="h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Em desenvolvimento</p>
          <p className="text-xs text-muted-foreground max-w-xs">
            Visualize seu plano, faça upgrade e gerencie o método de cobrança.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
