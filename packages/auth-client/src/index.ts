export { AuthProvider, useAuth } from './auth-provider';
export type { AuthContextValue, AuthProviderProps } from './auth-provider';
export { createMockAuthAdapter } from './mock-adapter';
export type { MockAuthAdapterOptions } from './mock-adapter';
export {
  DEFAULT_SESSION_LIFETIME_MS,
  MAX_SESSION_LIFETIME_MS,
  MIN_SESSION_LIFETIME_MS,
  clampSessionExpiry,
  clearCookie,
  createSessionExpiry,
  getSessionRemainingMs,
  isSessionExpired,
  parseExpiryMs,
  resolveSessionLifetimeMs,
} from './session';
export { getNavigationForRole } from './types';
export type { AuthAdapter, NavItem } from './types';
