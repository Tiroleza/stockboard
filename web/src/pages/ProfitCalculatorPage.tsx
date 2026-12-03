import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const fields = [
  { key: 'price', label: 'Preço de venda (R$)' },
  { key: 'cost', label: 'Custo do produto (R$)' },
  { key: 'fee', label: 'Taxa do marketplace (%)' },
  { key: 'shipping', label: 'Frete pago pelo vendedor (R$)' },
] as const;
const example = { price: '100', cost: '50', fee: '15', shipping: '10' };
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export default function ProfitCalculatorPage() {
  const [values, setValues] = useState(example);
  const numbers = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Number(value.trim().replace(',', '.'))]));
  const valid = fields.every(({ key }) => values[key].trim() !== '' && Number.isFinite(numbers[key]) && numbers[key] >= 0)
    && numbers.price > 0 && numbers.fee <= 100;
  const price = Math.round(numbers.price * 100);
  const cost = Math.round(numbers.cost * 100);
  const shipping = Math.round(numbers.shipping * 100);
  const fee = Math.round(price * numbers.fee / 100);
  const profit = price - cost - shipping - fee;
  const margin = profit / price * 100;

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="text-xl font-bold text-primary">StockBoard</Link>
          <Button variant="outline" asChild><Link to="/">Voltar ao painel</Link></Button>
        </div>
        <header>
          <Calculator className="mb-3 h-8 w-8 text-primary" aria-hidden="true" />
          <h1 className="text-3xl font-bold">Calculadora de lucro</h1>
          <p className="mt-2 text-muted-foreground">Descubra quanto sobra de cada venda antes de anunciar.</p>
          <p className="mt-1 text-sm text-muted-foreground">Sem cadastro. O cálculo acontece neste navegador.</p>
        </header>
        <div className="grid gap-6 md:grid-cols-2">
          <section aria-label="Dados da venda" className="space-y-5 rounded-2xl border bg-card p-6">
            {fields.map(({ key, label }) => (
              <div key={key}>
                <label htmlFor={key} className="mb-2 block text-sm font-medium">{label}</label>
                <Input id={key} inputMode="decimal" value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
              </div>
            ))}
            <Button variant="outline" onClick={() => setValues({ ...example })}>Carregar exemplo</Button>
          </section>
          <section aria-label="Resultado da venda" aria-live="polite" className="rounded-2xl border bg-card p-6">
            {valid ? <>
              <p className="text-sm text-muted-foreground">Lucro estimado por venda</p>
              <p className={`mt-2 text-4xl font-bold ${profit < 0 ? 'text-destructive' : 'text-primary'}`}>{currency.format(profit / 100)}</p>
              <p className="mt-2 font-medium">Margem: {margin.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%</p>
              <p className="mt-4 rounded-lg bg-muted p-3 text-sm">{profit < 0 ? 'Esta venda gera prejuízo. Revise o preço ou os custos.' : profit === 0 ? 'Esta venda cobre os custos, mas não gera lucro.' : 'Esta venda gera lucro considerando os custos informados.'}</p>
              <dl className="mt-6 space-y-3 text-sm">
                {[
                  ['Preço de venda', price], ['Custo do produto', -cost],
                  ['Taxa do marketplace', -fee], ['Frete do vendedor', -shipping],
                ].map(([label, amount]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd>{currency.format(Number(amount) / 100)}</dd></div>)}
              </dl>
              <p className="mt-6 text-xs text-muted-foreground">Lucro = preço − custo − taxa − frete. Estimativa sem impostos ou outros custos não informados.</p>
            </> : <p role="alert" className="text-sm text-destructive">Preencha todos os campos com números positivos ou zero. O preço deve ser maior que zero e a taxa deve ficar entre 0 e 100%.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
