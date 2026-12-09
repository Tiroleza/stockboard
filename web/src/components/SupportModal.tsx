import { useEffect, useRef, useState } from 'react';
import { X, Mail, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

interface SupportModalProps {
  open: boolean;
  onClose: () => void;
}

const SUBJECTS = [
  'Dúvida técnica',
  'Problema com marketplace',
  'Relatórios e exportações',
  'Conta e faturamento',
  'Outro',
];

export function SupportModal({ open, onClose }: SupportModalProps) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const backdropRef = useRef<HTMLDivElement>(null);

  // Close on Esc
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Prevent body scroll while open
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  function handleSend() {
    const sub = encodeURIComponent(`[StockBoard Suporte] ${subject || 'Contato'}`);
    const body = encodeURIComponent(message);
    window.location.href = `mailto:suporte@stockboard.com?subject=${sub}&body=${body}`;
    onClose();
  }

  function handleBackdropClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === backdropRef.current) onClose();
  }

  return (
    <div
      ref={backdropRef}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-md"
      aria-modal="true"
      role="dialog"
      aria-label="Suporte"
    >
      <div className="relative w-full max-w-md mx-4 rounded-2xl bg-background/20 backdrop-blur-xl border border-border/40 shadow-[0_6px_32px_-4px_rgba(71,71,63,0.26),0_2px_8px_-2px_rgba(71,71,63,0.14)] animate-in fade-in-0 zoom-in-95 duration-200">

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border/40">
          <div className="flex items-center gap-2.5">
            <div className="h-2 w-2 rounded-full bg-primary" />
            <h2 className="font-manrope text-base font-bold text-foreground">Suporte StockBoard</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-muted-foreground">
            Olá! Como podemos ajudar?
          </p>

          {/* Subject */}
          <div className="space-y-1.5">
            <Label htmlFor="support-subject">Assunto</Label>
            <div className="relative">
              <select
                id="support-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full h-9 appearance-none rounded-md border border-input bg-background px-3 pr-8 text-sm text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="">Selecione um assunto…</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">▾</span>
            </div>
          </div>

          {/* Message */}
          <div className="space-y-1.5">
            <Label htmlFor="support-message">Mensagem</Label>
            <textarea
              id="support-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Descreva sua dúvida ou problema com o máximo de detalhes possível…"
              className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 space-y-4">
          <div className="rounded-lg bg-muted/60 px-4 py-3 space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>suporte@stockboard.com</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Respondemos em até 24h úteis</span>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={handleSend}
              disabled={!subject || !message.trim()}
            >
              Enviar mensagem
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
