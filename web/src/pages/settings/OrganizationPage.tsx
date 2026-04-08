import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, UserPlus, Users, ChevronDown } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// ─── Types & constants ────────────────────────────────────────────────────────

type UserRole = 'OWNER' | 'ASSISTANT';

interface OrgUser {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  createdAt: string;
}

const ROLE_LABEL: Record<UserRole, string> = {
  OWNER: 'Sócio',
  ASSISTANT: 'Funcionário',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sanitize(v: string) {
  return v.trim().replace(/[<>"'&]/g, '');
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-destructive mt-1">{message}</p>;
}

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span className={
      role === 'OWNER'
        ? 'inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary'
        : 'inline-block rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground'
    }>
      {ROLE_LABEL[role]}
    </span>
  );
}

// ─── Role selector ────────────────────────────────────────────────────────────

function RoleSelect({ value, onChange }: { value: UserRole; onChange: (r: UserRole) => void }) {
  return (
    <div className="relative inline-block">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as UserRole)}
        className="appearance-none h-7 pl-2.5 pr-7 text-xs font-medium rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
      >
        <option value="OWNER">Sócio</option>
        <option value="ASSISTANT">Funcionário</option>
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
    </div>
  );
}

// ─── User list ────────────────────────────────────────────────────────────────

function UserList() {
  const currentUser = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data: users, isLoading, isError } = useQuery<OrgUser[]>({
    queryKey: ['org-users'],
    queryFn: async () => {
      const res = await api.get('/users');
      return res.data.data;
    },
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => api.delete(`/users/${userId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-users'] });
      setConfirmDeleteId(null);
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) =>
      api.patch(`/users/${userId}/role`, { role }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['org-users'] }),
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-14 w-full animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (isError) {
    return <p className="text-sm text-destructive">Não foi possível carregar os membros.</p>;
  }

  return (
    <div className="space-y-2">
      {(users ?? []).map((u) => (
        <div key={u.id}>
          <div className="flex items-center gap-3 rounded-lg bg-muted/40 px-4 py-3">
            {/* Info */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-foreground truncate">
                  {u.name ?? u.email.split('@')[0]}
                </span>
                <RoleBadge role={u.role} />
                {u.id === currentUser?.id && (
                  <span className="text-[10px] text-muted-foreground">(você)</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground truncate">{u.email}</p>
            </div>

            {/* Role change — only for other users */}
            {u.id !== currentUser?.id && (
              <RoleSelect
                value={u.role}
                onChange={(role) => roleMutation.mutate({ userId: u.id, role })}
              />
            )}

            {/* Remove */}
            {u.id !== currentUser?.id && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => setConfirmDeleteId(u.id)}
                aria-label={`Remover ${u.email}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>

          {confirmDeleteId === u.id && (
            <div className="rounded-b-lg border border-t-0 border-destructive/30 bg-destructive/5 px-4 py-3 space-y-2">
              <p className="text-xs text-destructive font-medium">
                Remover <strong>{u.name ?? u.email}</strong> da organização?
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setConfirmDeleteId(null)}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-7 text-xs"
                  disabled={removeMutation.isPending}
                  onClick={() => removeMutation.mutate(u.id)}
                >
                  {removeMutation.isPending ? 'Removendo…' : 'Confirmar remoção'}
                </Button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Invite form ──────────────────────────────────────────────────────────────

function InviteForm() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('ASSISTANT');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const inviteMutation = useMutation({
    mutationFn: (payload: { email: string; name?: string; temporaryPassword: string; role: UserRole }) =>
      api.post('/users/invite', payload),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['org-users'] });
      setSuccess(`${vars.email} adicionado como ${ROLE_LABEL[vars.role]}.`);
      setEmail(''); setName(''); setPassword(''); setRole('ASSISTANT');
      setTimeout(() => { setSuccess(''); setOpen(false); }, 3000);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message;
      setError(msg ?? 'Não foi possível adicionar o membro.');
    },
  });

  function validate(): string {
    const e = sanitize(email).toLowerCase();
    if (!e.includes('@')) return 'Informe um e-mail válido.';
    if (password.length < 8) return 'A senha temporária deve ter no mínimo 8 caracteres.';
    return '';
  }

  function handleSubmit() {
    const msg = validate();
    if (msg) { setError(msg); return; }
    setError('');
    inviteMutation.mutate({
      email: sanitize(email).toLowerCase(),
      name: name ? sanitize(name) : undefined,
      temporaryPassword: password,
      role,
    });
  }

  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} className="gap-2">
        <UserPlus className="h-4 w-4" />
        Adicionar membro
      </Button>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-background p-4 space-y-4">
      <p className="text-sm font-semibold text-foreground">Adicionar membro</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="invite-name">Nome (opcional)</Label>
          <Input id="invite-name" value={name} maxLength={50}
            onChange={(e) => { setName(e.target.value); setError(''); }}
            placeholder="Nome do membro" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-email">E-mail</Label>
          <Input id="invite-email" type="email" value={email}
            onChange={(e) => { setEmail(e.target.value); setError(''); }}
            placeholder="membro@empresa.com" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-password">Senha temporária</Label>
          <Input id="invite-password" type="password" value={password}
            onChange={(e) => { setPassword(e.target.value); setError(''); }}
            placeholder="Mínimo 8 caracteres" autoComplete="new-password" />
        </div>
        <div className="space-y-1.5">
          <Label>Nível de acesso</Label>
          <div className="flex gap-2">
            {(['ASSISTANT', 'OWNER'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={[
                  'flex-1 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors',
                  role === r
                    ? r === 'OWNER'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-muted text-foreground'
                    : 'border-border text-muted-foreground hover:bg-muted/60',
                ].join(' ')}
              >
                {ROLE_LABEL[r]}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground">
            {role === 'OWNER' ? 'Acesso total — pode gerenciar membros e configurações.' : 'Acesso básico — visualiza dados e relatórios.'}
          </p>
        </div>
        <div className="sm:col-span-2">
          <p className="text-xs text-muted-foreground">O membro deverá alterar a senha no primeiro acesso.</p>
        </div>
      </div>
      <FieldError message={error} />
      {success && <p className="text-xs text-primary font-medium">{success}</p>}
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={() => { setOpen(false); setError(''); }}>
          Cancelar
        </Button>
        <Button size="sm" onClick={handleSubmit} disabled={inviteMutation.isPending}>
          {inviteMutation.isPending ? 'Adicionando…' : 'Adicionar'}
        </Button>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OrganizationPage() {
  const user = useAuthStore((s) => s.user);

  if (user?.role !== 'OWNER') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Users className="h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Acesso restrito</p>
          <p className="text-xs text-muted-foreground max-w-xs">
            Apenas Sócios podem gerenciar os membros da organização.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">Membros da organização</CardTitle>
            <CardDescription>
              <span className="font-medium text-primary">Sócio</span> — acesso total.{' '}
              <span className="font-medium text-foreground">Funcionário</span> — acesso básico.
            </CardDescription>
          </div>
          <InviteForm />
        </CardHeader>
        <CardContent>
          <UserList />
        </CardContent>
      </Card>
    </div>
  );
}
