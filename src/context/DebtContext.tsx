import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { Debt } from '../utils/debts';
import { createId } from '../utils/entries';

const DEBTS_KEY = 'debts';

type NewDebt = Omit<Debt, 'id' | 'createdAt'>;

type DebtContextValue = {
  debts: Debt[];
  isLoaded: boolean;

  addDebt: (debt: NewDebt) => void;
  deleteDebt: (id: string) => void;
}; 

const DebtContext = createContext<DebtContextValue | null>(null); 

export function DebtProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(DEBTS_KEY)
      .then((rawDebts) => {
        if (!active) return;

        if (rawDebts) {
          setDebts(JSON.parse(rawDebts));
        }
      })
      .catch((error) => {
        console.log('Could not load debts:', error);
      })
      .finally(() => {
        if (active) {
          setIsLoaded(true);
        }
      });

    return () => {
      active = false;
    };

  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    AsyncStorage.setItem(DEBTS_KEY, JSON.stringify(debts))
      .catch((error) => {
        console.log('Could not save debts:', error);
      });
  }, [debts, isLoaded]); 
  
  const addDebt = useCallback((newDebt: NewDebt) => {
    const id = createId('debt');
  }, []);

  return (
    <DebtContext.Provider value={null}>
      {children}
    </DebtContext.Provider>
    
  );
}