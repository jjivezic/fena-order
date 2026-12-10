import { createContext, useContext, useState, type ReactNode } from 'react';

const STORAGE_KEY = 'fena.customer.email';

interface SessionValue {
  email: string | null;
  setEmail: (email: string) => void;
  clear: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [email, setEmailState] = useState<string | null>(() =>
    typeof window === 'undefined' ? null : window.localStorage.getItem(STORAGE_KEY),
  );

  const setEmail = (value: string) => {
    window.localStorage.setItem(STORAGE_KEY, value);
    setEmailState(value);
  };

  const clear = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setEmailState(null);
  };

  // The compiler memoizes this object, so consumers only re-render when `email` changes.
  const value: SessionValue = { email, setEmail, clear };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return context;
}
