import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { CLUB_CREST_URL } from '../data/seedData';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ResilientImage } from './ResilientImage';

interface PWAInstallButtonProps {
  variant?: 'header' | 'footer' | 'banner';
}

const BANNER_DISMISSED_KEY = 'el_pina_install_banner_dismissed_v1';

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, isInAppBrowser, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!showGuide) {
      setCopiedLink(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  if (variant === 'banner' && bannerDismissed) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage error
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const renderTrigger = () => {
    if (variant === 'header') {
      return (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#1C1F26] text-[#D4AF37] hover:border-[#D4AF37] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Instalar App</span>
          <span className="sm:hidden">Instalar</span>
        </button>
      );
    }

    if (variant === 'banner') {
      return (
        <div
          role="region"
          aria-label="Instalar aplicação no telemóvel"
          className="bg-[#14161B] border border-[#D4AF37]/45 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-xl bg-white p-1 border border-[#D4AF37]/75 flex items-center justify-center overflow-hidden shrink-0">
              <ResilientImage
                src={CLUB_CREST_URL}
                alt="Emblema El Pina d'Or FC"
                className="w-full h-full object-contain"
                fallbackLabel="EP"
              />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-display text-lg font-bold text-[#F4F2EC] leading-tight">
                Instala a App do El Pina d&apos;Or FC
              </p>
              <p className="text-xs text-[#A3A6AE] leading-snug">
                {isInAppBrowser
                  ? 'Estás num browser interno (ex: WhatsApp/Instagram). Abre no Chrome ou Safari para instalar no ecrã principal.'
                  : isIOS
                    ? 'Adiciona ao ecrã principal do iPhone em 2 toques (Partilhar → Adicionar ao ecrã principal).'
                    : 'Guarda a app no ecrã principal para ver jogos, plantel e cânticos em 1 toque.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClick}
              className="flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              {isInstallable ? 'Instalar Agora' : 'Instalar no Telemóvel'}
            </button>
            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label="Dispensar aviso de instalação"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg border border-white/10 text-[#A3A6AE] hover:text-[#F4F2EC] hover:border-white/25 transition-colors shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={handleClick}
        className="text-[#D4AF37] hover:text-[#E5C158] transition-colors inline-flex items-center gap-1.5 font-medium"
      >
        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
        Instalar no Telemóvel
      </button>
    );
  };

  return (
    <>
      {renderTrigger()}

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div
              className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#14161B] border border-white/15 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]">
                    El Pina d&apos;Or FC · App no Telemóvel
                  </p>
                  <h2
                    id="pwa-guide-title"
                    className="font-display text-2xl font-bold text-[#F4F2EC]"
                  >
                    Instalar no Ecrã Principal
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Fechar instruções de instalação"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-white/10 text-[#A3A6AE] hover:text-[#F4F2EC] hover:border-white/25 transition-colors shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {(isInIframe || isInAppBrowser) && (
                <div className="rounded-xl border border-[#D4AF37]/45 bg-[#0B0C0E] p-3.5 space-y-2 text-xs text-[#F4F2EC] leading-relaxed">
                  <p className="font-semibold text-[#D4AF37] inline-flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {isInAppBrowser
                      ? 'Abre fora do WhatsApp / Instagram'
                      : 'Importante: estás dentro da pré-visualização'}
                  </p>
                  <p className="text-[#A3A6AE]">
                    {isInAppBrowser
                      ? 'Apps como o WhatsApp e Instagram não permitem instalar apps no browser interno. Toca nos 3 pontinhos (⋮ / •••) e escolhe "Abrir no Chrome" ou "Abrir no Safari".'
                      : 'Os telemóveis não deixam instalar apps dentro do editor. Copia o link público da app e abre-o diretamente no Chrome (Android) ou Safari (iPhone).'}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#D4AF37]/40 bg-[#14161B] text-[#D4AF37] hover:border-[#D4AF37] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Link copiado! Abre no Chrome ou Safari
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copiar Link da App
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="space-y-3 text-xs text-[#A3A6AE] leading-relaxed">
                <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-3.5 space-y-1.5">
                  <p className="text-sm font-semibold text-[#F4F2EC] inline-flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                    Android (Google Chrome)
                  </p>
                  <p>
                    1. Abre o link da app diretamente no <strong className="text-[#F4F2EC]">Google Chrome</strong>.
                  </p>
                  <p>
                    2. Toca nos <strong className="text-[#F4F2EC]">3 pontinhos (⋮)</strong> no canto superior direito.
                  </p>
                  <p>
                    3. Escolhe <strong className="text-[#F4F2EC]">Instalar aplicação</strong> ou{' '}
                    <strong className="text-[#F4F2EC]">Adicionar ao ecrã principal</strong>.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-3.5 space-y-1.5">
                  <p className="text-sm font-semibold text-[#F4F2EC] inline-flex items-center gap-2">
                    <Share className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                    iPhone / iPad (Safari)
                  </p>
                  <p>
                    1. Abre o link da app diretamente no <strong className="text-[#F4F2EC]">Safari</strong>.
                  </p>
                  <p>
                    2. Toca no ícone <strong className="text-[#F4F2EC]">Partilhar</strong> na barra inferior.
                  </p>
                  <p>
                    3. Desliza para baixo e toca em{' '}
                    <strong className="text-[#F4F2EC]">Adicionar ao ecrã principal</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
