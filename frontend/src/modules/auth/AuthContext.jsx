import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useDbVersion } from '../../hooks/useDbVersion';
import * as authService from '../../services/authService';
import { getUserById } from '../../services/userService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  useDbVersion();

  const user = userId ? getUserById(userId) : null;

  useEffect(() => {
    authService.restoreSession().then((result) => {
      if (result.userId) setUserId(result.userId);
      setLoading(false);
    });
  }, []);

  const signIn = useCallback(async (credentials) => {
    const result = await authService.login(credentials);
    if (result.userId) setUserId(result.userId);
    return result;
  }, []);

  const signOut = useCallback(async () => {
    await authService.logout();
    setUserId(null);
  }, []);

  const activeUser = user?.isActive ? user : null;
  const value = useMemo(
    () => ({ user: activeUser, loading, signIn, signOut }),
    [activeUser, loading, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}