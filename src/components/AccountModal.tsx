import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AdminRole, ClubUserView } from '../types';
import { EmailAuthMode, validateEmailAuthInput } from '../utils/clubLogic';

interface AccountModalProps {
  open: boolean;
  user: ClubUserView | null;
  isOwner: boolean;
  isAdmin: boolean;
  adminRole: AdminRole | null;
  authError: string | null;
  onClearAuthError: () => void;
  onClose: () => void;
  onSignInGoogle: (forceSelectAccount?: boolean) => Promise<boolean>;
  onSignInWithEmail: (email: string, password: string) => Promise<boolean>;
  onRegisterWithEmail: (
    displayName: string,
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; verificationSent?: boolean }>;
  onSendResetPasswordEmail: (email: string) => Promise<boolean>;
  onResendVerification: () => Promise<boolean>;
  onRefreshAuthUser: () => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onOpenBackoffice: (tab?: 'matches' | 'squad' | 'admins') => void;
  onOpenLegal?: (section: 'terms' | 'privacy') => void;
}

export function AccountModal({
  open,
  user,
  isOwner,
  isAdmin,
  adminRole,
  authError,
  onClearAuthError,
  onClose,
  onSignInGoogle,
  onSignInWithEmail,
  onRegisterWithEmail,
  onSendResetPasswordEmail,
  onResendVerification,
  onRefreshAuthUser,
  onSignOut,
  onOpenBackoffice,
  onOpenLegal,
}: AccountModalProps) {
  const [authMode, setAuthMode] = useState<EmailAuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, open]);

  useEffect(() => {
    if (!open) {
      setLocalError(null);
      setStatusMessage(null);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    }
  }, [open]);

  if (!open) return null;

  const switchAuthMode = (nextMode: EmailAuthMode) => {
    setAuthMode(nextMode);
    setLocalError(null);
    setStatusMessage(null);
    onClearAuthError();
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setStatusMessage(null);
    onClearAuthError();
    setSubmitting(true);
    try {
      const ok = await onSignInGoogle(true);
      if (ok) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusMessage(null);
    onClearAuthError();

    const check = validateEmailAuthInput({
      mode: authMode,
      displayName,
      email,
      password,
      confirmPassword,
    });

    if (!check.valid || !check.data) {
      setLocalError(check.error || 'Verifica os dados introduzidos.');
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === 'login') {
        const ok = await onSignInWithEmail(check.data.email, check.data.password);
        if (ok) {
          onClose();
        }
      } else if (authMode === 'register') {
        const res = await onRegisterWithEmail(
          check.data.displayName,
          check.data.email,
          check.data.password,
        );
        if (res.ok) {
          setPassword('');
          setConfirmPassword('');
          setStatusMessage(
            res.verificationSent
              ? 'Conta criada! Enviámos um email de verificação para a tua caixa de correio.'
              : 'Conta criada com sucesso!',
          );
        }
      } else {
        const sent = await onSendResetPasswordEmail(check.data.email);
        if (sent) {
          setStatusMessage(
            'Email de recuperação enviado. Verifica a tua caixa de entrada (e spam) para definir uma nova palavra-passe.',
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const visibleError = localError || authError;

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
              El Pina d&apos;Or FC · Conta
            </p>
            <h2
              id="account-modal-title"
              className="font-display text-2xl font-bold text-[#F4F2EC]"
            >
              {user
                ? 'Sessão Ativa'
                : authMode === 'register'
                  ? 'Criar Conta de Adepto'
                  : authMode === 'reset'
                    ? 'Recuperar Palavra-passe'
                    : 'Entrar na App do Clube'}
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

        {visibleError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-[#0B0C0E] px-3.5 py-2.5 text-xs text-red-400"
          >
            {visibleError}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/40 bg-[#0B0C0E] px-3.5 py-2.5 text-xs text-emerald-300"
          >
            {statusMessage}
          </div>
        )}

        {/* Signed Out View: Google + Email/Password + Create Account */}
        {!user ? (
          <div className="space-y-3.5">
            {/* Mode Switcher: Entrar / Criar Conta */}
            {authMode !== 'reset' && (
              <div
                role="tablist"
                aria-label="Modo de autenticação"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0C0E] border border-white/10"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  onClick={() => switchAuthMode('login')}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                    authMode === 'login'
                      ? 'bg-[#D4AF37] text-[#0B0C0E]'
                      : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Entrar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  onClick={() => switchAuthMode('register')}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                    authMode === 'register'
                      ? 'bg-[#D4AF37] text-[#0B0C0E]'
                      : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Criar Conta
                </button>
              </div>
            )}

            <div className="rounded-xl border border-white/15 bg-[#0B0C0E] p-4 space-y-3.5">
              {authMode !== 'reset' && (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGoogleSignIn}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F4F2EC] text-[#0B0C0E] hover:bg-white disabled:opacity-50 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                    {authMode === 'register'
                      ? 'Criar ou Entrar com Google'
                      : 'Entrar com Google'}
                  </button>

                  <div className="flex items-center gap-3 text-[11px] text-[#A3A6AE]">
                    <span className="h-px flex-1 bg-white/10" />
                    <span>ou com email e palavra-passe</span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                </>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-3" noValidate>
                {authMode === 'register' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-display-name" className="block text-xs text-[#A3A6AE]">
                      Nome completo
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Ex: Tiago Ferreira"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="auth-email" className="block text-xs text-[#A3A6AE]">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    placeholder="adepto@exemplo.pt"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                  />
                </div>

                {authMode !== 'reset' && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="auth-password" className="block text-xs text-[#A3A6AE]">
                        Palavra-passe
                      </label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchAuthMode('reset')}
                          className="text-[11px] text-[#D4AF37] hover:underline font-medium"
                        >
                          Esqueci-me da palavra-passe
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          authMode === 'register' ? 'new-password' : 'current-password'
                        }
                        placeholder={
                          authMode === 'register'
                            ? 'Mínimo 6 caracteres'
                            : 'Introduz a palavra-passe'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full min-h-[44px] pl-3 pr-11 rounded-lg bg-[#14161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? 'Ocultar palavra-passe'
                            : 'Mostrar palavra-passe'
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-md text-[#A3A6AE] hover:text-[#F4F2EC]"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {authMode === 'register' && (
                  <div className="space-y-1">
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs text-[#A3A6AE]"
                    >
                      Confirmar palavra-passe
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Repete a palavra-passe"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] disabled:opacity-50 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                >
                  {authMode === 'register' ? (
                    <>
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      {submitting ? 'A criar conta...' : 'Criar Conta'}
                    </>
                  ) : authMode === 'reset' ? (
                    <>
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      {submitting ? 'A enviar...' : 'Enviar Email de Recuperação'}
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      {submitting ? 'A entrar...' : 'Entrar com Email'}
                    </>
                  )}
                </button>

                {authMode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchAuthMode('login')}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-white/10 text-xs font-medium text-[#A3A6AE] hover:text-[#F4F2EC] transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Voltar ao início de sessão
                  </button>
                )}
              </form>

              <p className="text-[11px] text-[#A3A6AE] leading-relaxed">
                Cria conta para votar no Homem do Jogo e guardar reservas na Loja do Clube. O Backoffice é exclusivo de contas autorizadas pela direção.
              </p>
            </div>
          </div>
        ) : isAdmin ? (
          /* Signed In as Verified Admin / Owner */
          <div className="space-y-4">
            <div className="rounded-xl border border-[#D4AF37]/40 bg-[#0B0C0E] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  {adminRole || 'Administrador'}
                </span>
                <span className="text-[11px] font-mono text-emerald-400">
                  Sessão Verificada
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

              {isOwner && (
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
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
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
          /* Signed In as Regular Fan (strictly no Backoffice access) */
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F2EC]">
                  <UserCheck className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                  Conta de Adepto
                </span>
                <span
                  className={`text-[11px] font-mono inline-flex items-center gap-1 ${
                    user.emailVerified ? 'text-emerald-400' : 'text-[#D4AF37]'
                  }`}
                >
                  {user.emailVerified ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Verificada
                    </>
                  ) : (
                    'Email por verificar'
                  )}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#F4F2EC]">
                {user.displayName || 'Adepto do Clube'}
              </p>
              <p className="text-xs font-mono text-[#A3A6AE] break-all">
                {user.email}
              </p>
            </div>

            {!user.emailVerified && (
              <div className="rounded-xl border border-[#D4AF37]/35 bg-[#0B0C0E] p-3.5 space-y-2.5">
                <p className="text-xs text-[#A3A6AE] leading-relaxed">
                  Abre o link de confirmação enviado para <span className="text-[#F4F2EC] font-mono">{user.email}</span> para sincronizar os teus votos e reservas na nuvem.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setLocalError(null);
                      setStatusMessage(null);
                      setSubmitting(true);
                      try {
                        const sent = await onResendVerification();
                        if (sent) {
                          setStatusMessage('Reenviámos o email de verificação.');
                        }
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="min-h-[40px] px-2.5 py-2 rounded-lg border border-white/15 bg-[#14161B] text-[11px] font-medium text-[#F4F2EC] hover:border-[#D4AF37] inline-flex items-center justify-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                    Reenviar email
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setLocalError(null);
                      setStatusMessage(null);
                      setSubmitting(true);
                      try {
                        const verified = await onRefreshAuthUser();
                        setStatusMessage(
                          verified
                            ? 'Email confirmado com sucesso!'
                            : 'O email ainda aparece como pendente. Confirma no link recebido e tenta de novo.',
                        );
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="min-h-[40px] px-2.5 py-2 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0C0E] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Já verifiquei
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B0C0E] text-[#F4F2EC] hover:border-[#D4AF37]/50 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <ArrowRightLeft className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                Entrar com outra Conta Google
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
