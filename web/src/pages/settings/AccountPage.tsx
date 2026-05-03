import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// ─── helpers ──────────────────────────────────────────────────────────────────

function sanitize(value: string): string {
  return value.trim().replace(/[<>"'&]/g, '');
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-destructive mt-1">{message}</p>;
}

type UserRole = 'OWNER' | 'ASSISTANT';
type EmailStep = 'idle' | 'requested' | 'confirmed';

const ROLE_LABEL: Record<UserRole, string> = {
  OWNER: 'Sócio',
  ASSISTANT: 'Funcionário',
};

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

// ─── Profile section (name + email change inline) ────────────────────────────

function ProfileSection() {
  const user = useAuthStore((s) => s.user);
  const setUserName = useAuthStore((s) => s.setUserName);

  // Name state — seed from store, then sync from API on mount
  const [name, setName] = useState(user?.name ?? user?.email?.split('@')[0] ?? '');

  useEffect(() => {
    api.get('/users/me').then((res) => {
      const fetched: string | null = res.data?.data?.name ?? null;
      if (fetched) {
        setName(fetched);
        setUserName(fetched);
      }
    }).catch(() => {});
  }, [setUserName]);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameError, setNameError] = useState('');
  const [nameSuccess, setNameSuccess] = useState(false);

  // Email change state
  const [emailStep, setEmailStep] = useState<EmailStep>('idle');
  const [newEmail, setNewEmail] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [currentEmail, setCurrentEmail] = useState(user?.email ?? '');

  async function handleSaveName() {
    const clean = sanitize(name);
    if (!clean) { setNameError('Nome é obrigatório.'); return; }
    if (clean.length > 50) { setNameError('Máximo 50 caracteres.'); return; }
    setNameError('');
    setNameSaving(true);
    try {
      await api.patch('/users/me/name', { name: clean });
      setUserName(clean);
      setNameSuccess(true);
      setTimeout(() => setNameSuccess(false), 3000);
    } catch {
      setNameError('Não foi possível salvar o nome.');
    } finally {
      setNameSaving(false);
    }
  }

  async function handleEmailRequest() {
    setEmailError('');
    setEmailLoading(true);
    try {
      const res = await api.post('/users/me/email-change-request', {});
      setDevCode(res.data?.data?.devCode ?? '');
      setEmailStep('requested');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message;
      setEmailError(msg ?? 'Não foi possível enviar o código.');
    } finally {
      setEmailLoading(false);
    }
  }

  async function handleEmailConfirm() {
    const cleanCode = sanitize(code);
    const cleanEmail = sanitize(newEmail).toLowerCase();
    if (cleanCode.length !== 6) { setEmailError('O código deve ter 6 dígitos.'); return; }
    if (!cleanEmail.includes('@')) { setEmailError('Informe um e-mail válido.'); return; }
    if (cleanEmail === currentEmail) { setEmailError('O novo e-mail deve ser diferente do atual.'); return; }
    setEmailError('');
    setEmailLoading(true);
    try {
      await api.post('/users/me/email-change-confirm', { code: cleanCode, newEmail: cleanEmail });
      setCurrentEmail(cleanEmail);
      setEmailStep('confirmed');
      setNewEmail(''); setCode(''); setDevCode('');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message;
      setEmailError(msg ?? 'Código inválido ou expirado.');
    } finally {
      setEmailLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0 p-4 pb-3">
        <div className="space-y-0.5">
          <CardTitle className="text-base font-semibold">Perfil</CardTitle>
          <CardDescription>Nome de exibição e e-mail da conta.</CardDescription>
        </div>
        {user?.role && (
          <div className="flex flex-col items-end gap-1 shrink-0">
            <RoleBadge role={user.role as UserRole} />
            <span className="text-[10px] text-muted-foreground">
              {user.role === 'OWNER' ? 'Acesso total' : 'Acesso básico'}
            </span>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-1 p-4 pt-0">
        {/* Name */}
        <div className="space-y-1">
          <Label htmlFor="display-name">Nome</Label>
          <Input
            id="display-name"
            value={name}
            maxLength={50}
            onChange={(e) => { setName(e.target.value); setNameSuccess(false); }}
          />
          <FieldError message={nameError} />
          <div className="flex items-center justify-end gap-3 pt-0.5">
            {nameSuccess && <span className="text-xs text-primary font-medium">Nome salvo!</span>}
            <Button size="sm" onClick={handleSaveName} disabled={nameSaving}>
              {nameSaving ? 'Salvando…' : 'Salvar nome'}
            </Button>
          </div>
        </div>

        {/* Email */}
        <div className="space-y-1">
          <Label htmlFor="email-display">E-mail</Label>
          <Input
            id="email-display"
            type="email"
            value={currentEmail}
            disabled
            className="bg-muted/50"
          />

          {/* Email change — inline below the field */}
          {emailStep === 'idle' && (
            <div className="flex items-center justify-end gap-3 mt-3">
              <FieldError message={emailError} />
              <Button size="sm" onClick={handleEmailRequest} disabled={emailLoading}>
                {emailLoading ? 'Enviando…' : 'Alterar e-mail'}
              </Button>
            </div>
          )}

          {emailStep === 'requested' && (
            <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-3 space-y-3 mt-2">
              <p className="text-xs text-muted-foreground">
                Código enviado para <strong>{currentEmail}</strong> — válido por 15 min.
                Informe o código recebido e o seu novo e-mail.
              </p>
              <div className="space-y-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Código (6 dígitos)"
                  value={code}
                  onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setEmailError(''); }}
                  className="h-8 text-sm tracking-[0.3em] font-mono"
                />
                <Input
                  type="email"
                  placeholder="Novo e-mail"
                  value={newEmail}
                  onChange={(e) => { setNewEmail(e.target.value); setEmailError(''); }}
                  className="h-8 text-sm"
                />
              </div>
              {devCode && (
                <div className="rounded border border-amber-200 bg-amber-50 px-2 py-1.5">
                  <p className="text-xs font-mono text-amber-800">
                    <span className="font-semibold">[DEV]</span> Código: <span className="font-bold">{devCode}</span>
                  </p>
                </div>
              )}
              <FieldError message={emailError} />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleEmailConfirm}
                  disabled={emailLoading || code.length !== 6 || !newEmail}
                >
                  {emailLoading ? 'Confirmando…' : 'Confirmar alteração'}
                </Button>
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => { setEmailStep('idle'); setCode(''); setNewEmail(''); setEmailError(''); }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {emailStep === 'confirmed' && (
            <p className="text-xs text-primary font-medium mt-1">E-mail atualizado com sucesso!</p>
          )}
        </div>

      </CardContent>
    </Card>
  );
}

// ─── Password section ─────────────────────────────────────────────────────────

function PasswordSection() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  function validate(): string {
    if (!current) return 'Informe a senha atual.';
    if (next.length < 8) return 'A nova senha deve ter no mínimo 8 caracteres.';
    if (next !== confirm) return 'As senhas não coincidem.';
    if (current === next) return 'A nova senha deve ser diferente da atual.';
    return '';
  }

  async function handleSave() {
    const msg = validate();
    if (msg) { setError(msg); return; }
    setError('');
    setSaving(true);
    try {
      await api.patch('/users/me/password', { currentPassword: current, newPassword: next });
      setCurrent(''); setNext(''); setConfirm('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message;
      setError(msg ?? 'Não foi possível alterar a senha.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="p-4 pb-3">
        <CardTitle className="text-base font-semibold">Alterar senha</CardTitle>
        <CardDescription>Mínimo 8 caracteres. Todas as sessões serão encerradas após a troca.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0">
        <div className="space-y-1">
          <Label htmlFor="current-password">Senha atual</Label>
          <Input id="current-password" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="new-password">Nova senha</Label>
          <Input id="new-password" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="confirm-password">Confirmar nova senha</Label>
          <Input id="confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        </div>
        <FieldError message={error} />
        <div className="flex items-center justify-end gap-3">
          {success && <span className="text-xs text-primary font-medium">Senha alterada! Faça login novamente se necessário.</span>}
          <Button size="sm" onClick={handleSave} disabled={saving || !current || !next || !confirm}>
            {saving ? 'Salvando…' : 'Alterar senha'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Delete account section ───────────────────────────────────────────────────

type DeleteStep = 'idle' | 'confirm1' | 'confirm2';

function DeleteSection() {
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const navigate = useNavigate();
  const isOwner = user?.role === 'OWNER';

  const [step, setStep] = useState<DeleteStep>('idle');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleDelete() {
    setLoading(true);
    setError('');
    try {
      await api.delete('/users/me');
      clearAuth();
      navigate('/login', { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message;
      setError(msg ?? 'Não foi possível excluir a conta.');
      setStep('idle');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border-destructive/30">
      <CardHeader className="p-4 pb-3">
        <CardTitle className="text-base font-semibold text-destructive">Zona de perigo</CardTitle>
        <CardDescription>Esta ação é permanente e não pode ser desfeita.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0">
        {step === 'idle' && (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Excluir minha conta</p>
              <p className="text-xs text-muted-foreground">
                {isOwner
                  ? 'Remove você, todos os membros da organização e todos os dados.'
                  : 'Remove apenas sua conta. A organização permanece intacta.'}
              </p>
            </div>
            <Button variant="destructive" size="sm" onClick={() => setStep('confirm1')}>
              Excluir conta
            </Button>
          </div>
        )}

        {step === 'confirm1' && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 space-y-3">
            <p className="text-sm font-semibold text-destructive">Tem certeza?</p>
            <p className="text-sm text-muted-foreground">
              {isOwner
                ? 'Sua conta e todos os dados da organização serão excluídos permanentemente.'
                : 'Sua conta será excluída permanentemente. Esta ação não pode ser desfeita.'}
            </p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setStep('idle')}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => isOwner ? setStep('confirm2') : handleDelete()}
                disabled={loading}
              >
                Sim, excluir
              </Button>
            </div>
          </div>
        )}

        {step === 'confirm2' && (
          <div className="rounded-lg border border-destructive bg-destructive/10 p-4 space-y-3">
            <p className="text-sm font-bold text-destructive">Atenção: você é o proprietário</p>
            <p className="text-sm text-muted-foreground">
              Ao excluir sua conta, <strong>todos os projetos, pedidos, conexões com marketplaces e membros da organização</strong> serão permanentemente removidos do banco de dados. Esta operação é <strong>irreversível</strong>.
            </p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setStep('idle')}>
                Cancelar
              </Button>
              <Button variant="destructive" size="sm" onClick={handleDelete} disabled={loading}>
                {loading ? 'Excluindo…' : 'Entendo — excluir tudo'}
              </Button>
            </div>
          </div>
        )}

        <FieldError message={error} />
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AccountPage() {
  return (
    <div className="space-y-3">
      <ProfileSection />
      <PasswordSection />
      <DeleteSection />
    </div>
  );
}
