import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../firebase';
import { AdminRole, ClubUserView } from '../types';

interface AccountModalProps {
  open: boolean;
  user: ClubUserView | null;
  isOwner: boolean;
  isAdmin: boolean;
  isDemoMode: boolean;
  adminRole: AdminRole | null;
  authError: string | null;
  onClose: () => void;
  onSignInGoogle: (forceSelectAccount?: boolean) => Promise<void>;
  onSignInDemo: (email: string, code: string) => { valid: boolean; error?: string };
  onSignOut: () => Promise<void>;
  onOpenBackoffice: (tab?: 'matches' | 'admins') => void;
  onOpenLegal?: (section: 'terms' | 'privacy') => void;
}

export function AccountModal({
  open,
  user,
  isOwner,
  isAdmin,
  isDemoMode,
  adminRole,
  authError,
  onClose,
  onSignInGoogle,
  onSignInDemo,
  onSignOut,
  onOpenBackoffice,
  onOpenLegal,
}: AccountModalProps) {
  const [demoEmail, setDemoEmail] = useState('');
  const [demoPassword, setDemoPassword] = useState('');
  const [demoError, setDemoError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setDemoError(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, open]);

  if (!open) return null;

  const handleDemoSubmit = (e: FormEvent) => {
    e.preventDefault();
    setDemoError(null);
    const res = onSignInDemo(demoEmail, demoPassword);
    if (!res.valid) {
      setDemoError(res.error || 'Email ou palavra-passe inválidos.');
      return;
    }
    setDemoEmail('');
    setDemoPassword('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#14161B] border border-white/15 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]">
              El Pina d&apos;Or FC · Acesso
            </p>
            <h2
              id="account-modal-title"
              className="font-display text-2xl font-bold text-[#F4F2EC]"
            >
              {user ? 'Sessão do Clube' : 'Conta de Administração & Adeptos'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de conta"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-white/10 text-[#A3A6AE] hover:text-[#F4F2EC] hover:border-white/25 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {(authError || demoError) && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-[#0B0C0E] px-3.5 py-2.5 text-xs text-red-400"
          >
            {demoError || authError}
          </div>
        )}

        {/* Signed Out View */}
        {!user ? (
          <div className="space-y-3.5">
            {/* Credentials Login Card */}
            <div className="rounded-xl border border-[#D4AF37]/45 bg-[#0B0C0E] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] shrink-0">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F4F2EC]">
                    Conta de Administração
                  </p>
                  <p className="text-xs text-[#A3A6AE]">
                    Entra com email e palavra-passe autorizados
                  </p>
                </div>
              </div>

              <form onSubmit={handleDemoSubmit} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    required
                    aria-label="Email da conta"
                    placeholder="Email"
                    value={demoEmail}
                    onChange={(e) => setDemoEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/15 text-xs text-[#F4F2EC] placeholder:text-[#6B707B]"
                  />
                  <input
                    type="password"
                    required
                    aria-label="Palavra-passe da conta"
                    placeholder="Palavra-passe"
                    value={demoPassword}
                    onChange={(e) => setDemoPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/15 text-xs text-[#F4F2EC] placeholder:text-[#6B707B]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  Entrar na Conta
                </button>
              </form>
            </div>

            {/* Google Administration Card */}
            <div className="rounded-xl border border-white/15 bg-[#0B0C0E] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/25 flex items-center justify-center text-[#D4AF37] shrink-0">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F4F2EC]">
                    Administração via Google
                  </p>
                  <p className="text-xs text-[#A3A6AE]">
                    Dono do Clube e equipa autorizada
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onSignInGoogle(true);
                  onClose();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-white/15 bg-[#14161B] text-[#F4F2EC] hover:border-[#D4AF37]/60 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                Entrar na Conta de Administração (Google)
              </button>
            </div>

            {/* Fan Access Card */}
            <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#F4F2EC] shrink-0">
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F4F2EC]">
                    Conta de Adepto
                  </p>
                  <p className="text-xs text-[#A3A6AE]">
                    Votar no Homem do Jogo e reservar na Loja do Clube
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onSignInGoogle(false);
                  onClose();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-white/15 bg-[#14161B] text-[#F4F2EC] hover:border-[#D4AF37]/50 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                Entrar como Adepto (Google)
              </button>
            </div>
          </div>
        ) : isAdmin ? (
          /* Signed In as Admin */
          <div className="space-y-4">
            <div className="rounded-xl border border-[#D4AF37]/40 bg-[#0B0C0E] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  {adminRole || 'Administrador'}
                </span>
                <span className="text-[11px] font-mono text-emerald-400">
                  Sessão Ativa
                </span>
              </div>
              <p className="text-sm font-semibold text-[#F4F2EC]">
                {user.displayName || 'Administrador do Clube'}
              </p>
              <p className="text-xs font-mono text-[#A3A6AE] break-all">
                {user.email}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onOpenBackoffice('matches');
                  onClose();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Abrir Backoffice do Clube
              </button>

              {(isOwner || isDemoMode) && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenBackoffice('admins');
                    onClose();
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-[#D4AF37]/40 bg-[#0B0C0E] text-[#F4F2EC] hover:border-[#D4AF37] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                  Criar ou Gerir Contas de Administração
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    await onSignInGoogle(true);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-white/15 bg-[#0B0C0E] text-[#A3A6AE] hover:text-[#F4F2EC] hover:border-white/30 text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Trocar Conta
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    onClose();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-white/15 bg-[#0B0C0E] text-[#A3A6AE] hover:text-red-400 hover:border-red-500/40 text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sair
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Signed In as Regular Fan */
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F2EC]">
                  <UserCheck className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                  Conta de Adepto
                </span>
                <span className="text-[11px] font-mono text-[#A3A6AE]">
                  Sem acesso Backoffice
                </span>
              </div>
              <p className="text-sm font-semibold text-[#F4F2EC]">
                {user.displayName || 'Adepto do Clube'}
              </p>
              <p className="text-xs font-mono text-[#A3A6AE] break-all">
                {user.email}
              </p>
              <p className="text-xs text-[#A3A6AE] leading-relaxed pt-1">
                Para aceder ao Backoffice, inicia sessão com a conta principal ({ADMIN_EMAIL})
                ou pede ao Dono do Clube para autorizar este email em{' '}
                <strong className="text-[#F4F2EC]">Contas Admin</strong>.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  await onSignInGoogle(true);
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Trocar para Conta de Administração (Google)
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onSignOut();
                  onClose();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B0C0E] text-[#A3A6AE] hover:text-red-400 hover:border-red-500/40 text-xs font-medium transition-colors inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Terminar Sessão
              </button>
            </div>
          </div>
        )}

        {onOpenLegal && (
          <p className="text-[11px] text-[#A3A6AE] text-center pt-1 border-t border-white/10">
            Ao utilizar a conta, aceitas os{' '}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('terms');
              }}
              className="text-[#D4AF37] hover:underline font-medium"
            >
              Termos de Utilização
            </button>{' '}
            e a{' '}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('privacy');
              }}
              className="text-[#D4AF37] hover:underline font-medium"
            >
              Política de Privacidade
            </button>
            .
          </p>
        )}
      </div>
    </div>
  );
}
