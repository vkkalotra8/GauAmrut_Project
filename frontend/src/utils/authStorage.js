const TOKEN_KEY = 'token';
const USER_KEY = 'user';
const REMEMBER_ME_KEY = 'rememberMe';

const canUseStorage = (storage) => {
  try {
    const testKey = '__gauamrut_storage_test__';
    storage.setItem(testKey, '1');
    storage.removeItem(testKey);
    return true;
  } catch (error) {
    return false;
  }
};

const readJson = (value) => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
};

const migrateLegacyLocalStorage = () => {
  if (!canUseStorage(window.sessionStorage) || !canUseStorage(window.localStorage)) {
    return;
  }

  const hasSessionToken = window.sessionStorage.getItem(TOKEN_KEY);
  if (hasSessionToken) return;

  const legacyToken = window.localStorage.getItem(TOKEN_KEY);
  const legacyUser = window.localStorage.getItem(USER_KEY);
  if (!legacyToken) return;

  window.sessionStorage.setItem(TOKEN_KEY, legacyToken);
  if (legacyUser) window.sessionStorage.setItem(USER_KEY, legacyUser);

  // Clear shared localStorage auth so different tabs can keep independent sessions.
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
};

export const getAuthToken = () => {
  if (typeof window === 'undefined') return null;
  migrateLegacyLocalStorage();
  const sessionToken = canUseStorage(window.sessionStorage)
    ? window.sessionStorage.getItem(TOKEN_KEY)
    : null;
  if (sessionToken) return sessionToken;
  return canUseStorage(window.localStorage) ? window.localStorage.getItem(TOKEN_KEY) : null;
};

export const getAuthUser = () => {
  if (typeof window === 'undefined') return null;
  migrateLegacyLocalStorage();
  const sessionUser = canUseStorage(window.sessionStorage)
    ? readJson(window.sessionStorage.getItem(USER_KEY))
    : null;
  if (sessionUser) return sessionUser;
  return canUseStorage(window.localStorage) ? readJson(window.localStorage.getItem(USER_KEY)) : null;
};

export const setAuthSession = ({ token, user, remember = false }) => {
  if (typeof window === 'undefined') return;

  if (canUseStorage(window.sessionStorage)) {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
    if (user) window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  if (canUseStorage(window.localStorage)) {
    if (remember) {
      if (token) window.localStorage.setItem(TOKEN_KEY, token);
      if (user) window.localStorage.setItem(USER_KEY, JSON.stringify(user));
      window.localStorage.setItem(REMEMBER_ME_KEY, 'true');
    } else {
      window.localStorage.removeItem(REMEMBER_ME_KEY);
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
    }
  }
};

export const getRememberMePreference = () => {
  if (typeof window === 'undefined' || !canUseStorage(window.localStorage)) return false;
  return window.localStorage.getItem(REMEMBER_ME_KEY) === 'true';
};

export const setRememberMePreference = (enabled) => {
  if (typeof window === 'undefined' || !canUseStorage(window.localStorage)) return;
  if (enabled) {
    window.localStorage.setItem(REMEMBER_ME_KEY, 'true');
  } else {
    window.localStorage.removeItem(REMEMBER_ME_KEY);
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  }
};

export const clearAuthSession = () => {
  if (typeof window !== 'undefined' && canUseStorage(window.sessionStorage)) {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(USER_KEY);
  }
  if (typeof window !== 'undefined' && canUseStorage(window.localStorage)) {
    window.localStorage.removeItem(REMEMBER_ME_KEY);
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  }
};
