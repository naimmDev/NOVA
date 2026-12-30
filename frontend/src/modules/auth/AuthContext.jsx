import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useDbVersion } from '../../hooks/useDbVersion';
import * as authService from '../../services/authService';
import { getUserById } from '../../services/userService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [userId, setUserId] = useState(authService.getSessionUserId);
  useDbVersion();

  const user = userId ? getUserById(userId) : null;

  const startWith = useCallback((result) => {
    if (result.userId) setUserId(result.userId);
    return result;
  }, []);

    const signIn = useCallback(async (credentials) => startWith(await authService.login(credentials)), [startWith]);
  const signInDemo = useCallback(async (email) => startWith(await authService.loginAsDemo(email)), [startWith]);
  const signOut = useCallback(() => {
    authService.logout();
    setUserId(null);
  }, []);

  const activeUser = user?.isActive ? user : null;
  const value = useMemo(
    () => ({ user: activeUser, signIn, signInDemo, signOut }),
    [activeUser, signIn, signInDemo, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}