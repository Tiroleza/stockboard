import { useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { VariantA } from '@/components/connections/VariantA';
import { VariantB } from '@/components/connections/VariantB';
import { VariantC } from '@/components/connections/VariantC';

type Variant = 'a' | 'b' | 'c';

const VARIANT_LABEL: Record<Variant, string> = {
  a: 'A · Dashboard',
  b: 'B · Timeline',
  c: 'C · Pulse',
};

function isVariant(v: string | null): v is Variant {
  return v === 'a' || v === 'b' || v === 'c';
}

function VariantSwitcher({
  value,
  onChange,
}: {
  value: Variant;
  onChange: (v: Variant) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Variação de layout"
      className="inline-flex h-9 items-center rounded-lg border border-input bg-background p-0.5 gap-0.5"
    >
      {(['a', 'b', 'c'] as Variant[]).map((v) => {
        const selected = value === v;
        return (
          <button
            key={v}
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(v)}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-semibold transition-all',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              selected
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {VARIANT_LABEL[v]}
          </button>
        );
      })}
    </div>
  );
}

export default function ConnectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const vParam = searchParams.get('v');
  const variant: Variant = isVariant(vParam) ? vParam : 'a';

  function setVariant(v: Variant) {
    const next = new URLSearchParams(searchParams);
    next.set('v', v);
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">
            Conexões
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saúde e atividade de cada marketplace conectado — sync, cota, token e últimos erros.
          </p>
        </div>
        <VariantSwitcher value={variant} onChange={setVariant} />
      </div>

      {/* Active variant */}
      {variant === 'a' && <VariantA />}
      {variant === 'b' && <VariantB />}
      {variant === 'c' && <VariantC />}
    </div>
  );
}
