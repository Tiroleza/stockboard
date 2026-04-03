import { STRINGS } from '@/lib/constants/strings';

export default function DashboardPage() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-foreground">{STRINGS.dashboard.title}</h1>
      <p className="mt-2 text-muted-foreground">{STRINGS.dashboard.subtitle}</p>
    </div>
  );
}
