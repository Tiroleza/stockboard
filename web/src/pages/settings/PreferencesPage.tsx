import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SlidersHorizontal } from 'lucide-react';

export default function PreferencesPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Preferências</CardTitle>
        <CardDescription>Tema, idioma e formato de dados.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <SlidersHorizontal className="h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Em desenvolvimento</p>
          <p className="text-xs text-muted-foreground max-w-xs">
            Tema escuro/claro, fuso horário, formato de moeda e idioma estarão disponíveis em breve.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
