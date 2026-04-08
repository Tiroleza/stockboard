import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Globe, Clock, DollarSign, Check } from 'lucide-react';

const STORAGE_KEY = 'stockboard-preferences';

interface Preferences {
  language: string;
  timezone: string;
  currencyFormat: 'br' | 'intl';
}

const DEFAULT_PREFERENCES: Preferences = {
  language: 'pt-BR',
  timezone: 'America/Sao_Paulo',
  currencyFormat: 'br',
};

const TIMEZONES = [
  { value: 'America/Sao_Paulo', label: 'America/Sao_Paulo (Brasília, GMT-3)' },
  { value: 'America/Manaus', label: 'America/Manaus (Manaus, GMT-4)' },
  { value: 'America/Belem', label: 'America/Belem (Belém, GMT-3)' },
  { value: 'America/Recife', label: 'America/Recife (Recife, GMT-3)' },
  { value: 'America/Fortaleza', label: 'America/Fortaleza (Fortaleza, GMT-3)' },
  { value: 'America/Cuiaba', label: 'America/Cuiaba (Cuiabá, GMT-4)' },
  { value: 'America/Rio_Branco', label: 'America/Rio_Branco (Rio Branco, GMT-5)' },
];

function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export default function PreferencesPage() {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPrefs(loadPreferences());
  }, []);

  function handleSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // localStorage may be unavailable in restricted environments
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Preferências</CardTitle>
        <CardDescription>Idioma, fuso horário e formato de moeda.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-8">
        {/* Language */}
        <section aria-labelledby="pref-language-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <h2 id="pref-language-heading" className="text-sm font-medium text-foreground">
              Idioma
            </h2>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="language-select">Idioma da interface</Label>
            <select
              id="language-select"
              value={prefs.language}
              onChange={(e) => setPrefs((p) => ({ ...p, language: e.target.value }))}
              className="flex h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="pt-BR">Português (BR)</option>
              <option value="en" disabled>
                English (em breve)
              </option>
            </select>
          </div>
        </section>

        <div className="border-t border-border" role="separator" />

        {/* Timezone */}
        <section aria-labelledby="pref-timezone-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <h2 id="pref-timezone-heading" className="text-sm font-medium text-foreground">
              Fuso Horário
            </h2>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="timezone-select">Fuso horário para datas e horários</Label>
            <select
              id="timezone-select"
              value={prefs.timezone}
              onChange={(e) => setPrefs((p) => ({ ...p, timezone: e.target.value }))}
              className="flex h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <div className="border-t border-border" role="separator" />

        {/* Currency Format */}
        <section aria-labelledby="pref-currency-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <h2 id="pref-currency-heading" className="text-sm font-medium text-foreground">
              Formato de Moeda
            </h2>
          </div>

          <fieldset className="space-y-2">
            <legend className="sr-only">Escolha o formato de moeda preferido</legend>

            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-accent/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <input
                type="radio"
                name="currencyFormat"
                value="br"
                checked={prefs.currencyFormat === 'br'}
                onChange={() => setPrefs((p) => ({ ...p, currencyFormat: 'br' }))}
                className="h-4 w-4 accent-primary"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-foreground">R$ 1.234,56</span>
                <span className="block text-xs text-muted-foreground">Padrão brasileiro</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-accent/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <input
                type="radio"
                name="currencyFormat"
                value="intl"
                checked={prefs.currencyFormat === 'intl'}
                onChange={() => setPrefs((p) => ({ ...p, currencyFormat: 'intl' }))}
                className="h-4 w-4 accent-primary"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-foreground">R$ 1,234.56</span>
                <span className="block text-xs text-muted-foreground">Formato internacional</span>
              </span>
            </label>
          </fieldset>
        </section>

        {/* Save */}
        <div className="flex items-center gap-3 pt-2">
          <Button onClick={handleSave} disabled={saved}>
            {saved ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Salvo!
              </>
            ) : (
              'Salvar preferências'
            )}
          </Button>

          {saved && (
            <p role="status" aria-live="polite" className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
              Preferências salvas com sucesso.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
