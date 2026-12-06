import { useCallback, useEffect, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { BackofficeView } from './components/BackofficeView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FanAppView } from './components/FanAppView';
import { Header } from './components/Header';
import { LegalModal } from './components/LegalModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useClubStore } from './services/clubStore';
import { AppMode, BackofficeTab, FanTab } from './types';

function ClubFanApp() {
  const store = useClubStore();
  const [mode, setMode] = useState<AppMode>('fan');
  const [fanTab, setFanTab] = useState<FanTab>('matches');
  const [backofficeTab, setBackofficeTab] = useState<BackofficeTab>('matches');
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [legalModalSection, setLegalModalSection] = useState<'terms' | 'privacy' | null>(null);

  useEffect(() => {
    if (mode === 'backoffice' && !store.isAdmin) {
      setMode('fan');
    }
  }, [mode, store.isAdmin]);

  const handleHeaderNavigate = useCallback(
    (target: 'fan' | 'squad' | 'shop' | 'gallery' | 'backoffice') => {
      if (target === 'fan') {
        setMode('fan');
        setFanTab('matches');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (target === 'squad') {
        setMode('fan');
        setFanTab('squad');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (target === 'shop') {
        setMode('fan');
        setFanTab('shop');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (target === 'gallery') {
        setMode('fan');
        setFanTab('gallery');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (!store.isAdmin) {
        return;
      }
      setBackofficeTab('matches');
      setMode('backoffice');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [store.isAdmin],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0C0E] text-[#F4F2EC]">
      <Header
        mode={mode}
        activeTab={fanTab}
        user={store.user}
        isAdmin={store.isAdmin}
        onNavigate={handleHeaderNavigate}
        onOpenAccountModal={() => setAccountModalOpen(true)}
      />

      <AccountModal
        open={accountModalOpen}
        user={store.user}
        isOwner={store.isOwner}
        isAdmin={store.isAdmin}
        adminRole={store.adminRole}
        authError={store.authError}
        onClearAuthError={store.clearAuthError}
        onClose={() => setAccountModalOpen(false)}
        onSignInGoogle={store.signInGoogle}
        onSignInWithEmail={store.signInWithEmail}
        onRegisterWithEmail={store.registerWithEmail}
        onSendResetPasswordEmail={store.sendResetPasswordEmail}
        onResendVerification={store.resendVerificationEmail}
        onRefreshAuthUser={store.refreshAuthUser}
        onSignOut={store.signOutGoogle}
        onOpenBackoffice={(tab = 'matches') => {
          if (!store.isAdmin) return;
          setBackofficeTab(tab);
          setMode('backoffice');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenLegal={(section) => setLegalModalSection(section)}
      />

      <LegalModal
        open={legalModalSection !== null}
        initialSection={legalModalSection ?? 'terms'}
        onClose={() => setLegalModalSection(null)}
      />

      {store.authError && !accountModalOpen && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 w-full">
          <p role="alert" className="text-xs text-red-400">
            {store.authError}
          </p>
        </div>
      )}

      <main className="flex-1">
        {mode === 'backoffice' && store.isAdmin ? (
          <BackofficeView
            user={store.user}
            isOwner={store.isOwner}
            isAdmin={store.isAdmin}
            adminRole={store.adminRole}
            initialTab={backofficeTab}
            matches={store.matches}
            players={store.players}
            highlightsByMatch={store.highlightsByMatch}
            reservations={store.reservations}
            adminAccounts={store.adminAccounts}
            adminActivations={store.adminActivations}
            onUpdateMatch={store.updateMatch}
            onAddMatch={store.addMatch}
            onDeleteMatch={store.deleteMatch}
            onUpsertPlayer={store.upsertPlayer}
            onRemovePlayer={store.removePlayer}
            onSaveHighlightFeed={store.saveHighlightFeed}
            onAddHighlightClip={store.addHighlightClip}
            onDeleteHighlightClip={store.deleteHighlightClip}
            onImportSportVideoClips={store.importSportVideoClips}
            onUpdateReservationStatus={store.updateReservationStatus}
            onCreateAdminAccount={store.createAdminAccount}
            onUpdateAdminAccount={store.updateAdminAccount}
            onDeleteAdminAccount={store.deleteAdminAccount}
            onSwitchToFanApp={() => {
              setMode('fan');
              setFanTab('matches');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <FanAppView
            activeTab={fanTab}
            isAdmin={store.isAdmin}
            onTabChange={setFanTab}
            matches={store.matches}
            players={store.players}
            highlightsByMatch={store.highlightsByMatch}
            userVotes={store.userVotes}
            baseMvpTallies={store.baseMvpTallies}
            reservations={store.reservations}
            applaudedPhotos={store.applaudedPhotos}
            onCastMvpVote={store.castMvpVote}
            onCreateReservation={store.createMerchReservation}
            onTogglePhotoApplause={store.togglePhotoApplause}
            onOpenBackoffice={(tab = 'matches') => {
              if (!store.isAdmin) return;
              setBackofficeTab(tab);
              setMode('backoffice');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#0B0C0E] py-8 pb-20 md:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A3A6AE]">
          <div className="space-y-1">
            <p className="font-display text-base font-bold text-[#F4F2EC]">
              El Pina d&apos;Or FC
            </p>
            <p>
              Palmilheira · Ermesinde · Águas Santas · Est. 2026
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleHeaderNavigate('fan')}
              className="hover:text-[#F4F2EC] transition-colors"
            >
              Match Center
            </button>
            <button
              type="button"
              onClick={() => handleHeaderNavigate('squad')}
              className="hover:text-[#F4F2EC] transition-colors"
            >
              Plantel
            </button>
            <button
              type="button"
              onClick={() => handleHeaderNavigate('shop')}
              className="hover:text-[#F4F2EC] transition-colors"
            >
              Loja do Clube
            </button>
            <button
              type="button"
              onClick={() => handleHeaderNavigate('gallery')}
              className="hover:text-[#F4F2EC] transition-colors"
            >
              Galeria
            </button>
            {store.isAdmin && (
              <button
                type="button"
                onClick={() => handleHeaderNavigate('backoffice')}
                className="hover:text-[#F4F2EC] transition-colors"
              >
                Backoffice
              </button>
            )}
            <PWAInstallButton variant="footer" />
            <button
              type="button"
              onClick={() => setLegalModalSection('terms')}
              className="hover:text-[#F4F2EC] transition-colors"
            >
              Termos e Privacidade
            </button>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClubFanApp />
    </ErrorBoundary>
  );
}
