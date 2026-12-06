import { useCallback, useEffect, useMemo, useState } from 'react';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  firebaseConfig,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../firebase';
import { MATCH_HIGHLIGHTS } from '../data/matchHighlights';
import {
  SEED_MATCHES,
  SEED_MVP_TALLIES,
  SEED_RESERVATIONS,
  SQUAD_PLAYERS,
} from '../data/seedData';
import {
  AdminAccount,
  AdminActivationRecord,
  AdminRole,
  ClubUserView,
  HighlightAction,
  HighlightClip,
  Locality,
  MatchHighlightFeed,
  MatchItem,
  MatchStatus,
  MerchReservation,
  Player,
  PlayerPosition,
  RemoteHighlightClip,
  RemoteHighlightFeed,
  ReservationStatus,
} from '../types';
import {
  AdminAccountInput,
  HighlightClipInput,
  VALID_PLAYER_POSITIONS,
  ValidatedSquadPlayer,
  isClubOwner,
  mapFirebaseAuthErrorPt,
  mergeHighlightsWithRemote,
  mergeMatchesWithRemote,
  mergePlayersWithRemote,
  normalizeEmail,
  parseSportVideoGameId,
  resolveAdminSessionStatus,
  slugifyPlayerId,
  validateAdminAccountInput,
  validateHighlightClipInput,
  validateHighlightFeedInput,
} from '../utils/clubLogic';

const STORAGE_KEYS = {
  matchesLocal: 'el_pina_matches_overrides_v4',
  deletedMatchIds: 'el_pina_deleted_matches_v4',
  playersLocal: 'el_pina_players_overrides_v4',
  feedsLocal: 'el_pina_highlight_feeds_v4',
  clipsLocal: 'el_pina_highlight_clips_v4',
  deletedClipIds: 'el_pina_deleted_clips_v4',
  userVotes: 'el_pina_mvp_votes_v2',
  reservations: 'el_pina_reservations_v1',
  applaudedPhotos: 'el_pina_applauded_photos_v1',
  legacyDemoSession: 'el_pina_demo_professor_v1',
  legacyAdminInvites: 'el_pina_admin_invites_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizePlayerPosition(pos: string): PlayerPosition {
  if ((VALID_PLAYER_POSITIONS as readonly string[]).includes(pos)) {
    return pos as PlayerPosition;
  }
  return 'Médio';
}

export function useClubStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseOnline, setFirebaseOnline] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [localMatches, setLocalMatches] = useState<Record<string, MatchItem>>(() =>
    readStorage<Record<string, MatchItem>>(STORAGE_KEYS.matchesLocal, {}),
  );
  const [deletedMatchIds, setDeletedMatchIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.deletedMatchIds, []),
  );
  const [remoteMatches, setRemoteMatches] = useState<MatchItem[]>([]);

  const [localPlayers, setLocalPlayers] = useState<Record<string, Player>>(() =>
    readStorage<Record<string, Player>>(STORAGE_KEYS.playersLocal, {}),
  );
  const [remotePlayers, setRemotePlayers] = useState<Player[]>([]);

  const [localFeeds, setLocalFeeds] = useState<Record<string, RemoteHighlightFeed>>(() =>
    readStorage<Record<string, RemoteHighlightFeed>>(STORAGE_KEYS.feedsLocal, {}),
  );
  const [remoteFeeds, setRemoteFeeds] = useState<RemoteHighlightFeed[]>([]);

  const [localClips, setLocalClips] = useState<Record<string, RemoteHighlightClip>>(() =>
    readStorage<Record<string, RemoteHighlightClip>>(STORAGE_KEYS.clipsLocal, {}),
  );
  const [remoteClips, setRemoteClips] = useState<RemoteHighlightClip[]>([]);
  const [deletedClipIds, setDeletedClipIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.deletedClipIds, []),
  );

  const [userVotes, setUserVotes] = useState<Record<string, string>>(() =>
    readStorage<Record<string, string>>(STORAGE_KEYS.userVotes, {}),
  );
  const [localReservations, setLocalReservations] = useState<MerchReservation[]>(() =>
    readStorage<MerchReservation[]>(STORAGE_KEYS.reservations, SEED_RESERVATIONS),
  );
  const [remoteReservations, setRemoteReservations] = useState<MerchReservation[]>([]);
  const [applaudedPhotos, setApplaudedPhotos] = useState<Record<string, boolean>>(() =>
    readStorage<Record<string, boolean>>(STORAGE_KEYS.applaudedPhotos, {}),
  );

  const [authVersion, setAuthVersion] = useState(0);
  const [remoteAdminInvites, setRemoteAdminInvites] = useState<AdminAccount[]>([]);
  const [selfActivationDoc, setSelfActivationDoc] = useState<AdminActivationRecord | null>(null);
  const [adminActivations, setAdminActivations] = useState<AdminActivationRecord[]>([]);

  const isOwner = useMemo(
    () => isClubOwner(user, ADMIN_EMAIL),
    [user, authVersion],
  );

  const adminAccounts = useMemo(() => {
    const byId = new Map<string, AdminAccount>();
    for (const inv of remoteAdminInvites) byId.set(inv.id, inv);
    return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [remoteAdminInvites]);

  const adminSession = useMemo(
    () => resolveAdminSessionStatus(user, ADMIN_EMAIL, adminAccounts, selfActivationDoc),
    [adminAccounts, authVersion, selfActivationDoc, user],
  );

  const isLiveFirebaseAdmin = adminSession.isAdmin;
  const isAdmin = isLiveFirebaseAdmin;
  const adminRole = isLiveFirebaseAdmin ? adminSession.role : null;

  const activeUser: ClubUserView | null = useMemo(() => {
    if (user) {
      return {
        displayName: user.displayName,
        email: user.email,
        emailVerified: user.emailVerified,
      };
    }
    return null;
  }, [user, authVersion]);

  useEffect(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.legacyDemoSession);
      window.localStorage.removeItem(STORAGE_KEYS.legacyAdminInvites);
    } catch {
      // Ignore storage errors
    }
    void testConnection().then((ok) => setFirebaseOnline(ok));
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setAuthVersion((v) => v + 1);
    });
    return () => unsubAuth();
  }, []);

  // Listen to public /matches collection in Firestore (merges cleanly on top of seed matches)
  useEffect(() => {
    const matchesPath = 'matches';
    const unsubMatches = onSnapshot(
      collection(db, matchesPath),
      (snapshot) => {
        const docs: MatchItem[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MatchItem, 'id'>),
        }));
        setRemoteMatches(docs);
      },
      (error) => {
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else {
          handleFirestoreError(error, OperationType.LIST, matchesPath);
        }
      },
    );
    return () => unsubMatches();
  }, []);

  // Listen to public /players collection in Firestore
  useEffect(() => {
    const playersPath = 'players';
    const unsubPlayers = onSnapshot(
      collection(db, playersPath),
      (snapshot) => {
        const docs: Player[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Player, 'id'>),
        }));
        setRemotePlayers(docs);
      },
      (error) => {
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else {
          handleFirestoreError(error, OperationType.LIST, playersPath);
        }
      },
    );
    return () => unsubPlayers();
  }, []);

  // Listen to public /highlightFeeds and /highlightClips collections in Firestore
  useEffect(() => {
    const feedsPath = 'highlightFeeds';
    const unsubFeeds = onSnapshot(
      collection(db, feedsPath),
      (snapshot) => {
        const docs: RemoteHighlightFeed[] = snapshot.docs.map((d) => ({
          ...(d.data() as RemoteHighlightFeed),
          matchId: d.id,
        }));
        setRemoteFeeds(docs);
      },
      (error) => {
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else {
          handleFirestoreError(error, OperationType.LIST, feedsPath);
        }
      },
    );

    const clipsPath = 'highlightClips';
    const unsubClips = onSnapshot(
      collection(db, clipsPath),
      (snapshot) => {
        const docs: RemoteHighlightClip[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RemoteHighlightClip, 'id'>),
        }));
        setRemoteClips(docs);
      },
      (error) => {
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else {
          handleFirestoreError(error, OperationType.LIST, clipsPath);
        }
      },
    );

    return () => {
      unsubFeeds();
      unsubClips();
    };
  }, []);


  // Listen to /admins/{uid} and linked adminInvites for signed-in users
  useEffect(() => {
    if (!authReady || !user || !user.email) {
      setRemoteAdminInvites([]);
      setSelfActivationDoc(null);
      setAdminActivations([]);
      return;
    }

    const selfAdminRef = doc(db, 'admins', user.uid);
    const unsubSelfAdmin = onSnapshot(
      selfAdminRef,
      (snap) => {
        if (snap.exists()) {
          setSelfActivationDoc(snap.data() as AdminActivationRecord);
        } else {
          setSelfActivationDoc(null);
        }
      },
      (error) => {
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else if (!error.message.includes('PERMISSION_DENIED')) {
          handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
        }
      },
    );

    let unsubInvites = () => {};
    if (user.emailVerified) {
      const invitesPath = 'adminInvites';
      const userEmailLower = normalizeEmail(user.email);
      const inviteQuery = isOwner
        ? collection(db, invitesPath)
        : query(collection(db, invitesPath), where('email', '==', userEmailLower));

      unsubInvites = onSnapshot(
        inviteQuery,
        (snapshot) => {
          const docs: AdminAccount[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AdminAccount, 'id'>),
          }));
          setRemoteAdminInvites(docs);
        },
        (error) => {
          if (error.message.includes('offline')) {
            setFirebaseOnline(false);
          } else if (!error.message.includes('PERMISSION_DENIED')) {
            handleFirestoreError(error, OperationType.LIST, invitesPath);
          }
        },
      );
    }

    let unsubAllAdmins = () => {};
    if (isOwner) {
      unsubAllAdmins = onSnapshot(
        collection(db, 'admins'),
        (snapshot) => {
          setAdminActivations(snapshot.docs.map((d) => d.data() as AdminActivationRecord));
        },
        () => {
          // Ignore non-critical listener issues
        },
      );
    } else {
      setAdminActivations([]);
    }

    return () => {
      unsubInvites();
      unsubSelfAdmin();
      unsubAllAdmins();
    };
  }, [authReady, authVersion, isOwner, user]);

  // Load linked invite document for pre-provisioned password admins (without requiring email verification)
  useEffect(() => {
    if (!authReady || !user || user.emailVerified || isOwner || !selfActivationDoc?.inviteId) {
      return;
    }

    const inviteRef = doc(db, 'adminInvites', selfActivationDoc.inviteId);
    const unsubLinkedInvite = onSnapshot(
      inviteRef,
      (snap) => {
        if (snap.exists()) {
          const docData = {
            id: snap.id,
            ...(snap.data() as Omit<AdminAccount, 'id'>),
          };
          setRemoteAdminInvites([docData]);
        } else {
          setRemoteAdminInvites([]);
        }
      },
      (error) => {
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else if (!error.message.includes('PERMISSION_DENIED')) {
          handleFirestoreError(
            error,
            OperationType.GET,
            `adminInvites/${selfActivationDoc.inviteId}`,
          );
        }
      },
    );

    return () => unsubLinkedInvite();
  }, [authReady, isOwner, selfActivationDoc?.inviteId, user]);

  // Auto-activate /admins/{uid} when an invited verified user (e.g. Google Sign-In) logs in
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !user.email || isOwner || !firebaseOnline) {
      return;
    }
    const matchingInvite = remoteAdminInvites.find(
      (inv) => normalizeEmail(inv.email) === normalizeEmail(user.email || '') && inv.active,
    );
    if (!matchingInvite) return;

    const alreadyLinked =
      selfActivationDoc != null &&
      selfActivationDoc.active &&
      selfActivationDoc.inviteId === matchingInvite.id &&
      selfActivationDoc.role === matchingInvite.role;

    if (alreadyLinked) return;

    const nowIso = new Date().toISOString();
    const activationPayload: AdminActivationRecord = {
      uid: user.uid,
      email: normalizeEmail(user.email),
      displayName: matchingInvite.displayName,
      role: matchingInvite.role,
      inviteId: matchingInvite.id,
      active: true,
      createdAt: selfActivationDoc?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    void setDoc(doc(db, 'admins', user.uid), activationPayload).catch(() => {
      // Handled gracefully if rules/connection disallow
    });
  }, [authReady, authVersion, firebaseOnline, isOwner, remoteAdminInvites, selfActivationDoc, user]);

  // Listen to merch reservations (full collection for owner/admin, owner-scoped query for fans)
  useEffect(() => {
    if (!authReady || !user) {
      setRemoteReservations([]);
      return;
    }
    const resPath = 'merchReservations';
    const targetQuery = isAdmin
      ? collection(db, resPath)
      : query(collection(db, resPath), where('ownerUid', '==', user.uid));

    const unsubRes = onSnapshot(
      targetQuery,
      (snapshot) => {
        const docs: MerchReservation[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MerchReservation, 'id'>),
        }));
        setRemoteReservations(docs);
      },
      (error) => {
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else if (!error.message.includes('PERMISSION_DENIED')) {
          handleFirestoreError(error, OperationType.LIST, resPath);
        }
      },
    );
    return () => unsubRes();
  }, [authReady, isAdmin, user]);

  const matches = useMemo(
    () =>
      mergeMatchesWithRemote(
        SEED_MATCHES,
        [...Object.values(localMatches), ...remoteMatches],
        deletedMatchIds,
      ),
    [deletedMatchIds, localMatches, remoteMatches],
  );

  const players = useMemo(
    () =>
      mergePlayersWithRemote(SQUAD_PLAYERS, [
        ...Object.values(localPlayers),
        ...remotePlayers,
      ]),
    [localPlayers, remotePlayers],
  );

  const highlightsByMatch: Record<string, MatchHighlightFeed> = useMemo(
    () =>
      mergeHighlightsWithRemote(
        MATCH_HIGHLIGHTS,
        [...Object.values(localFeeds), ...remoteFeeds],
        [...Object.values(localClips), ...remoteClips],
        deletedClipIds,
      ),
    [deletedClipIds, localClips, localFeeds, remoteClips, remoteFeeds],
  );

  const reservations = useMemo(() => {
    const byId = new Map<string, MerchReservation>();
    for (const r of localReservations) byId.set(r.id, r);
    for (const r of remoteReservations) byId.set(r.id, r);
    return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [localReservations, remoteReservations]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInGoogle = useCallback(async (forceSelectAccount = false): Promise<boolean> => {
    setAuthError(null);
    try {
      const provider = forceSelectAccount ? new GoogleAuthProvider() : googleProvider;
      if (forceSelectAccount) {
        provider.setCustomParameters({ prompt: 'select_account' });
      }
      await signInWithPopup(auth, provider);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthErrorPt(err));
      return false;
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthErrorPt(err));
      return false;
    }
  }, []);

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        setUser(cred.user);
        setAuthVersion((v) => v + 1);
        return true;
      } catch (err) {
        setAuthError(mapFirebaseAuthErrorPt(err));
        return false;
      }
    },
    [],
  );

  const sendResetPasswordEmail = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    try {
      auth.languageCode = 'pt';
      await sendPasswordResetEmail(auth, normalizeEmail(email));
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthErrorPt(err));
      return false;
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthError(null);
    if (user) {
      await signOut(auth);
    }
  }, [user]);

  const createAdminAccount = useCallback(
    async (
      input: AdminAccountInput,
    ): Promise<{ account: AdminAccount; authProvisioned: boolean }> => {
      if (!isOwner || !user?.email) {
        throw new Error('Apenas o Dono do Clube pode criar contas de administração.');
      }
      const check = validateAdminAccountInput(
        input,
        adminAccounts.map((a) => a.email),
        ADMIN_EMAIL,
      );
      if (!check.valid || !check.data) {
        throw new Error(check.error || 'Dados inválidos.');
      }

      let authProvisioned = false;
      let provisionedUid: string | null = null;

      if (check.data.password) {
        const secondaryApp = initializeApp(
          firebaseConfig,
          `admin-provision-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        );
        const secondaryAuth = getAuth(secondaryApp);
        try {
          await setPersistence(secondaryAuth, inMemoryPersistence);
          const cred = await createUserWithEmailAndPassword(
            secondaryAuth,
            check.data.email,
            check.data.password,
          );
          await updateProfile(cred.user, { displayName: check.data.displayName });
          authProvisioned = true;
          provisionedUid = cred.user.uid;
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code || '')
              : '';
          if (code === 'auth/email-already-in-use') {
            throw new Error(
              'Já existe uma conta registada com este email. Deixa a palavra-passe em branco para autorizar o email existente.',
            );
          }
          throw new Error(mapFirebaseAuthErrorPt(err));
        } finally {
          await signOut(secondaryAuth).catch(() => {});
          await deleteApp(secondaryApp).catch(() => {});
        }
      }

      const id = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();
      const payload = {
        displayName: check.data.displayName,
        email: check.data.email,
        role: check.data.role,
        active: check.data.active,
        invitedByEmail: normalizeEmail(user.email),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const created: AdminAccount = { id, ...payload };

      if (firebaseOnline) {
        try {
          await setDoc(doc(db, 'adminInvites', id), payload);
          if (provisionedUid) {
            const activationPayload: AdminActivationRecord = {
              uid: provisionedUid,
              email: check.data.email,
              displayName: check.data.displayName,
              role: check.data.role,
              inviteId: id,
              active: check.data.active,
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            await setDoc(doc(db, 'admins', provisionedUid), activationPayload);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `adminInvites/${id}`);
        }
      }

      return { account: created, authProvisioned };
    },
    [adminAccounts, firebaseOnline, isOwner, user],
  );

  const updateAdminAccount = useCallback(
    async (
      inviteId: string,
      updates: { displayName?: string; role?: AdminRole; active?: boolean },
    ) => {
      if (!isOwner) {
        throw new Error('Apenas o Dono do Clube pode gerir contas de administração.');
      }
      const target = adminAccounts.find((a) => a.id === inviteId);
      if (!target) return;

      const updatedAt = new Date().toISOString();
      const nextAccount: AdminAccount = {
        ...target,
        displayName: updates.displayName?.trim() || target.displayName,
        role: updates.role || target.role,
        active: updates.active ?? target.active,
        updatedAt,
      };

      if (firebaseOnline) {
        try {
          await updateDoc(doc(db, 'adminInvites', inviteId), {
            displayName: nextAccount.displayName,
            role: nextAccount.role,
            active: nextAccount.active,
            updatedAt,
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `adminInvites/${inviteId}`);
        }
      }
    },
    [adminAccounts, firebaseOnline, isOwner],
  );

  const deleteAdminAccount = useCallback(
    async (inviteId: string) => {
      if (!isOwner) {
        throw new Error('Apenas o Dono do Clube pode remover contas de administração.');
      }

      if (firebaseOnline) {
        try {
          await deleteDoc(doc(db, 'adminInvites', inviteId));
          const linkedActivations = adminActivations.filter((a) => a.inviteId === inviteId);
          for (const act of linkedActivations) {
            await deleteDoc(doc(db, 'admins', act.uid)).catch(() => {});
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `adminInvites/${inviteId}`);
        }
      }
    },
    [adminActivations, firebaseOnline, isOwner],
  );

  const updateMatch = useCallback(
    async (
      matchId: string,
      updates: {
        homeScore: number;
        awayScore: number;
        status: MatchStatus;
        mvpVotingOpen: boolean;
        opponent?: string;
        competition?: string;
        isHome?: boolean;
        dateIso?: string;
        venueName?: string;
        venueAddress?: string;
        locality?: Locality;
      },
    ) => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para editar jogos.');
      }
      const targetMatch = matches.find((m) => m.id === matchId);
      if (!targetMatch) return;

      const updatedAt = new Date().toISOString();
      const mergedMatch: MatchItem = {
        ...targetMatch,
        ...updates,
        updatedAt,
      };

      setLocalMatches((prev) => {
        const next = { ...prev, [matchId]: mergedMatch };
        writeStorage(STORAGE_KEYS.matchesLocal, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        const payload = {
          opponent: mergedMatch.opponent,
          competition: mergedMatch.competition,
          isHome: mergedMatch.isHome,
          dateIso: mergedMatch.dateIso,
          venueName: mergedMatch.venueName,
          venueAddress: mergedMatch.venueAddress,
          locality: mergedMatch.locality,
          homeScore: mergedMatch.homeScore,
          awayScore: mergedMatch.awayScore,
          status: mergedMatch.status,
          mvpVotingOpen: mergedMatch.mvpVotingOpen,
          updatedAt,
        };
        try {
          await setDoc(doc(db, 'matches', matchId), payload, { merge: true });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
        }
      }
    },
    [firebaseOnline, isLiveFirebaseAdmin, matches],
  );

  const addMatch = useCallback(
    async (newMatch: Omit<MatchItem, 'id' | 'updatedAt'>): Promise<MatchItem> => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para criar jogos.');
      }
      const id = `m_${Date.now()}`;
      const updatedAt = new Date().toISOString();
      const created: MatchItem = { id, ...newMatch, updatedAt };

      setLocalMatches((prev) => {
        const next = { ...prev, [id]: created };
        writeStorage(STORAGE_KEYS.matchesLocal, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await setDoc(doc(db, 'matches', id), { ...newMatch, updatedAt });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `matches/${id}`);
        }
      }

      return created;
    },
    [firebaseOnline, isLiveFirebaseAdmin],
  );

  const deleteMatch = useCallback(
    async (matchId: string) => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para eliminar jogos.');
      }
      setLocalMatches((prev) => {
        const next = { ...prev };
        delete next[matchId];
        writeStorage(STORAGE_KEYS.matchesLocal, next);
        return next;
      });
      setDeletedMatchIds((prev) => {
        if (prev.includes(matchId)) return prev;
        const next = [...prev, matchId];
        writeStorage(STORAGE_KEYS.deletedMatchIds, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await deleteDoc(doc(db, 'matches', matchId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `matches/${matchId}`);
        }
      }
    },
    [firebaseOnline, isLiveFirebaseAdmin],
  );

  const upsertPlayer = useCallback(
    async (
      playerInput: ValidatedSquadPlayer & { id?: string },
    ): Promise<Player> => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para editar o plantel.');
      }
      let playerId = playerInput.id?.trim();
      if (!playerId) {
        const baseSlug = slugifyPlayerId(playerInput.name, playerInput.number);
        const collision = players.some((p) => p.id === baseSlug);
        playerId = collision ? `${baseSlug}_${Date.now().toString().slice(-4)}` : baseSlug;
      }

      const updatedAt = new Date().toISOString();
      const payload = {
        number: playerInput.number,
        name: playerInput.name,
        nickname: playerInput.nickname,
        position: playerInput.position,
        neighborhood: playerInput.neighborhood,
        highlights: playerInput.highlights,
        photoUrl: playerInput.photoUrl,
        gamesPlayed: playerInput.gamesPlayed,
        minutesPlayed: playerInput.minutesPlayed,
        goals: playerInput.goals,
        assists: playerInput.assists,
        mvpAwards: playerInput.mvpAwards,
        active: true,
        updatedAt,
      };

      const savedPlayer: Player = { id: playerId, ...payload };

      setLocalPlayers((prev) => {
        const next = { ...prev, [playerId]: savedPlayer };
        writeStorage(STORAGE_KEYS.playersLocal, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await setDoc(doc(db, 'players', playerId), payload);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `players/${playerId}`);
        }
      }

      return savedPlayer;
    },
    [firebaseOnline, isLiveFirebaseAdmin, players],
  );

  const removePlayer = useCallback(
    async (playerId: string) => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para remover atletas.');
      }
      const target = players.find((p) => p.id === playerId);
      const updatedAt = new Date().toISOString();
      const deactivatedPayload = {
        number: target?.number ?? 0,
        name: target?.name ?? 'Atleta',
        nickname: target?.nickname ?? '',
        position: normalizePlayerPosition(target?.position ?? 'Médio'),
        neighborhood: target?.neighborhood ?? '',
        highlights: target?.highlights && target.highlights.length >= 2 ? target.highlights : 'Plantel',
        photoUrl: target?.photoUrl ?? '',
        gamesPlayed: target?.gamesPlayed ?? 0,
        minutesPlayed: target?.minutesPlayed ?? (target?.gamesPlayed ?? 0) * 40,
        goals: target?.goals ?? 0,
        assists: target?.assists ?? 0,
        mvpAwards: target?.mvpAwards ?? 0,
        active: false,
        updatedAt,
      };

      setLocalPlayers((prev) => {
        const next = { ...prev, [playerId]: { id: playerId, ...deactivatedPayload } };
        writeStorage(STORAGE_KEYS.playersLocal, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await setDoc(doc(db, 'players', playerId), deactivatedPayload);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `players/${playerId}`);
        }
      }
    },
    [firebaseOnline, isLiveFirebaseAdmin, players],
  );

  const saveHighlightFeed = useCallback(
    async (input: { matchId: string; sportVideoUrl: string; posterUrl?: string }) => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para atualizar vídeos.');
      }
      const check = validateHighlightFeedInput(input);
      if (!check.valid || !check.data) {
        throw new Error(check.error || 'Dados inválidos.');
      }
      const updatedAt = new Date().toISOString();
      const feedPayload: RemoteHighlightFeed = {
        matchId: check.data.matchId,
        sportVideoGameId: check.data.sportVideoGameId,
        sportVideoUrl: check.data.sportVideoUrl,
        posterUrl: check.data.posterUrl,
        updatedAt,
      };

      setLocalFeeds((prev) => {
        const next = { ...prev, [feedPayload.matchId]: feedPayload };
        writeStorage(STORAGE_KEYS.feedsLocal, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await setDoc(doc(db, 'highlightFeeds', feedPayload.matchId), feedPayload);
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `highlightFeeds/${feedPayload.matchId}`,
          );
        }
      }

      return feedPayload;
    },
    [firebaseOnline, isLiveFirebaseAdmin],
  );

  const addHighlightClip = useCallback(
    async (input: HighlightClipInput): Promise<HighlightClip> => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para publicar lances.');
      }
      const check = validateHighlightClipInput(input);
      if (!check.valid || !check.data) {
        throw new Error(check.error || 'Lance inválido.');
      }

      const clipId = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const createdAt = new Date().toISOString();
      const clipPayload = {
        matchId: check.data.matchId,
        action: check.data.action,
        minute: check.data.minute,
        scoreLabel: check.data.scoreLabel,
        teamLabel: check.data.teamLabel,
        isClub: check.data.isClub,
        durationSec: check.data.durationSec,
        playbackUrl: check.data.playbackUrl,
        thumbnailUrl: check.data.thumbnailUrl,
        createdAt,
      };

      const savedClip: RemoteHighlightClip = {
        id: clipId,
        ...clipPayload,
        isCustom: true,
      };

      setLocalClips((prev) => {
        const next = { ...prev, [clipId]: savedClip };
        writeStorage(STORAGE_KEYS.clipsLocal, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await setDoc(doc(db, 'highlightClips', clipId), clipPayload);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `highlightClips/${clipId}`);
        }
      }

      return savedClip;
    },
    [firebaseOnline, isLiveFirebaseAdmin],
  );

  const deleteHighlightClip = useCallback(
    async (clipId: string) => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para remover lances.');
      }
      setLocalClips((prev) => {
        const next = { ...prev };
        delete next[clipId];
        writeStorage(STORAGE_KEYS.clipsLocal, next);
        return next;
      });
      setDeletedClipIds((prev) => {
        if (prev.includes(clipId)) return prev;
        const next = [...prev, clipId];
        writeStorage(STORAGE_KEYS.deletedClipIds, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await deleteDoc(doc(db, 'highlightClips', clipId));
        } catch {
          // Seed/local clips may not exist as docs in Firestore
        }
      }
    },
    [firebaseOnline, isLiveFirebaseAdmin],
  );

  const importSportVideoClips = useCallback(
    async (matchId: string, sportVideoUrl: string, fallbackOpponent: string) => {
      const gameId = parseSportVideoGameId(sportVideoUrl);
      if (!gameId) {
        throw new Error('Não foi possível detetar o ID numérico do jogo no link SPORT.VIDEO.');
      }

      const res = await fetch(`https://sport.video/viewing-api/games/${gameId}/`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`SPORT.VIDEO devolveu o estado ${res.status}.`);
      }

      const data = (await res.json()) as {
        clips?: Array<{
          id?: number | string;
          action?: string;
          minute?: number;
          score?: string;
          team?: { name?: string };
          duration?: number;
          video?: string;
          video_url?: string;
          image?: string;
          thumbnail?: string;
        }>;
        image?: string;
      };

      const rawClips = Array.isArray(data.clips) ? data.clips : [];
      if (rawClips.length === 0) {
        await saveHighlightFeed({
          matchId,
          sportVideoUrl,
          posterUrl: data.image || '',
        });
        return { importedCount: 0 };
      }

      const posterUrl = data.image || rawClips[0]?.image || rawClips[0]?.thumbnail || '';
      await saveHighlightFeed({ matchId, sportVideoUrl, posterUrl });

      let importedCount = 0;
      for (const raw of rawClips) {
        const playbackUrl = (raw.video_url || raw.video || '').trim();
        if (!playbackUrl) continue;
        const action: HighlightAction =
          raw.action === 'Goal' || raw.action === 'Chance' || raw.action === 'Special'
            ? raw.action
            : 'Special';
        const teamName = (raw.team?.name || fallbackOpponent || "El Pina d'Or FC").trim();
        const isClub = teamName.toLowerCase().includes('pina');
        const durationSec = Math.min(
          600,
          Math.max(3, Math.round(typeof raw.duration === 'number' ? raw.duration : 20)),
        );
        const minute = Math.min(180, Math.max(0, Math.round(raw.minute ?? 0)));

        await addHighlightClip({
          matchId,
          action,
          minute,
          scoreLabel: (raw.score || '0 - 0').slice(0, 20),
          teamLabel: teamName.slice(0, 80),
          isClub,
          durationSec,
          playbackUrl,
          thumbnailUrl: (raw.image || raw.thumbnail || posterUrl).slice(0, 500),
        });
        importedCount += 1;
      }

      return { importedCount };
    },
    [addHighlightClip, saveHighlightFeed],
  );

  const castMvpVote = useCallback(
    async (matchId: string, playerId: string) => {
      setUserVotes((prev) => {
        const next = { ...prev, [matchId]: playerId };
        writeStorage(STORAGE_KEYS.userVotes, next);
        return next;
      });

      if (user && firebaseOnline) {
        const voteId = `${matchId}_${user.uid}`;
        try {
          await setDoc(doc(db, 'mvpVotes', voteId), {
            matchId,
            playerId,
            voterUid: user.uid,
            voterName: user.displayName || 'Adepto',
            createdAt: new Date().toISOString(),
          });
        } catch (error) {
          if (error instanceof Error && !error.message.includes('PERMISSION_DENIED')) {
            handleFirestoreError(error, OperationType.CREATE, `mvpVotes/${voteId}`);
          }
        }
      }
    },
    [firebaseOnline, user],
  );

  const createMerchReservation = useCallback(
    async (
      payload: Omit<MerchReservation, 'id' | 'status' | 'ownerUid' | 'createdAt'>,
    ) => {
      const id = `res_${Date.now()}`;
      const createdAt = new Date().toISOString();
      const ownerUid = user?.uid || 'adepto_local';
      const reservation: MerchReservation = {
        id,
        ...payload,
        status: 'pending',
        ownerUid,
        createdAt,
      };

      setLocalReservations((prev) => {
        const next = [reservation, ...prev];
        writeStorage(STORAGE_KEYS.reservations, next);
        return next;
      });

      if (user && firebaseOnline) {
        try {
          await setDoc(doc(db, 'merchReservations', id), {
            itemId: reservation.itemId,
            itemName: reservation.itemName,
            size: reservation.size,
            quantity: reservation.quantity,
            totalEur: reservation.totalEur,
            fanName: reservation.fanName,
            fanContact: reservation.fanContact,
            pickupLocality: reservation.pickupLocality,
            status: 'pending',
            ownerUid: user.uid,
            createdAt,
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `merchReservations/${id}`);
        }
      }

      return reservation;
    },
    [firebaseOnline, user],
  );

  const updateReservationStatus = useCallback(
    async (reservationId: string, status: ReservationStatus) => {
      if (!isLiveFirebaseAdmin) {
        throw new Error('Sem permissão de administração para gerir reservas.');
      }
      setLocalReservations((prev) => {
        const next = prev.map((r) =>
          r.id === reservationId ? { ...r, status } : r,
        );
        writeStorage(STORAGE_KEYS.reservations, next);
        return next;
      });

      if (isLiveFirebaseAdmin && firebaseOnline) {
        try {
          await updateDoc(doc(db, 'merchReservations', reservationId), { status });
        } catch {
          // Local demo reservation may not exist in Firestore
        }
      }
    },
    [firebaseOnline, isLiveFirebaseAdmin],
  );

  const togglePhotoApplause = useCallback((photoId: string) => {
    setApplaudedPhotos((prev) => {
      const next = { ...prev, [photoId]: !prev[photoId] };
      writeStorage(STORAGE_KEYS.applaudedPhotos, next);
      return next;
    });
  }, []);

  return {
    user: activeUser,
    authReady,
    isOwner,
    isAdmin,
    adminRole,
    adminAccounts,
    adminActivations,
    firebaseOnline,
    authError,
    clearAuthError,
    matches,
    players,
    highlightsByMatch,
    userVotes,
    baseMvpTallies: SEED_MVP_TALLIES,
    reservations,
    applaudedPhotos,
    signInGoogle,
    signInWithEmail,
    registerWithEmail,
    sendResetPasswordEmail,
    signOutGoogle,
    createAdminAccount,
    updateAdminAccount,
    deleteAdminAccount,
    updateMatch,
    addMatch,
    deleteMatch,
    upsertPlayer,
    removePlayer,
    saveHighlightFeed,
    addHighlightClip,
    deleteHighlightClip,
    importSportVideoClips,
    castMvpVote,
    createMerchReservation,
    updateReservationStatus,
    togglePhotoApplause,
  };
}
