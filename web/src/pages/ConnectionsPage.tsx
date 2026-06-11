import { ConnectionsPulse } from '@/components/connections/ConnectionsPulse';

export default function ConnectionsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">
          Conexões
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Saúde e atividade de cada marketplace conectado — sync, cota, token e últimos erros.
        </p>
      </div>

      <ConnectionsPulse />
    </div>
  );
}
