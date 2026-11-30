import { AppMode, ClubUserView, FanTab } from '../types';
import { CLUB_CREST_URL } from '../data/seedData';
import { PWAInstallButton } from './PWAInstallButton';
import { ResilientImage } from './ResilientImage';

interface HeaderProps {
  mode: AppMode;
  activeTab: FanTab;
  user: ClubUserView | null;
  isAdmin: boolean;
  onNavigate: (target: 'fan' | 'squad' | 'shop' | 'gallery' | 'backoffice') => void;
  onOpenAccountModal: () => void;
}

export function Header({
  mode,
  activeTab,
  user,
  isAdmin,
  onNavigate,
  onOpenAccountModal,
}: HeaderProps) {
  const firstName = user?.displayName?.split(' ')[0] || 'Conta';

  return (
    <header className="sticky top-0 z-40 h-14 bg-[#0B0C0E]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('fan')}
          className="flex items-center gap-2 sm:gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#D4AF37] rounded-md"
        >
          <span className="w-8 h-8 rounded-full bg-white p-0.5 border border-[#D4AF37]/75 flex items-center justify-center overflow-hidden shrink-0">
            <ResilientImage
              src={CLUB_CREST_URL}
              alt="Emblema oficial do El Pina d'Or FC"
              className="w-full h-full object-contain"
              fallbackLabel="EP"
            />
          </span>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F4F2EC] whitespace-nowrap shrink-0">
            El Pina d&apos;Or FC
          </span>
        </button>

        {/* Zone 2: Concise Single-Line App Navigation Links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A3A6AE]"
        >
          <button
            type="button"
            onClick={() => onNavigate('fan')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              mode === 'fan' && activeTab !== 'squad' && activeTab !== 'shop' && activeTab !== 'gallery'
                ? 'text-[#F4F2EC] border-[#D4AF37]'
                : 'border-transparent hover:text-[#F4F2EC]'
            }`}
          >
            App Adeptos
          </button>
          <button
            type="button"
            onClick={() => onNavigate('squad')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              mode === 'fan' && activeTab === 'squad'
                ? 'text-[#F4F2EC] border-[#D4AF37]'
                : 'border-transparent hover:text-[#F4F2EC]'
            }`}
          >
            Plantel
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              mode === 'fan' && activeTab === 'shop'
                ? 'text-[#F4F2EC] border-[#D4AF37]'
                : 'border-transparent hover:text-[#F4F2EC]'
            }`}
          >
            Loja
          </button>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              mode === 'fan' && activeTab === 'gallery'
                ? 'text-[#F4F2EC] border-[#D4AF37]'
                : 'border-transparent hover:text-[#F4F2EC]'
            }`}
          >
            Galeria
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('backoffice')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                mode === 'backoffice'
                  ? 'text-[#F4F2EC] border-[#D4AF37]'
                  : 'border-transparent hover:text-[#F4F2EC]'
              }`}
            >
              Backoffice
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action (+ conditional PWA install) */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" />
          {user ? (
            <button
              type="button"
              onClick={onOpenAccountModal}
              className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isAdmin
                  ? 'bg-[#1C1F26] text-[#D4AF37] border-[#D4AF37]/50 hover:border-[#D4AF37]'
                  : 'bg-[#1C1F26] text-[#F4F2EC] border-white/15 hover:border-[#D4AF37]/60'
              }`}
            >
              {firstName} · {isAdmin ? 'Admin' : 'Conta'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAccountModal}
              className="min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0"
            >
              Entrar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
