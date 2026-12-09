import { cn } from '@/lib/utils';

// ML handshake icon — the classic Mercado Livre logo
function MercadoLivreIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18.5c-4.69 0-8.5-3.81-8.5-8.5S7.31 3.5 12 3.5s8.5 3.81 8.5 8.5-3.81 8.5-8.5 8.5Z"
        fill="currentColor"
      />
      <path
        d="M8.5 14.5c0-1.1.6-2.1 1.5-2.6-.3-.3-.5-.7-.5-1.2 0-.9.7-1.7 1.6-1.7.4 0 .7.1.9.4.3-.2.6-.4.9-.4.9 0 1.6.8 1.6 1.7 0 .5-.2.9-.5 1.2.9.5 1.5 1.5 1.5 2.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function ShopeeIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 2.25c-1.97 0-3.57 1.46-3.57 3.27h1.2c0-1.14 1.06-2.07 2.37-2.07s2.37.93 2.37 2.07h1.2c0-1.81-1.6-3.27-3.57-3.27Z"
        fill="currentColor"
      />
      <path
        d="M19.5 6.75h-15A1.5 1.5 0 0 0 3 8.25l1.2 10.5A2.25 2.25 0 0 0 6.44 21h11.12a2.25 2.25 0 0 0 2.24-1.95L21 8.55a1.5 1.5 0 0 0-1.5-1.8Zm-3.32 6.05c-.37 2.47-2.24 4.2-4.18 4.2s-3.81-1.73-4.18-4.2a.6.6 0 0 1 .5-.68.6.6 0 0 1 .68.5c.28 1.87 1.64 3.18 3 3.18s2.72-1.31 3-3.18a.6.6 0 0 1 .68-.5.6.6 0 0 1 .5.68Z"
        fill="currentColor"
      />
    </svg>
  );
}

// Brand colors
const ML_COLOR = '#e6b800';     // amarelo Mercado Livre
const SHOPEE_COLOR = '#ee4d2d'; // laranja Shopee

interface MarketplaceToggleProps {
  value: string; // '' = all, 'MERCADO_LIVRE', 'SHOPEE'
  onChange: (value: string) => void;
}

const ITEMS = [
  { key: 'MERCADO_LIVRE', label: 'Mercado Livre', icon: MercadoLivreIcon, color: ML_COLOR },
  { key: 'SHOPEE', label: 'Shopee', icon: ShopeeIcon, color: SHOPEE_COLOR },
] as const;

export function MarketplaceToggle({ value, onChange }: MarketplaceToggleProps) {
  return (
    <div className="inline-flex h-9 items-center rounded-lg border border-input bg-background p-0.5 gap-0.5" role="radiogroup" aria-label="Filtrar por marketplace">
      {ITEMS.map(({ key, label, icon: Icon, color }) => {
        const selected = value === key;
        const active = value === '' || selected;
        return (
          <button
            key={key}
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(selected ? '' : key)}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
              'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
              'active:scale-95',
              selected
                ? 'shadow-xs border'
                : active
                  ? 'hover:bg-muted/60 hover:shadow-xs'
                  : 'opacity-35 hover:opacity-60',
            )}
            style={{
              backgroundColor: selected ? `${color}15` : undefined,
              borderColor: selected ? `${color}40` : undefined,
            }}
          >
            <Icon
              className="h-4 w-4 shrink-0"
              style={{ color }}
            />
            <span
              className="hidden sm:inline"
              style={{ color }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
