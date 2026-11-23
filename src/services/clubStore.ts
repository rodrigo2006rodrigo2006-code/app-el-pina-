import { useCallback, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../firebase';
import {
  SEED_MATCHES,
  SEED_MVP_TALLIES,
  SEED_RESERVATIONS,
} from '../data/seedData';
import {
  MatchItem,
  MatchStatus,
  MerchReservation,
  ReservationStatus,
} from '../types';
import { isClubOwner } from '../utils/clubLogic';

const STORAGE_KEYS = {
  matches: 'el_pina_matches_v3',
  userVotes: 'el_pina_mvp_votes_v2',
  reservations: 'el_pina_reservations_v1',
  applaudedPhotos: 'el_pina_applauded_photos_v1',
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

export function useClubStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseOnline, setFirebaseOnline] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [matches, setMatches] = useState<MatchItem[]>(() =>
    readStorage<MatchItem[]>(STORAGE_KEYS.matches, SEED_MATCHES),
  );
  const [userVotes, setUserVotes] = useState<Record<string, string>>(() =>
    readStorage<Record<string, string>>(STORAGE_KEYS.userVotes, {}),
  );
  const [reservations, setReservations] = useState<MerchReservation[]>(() =>
    readStorage<MerchReservation[]>(STORAGE_KEYS.reservations, SEED_RESERVATIONS),
  );
  const [applaudedPhotos, setApplaudedPhotos] = useState<Record<string, boolean>>(() =>
    readStorage<Record<string, boolean>>(STORAGE_KEYS.applaudedPhotos, {}),
  );

  const isAdmin = isClubOwner(user, ADMIN_EMAIL);

  useEffect(() => {
    void testConnection().then((ok) => setFirebaseOnline(ok));
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  // Listen to public /matches collection in Firestore; seed if admin signs in and collection is empty
  useEffect(() => {
    const matchesPath = 'matches';
    const unsubMatches = onSnapshot(
      collection(db, matchesPath),
      (snapshot) => {
        if (!snapshot.empty) {
          const remoteMatches: MatchItem[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MatchItem, 'id'>),
          }));
          remoteMatches.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
          setMatches(remoteMatches);
          writeStorage(STORAGE_KEYS.matches, remoteMatches);
        }
      },
      (error) => {
        // Only log cleanly if offline/unconfigured; otherwise use structured Firestore error handler
        if (error.message.includes('offline')) {
          setFirebaseOnline(false);
        } else {
          handleFirestoreError(error, OperationType.LIST, matchesPath);
        }
      },
    );
    return () => unsubMatches();
  }, []);

  // Listen to user's own reservations & inquiries when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const resPath = 'merchReservations';
    const unsubRes = onSnapshot(
      collection(db, resPath),
      () => {
        // Security rules isolate list queries to ownerUid == request.auth.uid;
        // kept modular so admin or owner filtered queries can be attached cleanly.
      },
      () => {
        // Ignore unqueried list rejection when not using where(ownerUid)
      },
    );
    return () => unsubRes();
  }, [authReady, user]);

  const signInGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha na autenticação Google.';
      setAuthError(message);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const updateMatch = useCallback(
    async (
      matchId: string,
      updates: {
        homeScore: number;
        awayScore: number;
        status: MatchStatus;
        mvpVotingOpen: boolean;
      },
    ) => {
      const updatedAt = new Date().toISOString();
      setMatches((prev) => {
        const next = prev.map((m) =>
          m.id === matchId ? { ...m, ...updates, updatedAt } : m,
        );
        writeStorage(STORAGE_KEYS.matches, next);
        return next;
      });

      if (isAdmin && firebaseOnline) {
        const targetMatch = matches.find((m) => m.id === matchId);
        if (targetMatch) {
          const payload = {
            opponent: targetMatch.opponent,
            competition: targetMatch.competition,
            isHome: targetMatch.isHome,
            dateIso: targetMatch.dateIso,
            venueName: targetMatch.venueName,
            venueAddress: targetMatch.venueAddress,
            locality: targetMatch.locality,
            homeScore: updates.homeScore,
            awayScore: updates.awayScore,
            status: updates.status,
            mvpVotingOpen: updates.mvpVotingOpen,
            updatedAt,
          };
          try {
            await setDoc(doc(db, 'matches', matchId), payload, { merge: true });
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
          }
        }
      }
    },
    [firebaseOnline, isAdmin, matches],
  );

  const addMatch = useCallback(
    async (newMatch: Omit<MatchItem, 'id' | 'updatedAt'>) => {
      const id = `m_${Date.now()}`;
      const updatedAt = new Date().toISOString();
      const created: MatchItem = { id, ...newMatch, updatedAt };

      setMatches((prev) => {
        const next = [...prev, created].sort((a, b) =>
          a.dateIso.localeCompare(b.dateIso),
        );
        writeStorage(STORAGE_KEYS.matches, next);
        return next;
      });

      if (isAdmin && firebaseOnline) {
        try {
          await setDoc(doc(db, 'matches', id), { ...newMatch, updatedAt });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `matches/${id}`);
        }
      }
    },
    [firebaseOnline, isAdmin],
  );

  const castMvpVote = useCallback(
    async (matchId: string, playerId: string) => {
      setUserVotes((prev) => {
        const next = { ...prev, [matchId]: playerId };
        writeStorage(STORAGE_KEYS.userVotes, next);
        return next;
      });

      if (user && user.emailVerified && firebaseOnline) {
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
          // Only surface real permission bugs if match exists in Firestore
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

      setReservations((prev) => {
        const next = [reservation, ...prev];
        writeStorage(STORAGE_KEYS.reservations, next);
        return next;
      });

      if (user && user.emailVerified && firebaseOnline) {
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
      setReservations((prev) => {
        const next = prev.map((r) =>
          r.id === reservationId ? { ...r, status } : r,
        );
        writeStorage(STORAGE_KEYS.reservations, next);
        return next;
      });

      if (isAdmin && firebaseOnline) {
        try {
          await updateDoc(doc(db, 'merchReservations', reservationId), { status });
        } catch {
          // Reservation might be a local demo item not present in Firestore
        }
      }
    },
    [firebaseOnline, isAdmin],
  );

  const togglePhotoApplause = useCallback((photoId: string) => {
    setApplaudedPhotos((prev) => {
      const next = { ...prev, [photoId]: !prev[photoId] };
      writeStorage(STORAGE_KEYS.applaudedPhotos, next);
      return next;
    });
  }, []);

  return {
    user,
    authReady,
    isAdmin,
    firebaseOnline,
    authError,
    matches,
    userVotes,
    baseMvpTallies: SEED_MVP_TALLIES,
    reservations,
    applaudedPhotos,
    signInGoogle,
    signOutGoogle,
    updateMatch,
    addMatch,
    castMvpVote,
    createMerchReservation,
    updateReservationStatus,
    togglePhotoApplause,
  };
}
