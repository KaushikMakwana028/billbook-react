import { createSlice } from '@reduxjs/toolkit';

const getInitialUser = () => {
  try {
    const raw = localStorage.getItem('billbook_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const computeIsPlanExpired = (sub) => {
  if (!sub || typeof sub !== 'object') return false;
  return Boolean(
    sub.is_expired === true ||
      sub.status === 'expired' ||
      sub.has_active_plan === false
  );
};

const initialUser = getInitialUser();
const initialSubscription = initialUser?.subscription || null;

const initialState = {
  token: localStorage.getItem('billbook_token') || null,
  user: initialUser,
  subscription: initialSubscription,
  isPlanExpired: computeIsPlanExpired(initialSubscription),
  isAuthenticated: !!localStorage.getItem('billbook_token'),
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { token, user } = action.payload;
      const sub = user?.subscription || state.subscription || null;
      state.token = token;
      state.user = user;
      state.subscription = sub;
      state.isPlanExpired = computeIsPlanExpired(sub);
      state.isAuthenticated = true;
      state.error = null;
      if (token) localStorage.setItem('billbook_token', token);
      if (user) localStorage.setItem('billbook_user', JSON.stringify(user));
    },
    updateUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
      if (action.payload && Object.prototype.hasOwnProperty.call(action.payload, 'subscription')) {
        state.subscription = action.payload.subscription || null;
        state.isPlanExpired = computeIsPlanExpired(state.subscription);
      }
      localStorage.setItem('billbook_user', JSON.stringify(state.user));
    },
    setSubscription: (state, action) => {
      const sub = action.payload || null;
      state.subscription = sub;
      state.isPlanExpired = computeIsPlanExpired(sub);
      if (state.user) {
        state.user = { ...state.user, subscription: sub };
        localStorage.setItem('billbook_user', JSON.stringify(state.user));
      }
    },
    setPlanExpiredLock: (state, action) => {
      const { expired = true, subscription = null } = action.payload || {};
      const nextSub = subscription || state.subscription;
      state.subscription = nextSub;
      state.isPlanExpired = Boolean(expired);
      if (state.user && nextSub) {
        state.user = { ...state.user, subscription: nextSub };
        localStorage.setItem('billbook_user', JSON.stringify(state.user));
      }
    },
    logoutUser: (state) => {
      state.token = null;
      state.user = null;
      state.subscription = null;
      state.isPlanExpired = false;
      state.isAuthenticated = false;
      state.error = null;
      localStorage.removeItem('billbook_token');
      localStorage.removeItem('billbook_user');
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
      state.loading = false;
    },
  },
});

export const {
  setCredentials,
  updateUser,
  setSubscription,
  setPlanExpiredLock,
  logoutUser,
  setLoading,
  setError,
} = authSlice.actions;
export default authSlice.reducer;
