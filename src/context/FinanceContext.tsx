import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getFirestoreErrorMessage } from '../lib/authErrors';
import {
  Category,
  createId,
  DEFAULT_CATEGORIES,
  Entry,
  isStoredEntry,
  OTHERS_CATEGORY_ID,
  sortNewestFirst,
} from '../utils/entries';

const KNOWN_CATEGORY_IDS = new Set(DEFAULT_CATEGORIES.map((c) => c.id));

type NewEntry = Omit<Entry, 'id' | 'createdAt'>;

type FinanceContextValue = {
  entries: Entry[];
  categories: Category[];
  isLoaded: boolean;
  error: string | null;
  addEntry: (entry: NewEntry) => void;
  updateEntry: (id: string, entry: NewEntry) => void;
  deleteEntry: (id: string) => void;
  getCategory: (id: string | null) => Category | undefined;
};

const FinanceContext = createContext<FinanceContextValue | null>(null);

function withKnownCategory(entry: Entry): Entry {
  if (entry.type === 'income') return entry.categoryId === null ? entry : { ...entry, categoryId: null };
  if (entry.categoryId !== null && KNOWN_CATEGORY_IDS.has(entry.categoryId)) return entry;
  return { ...entry, categoryId: OTHERS_CATEGORY_ID };
}

function entriesRef(userId: string) {
  return collection(db, 'users', userId, 'entries');
}

export function FinanceProvider({ children, userId }: { children: ReactNode; userId: string | null }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userId === null) {
      setEntries([]);
      setIsLoaded(true);
      setError(null);
      return;
    }

    setIsLoaded(false);
    const unsubscribe = onSnapshot(
      entriesRef(userId),
      (snapshot) => {
        const loaded = snapshot.docs
          .map((entryDoc) => ({ ...entryDoc.data(), id: entryDoc.id }))
          .filter(isStoredEntry)
          .map(withKnownCategory);
        setEntries(sortNewestFirst(loaded));
        setIsLoaded(true);
        setError(null);
      },
      (snapshotError) => {
        console.log('Could not load entries:', snapshotError);
        setError(getFirestoreErrorMessage(snapshotError));
        setIsLoaded(true);
      },
    );

    return unsubscribe;
  }, [userId]);

  const addEntry = useCallback(
    (entry: NewEntry) => {
      if (userId === null) return;
      const id = createId('tx');
      const created: Entry = { ...entry, id, createdAt: new Date().toISOString() };
      setDoc(doc(entriesRef(userId), id), created).catch((error_) => {
        console.log('Could not save entry:', error_);
        setError(getFirestoreErrorMessage(error_));
      });
    },
    [userId],
  );

  const updateEntry = useCallback(
    (id: string, entry: NewEntry) => {
      if (userId === null) return;
      setDoc(doc(entriesRef(userId), id), entry, { merge: true }).catch((error_) => {
        console.log('Could not update entry:', error_);
        setError(getFirestoreErrorMessage(error_));
      });
    },
    [userId],
  );

  const deleteEntry = useCallback(
    (id: string) => {
      if (userId === null) return;
      deleteDoc(doc(entriesRef(userId), id)).catch((error_) => {
        console.log('Could not delete entry:', error_);
        setError(getFirestoreErrorMessage(error_));
      });
    },
    [userId],
  );

  const getCategory = useCallback(
    (id: string | null) => (id === null ? undefined : DEFAULT_CATEGORIES.find((c) => c.id === id)),
    [],
  );

  const value = useMemo(
    () => ({
      entries,
      categories: DEFAULT_CATEGORIES,
      isLoaded,
      error,
      addEntry,
      updateEntry,
      deleteEntry,
      getCategory,
    }),
    [entries, isLoaded, error, addEntry, updateEntry, deleteEntry, getCategory],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const context = useContext(FinanceContext);
  if (!context) throw new Error('useFinance must be used inside FinanceProvider');
  return context;
}
