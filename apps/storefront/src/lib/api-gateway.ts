import {
  ApiClientError,
  createBrowserApiClient,
  type RequestOptions,
} from '@nextcommerce/api-client';
import {
  clampSessionExpiry,
  clearCookie,
  DEFAULT_SESSION_LIFETIME_MS,
  parseExpiryMs,
} from '@nextcommerce/auth-client';
import { publish } from '@nextcommerce/event-bus';
import { storefrontEnv } from '@/lib/env';

/**
 * Standard response envelope returned by the DMarket NestJS API Gateway.
 */
export interface GatewayResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  timestamp: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface LoginResponseDto {
  accessToken: string;
  user: AuthUserDto;
}

export interface RegisterResponseDto extends AuthUserDto {
  isEmailVerified?: boolean;
  verificationRequired?: boolean;
  expiresInSeconds?: number;
  devOtp?: string;
}

export interface VerifyEmailOtpRequestDto {
  email: string;
  code: string;
}

export interface ResendEmailOtpResponseDto {
  sent: boolean;
  expiresInSeconds: number;
  cooldownSeconds: number;
  devOtp?: string;
}

export interface RegisterRequestDto {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface CartItemDto {
  productId: string;
  sku?: string;
  sellerId?: string;
  quantity: number;
  displayPriceInPaise: number;
  titleSnapshot?: string;
  imageSnapshot?: string;
}

export interface CartSummaryDto {
  items: CartItemDto[];
  itemCount: number;
  subtotalInPaise: number;
  deliveryChargeInPaise: number;
  totalInPaise: number;
}

export interface ShippingAddressDto {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string;
}

export interface OrderItemDto {
  productId: string;
  sku?: string;
  sellerId?: string;
  titleSnapshot: string;
  unitPriceInPaise: number;
  quantity: number;
  imageSnapshot?: string;
}

export interface CreateOrderRequestDto {
  items: OrderItemDto[];
  shippingAddress: ShippingAddressDto;
  deliveryMethod?: 'standard' | 'express';
}

export interface OrderRecordDto {
  _id: string;
  orderNumber: string;
  userId: string;
  status: string;
  paymentStatus: string;
  deliveryMethod: string;
  items: OrderItemDto[];
  shippingAddress?: ShippingAddressDto;
  subtotalInPaise: number;
  deliveryChargeInPaise: number;
  couponCode?: string;
  couponDiscountInPaise?: number;
  totalInPaise: number;
  createdAt: string;
}

export type GenderValue = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';

export interface AccountPreferencesDto {
  emailNotifications: boolean;
  smsNotifications: boolean;
  promoOffers: boolean;
}

export interface UserAddressDto {
  _id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  landmark?: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
  isDefault: boolean;
}

export interface UserProfileDto {
  _id?: string;
  authUserId: string;
  fullName: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  dateOfBirth?: string;
  gender?: GenderValue;
  preferences?: AccountPreferencesDto;
  deletionRequestedAt?: string | null;
  deletionReason?: string | null;
  addresses: UserAddressDto[];
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: GenderValue;
  preferences?: Partial<AccountPreferencesDto>;
}

export interface AddressPayload {
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pinCode: string;
  country?: string;
  landmark?: string;
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
}

export interface BackendCouponDto {
  _id: string;
  code: string;
  title: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
  discountValue: number;
  minOrderValueInPaise: number;
  maxDiscountInPaise?: number;
  expiryDate: string;
  audience: 'PUBLIC' | 'MEMBER';
  perUserLimit: number;
  isActive: boolean;
}

export interface CouponRedemptionDto {
  _id: string;
  couponId: string;
  couponCode: string;
  userId: string;
  orderId: string;
  orderNumber?: string;
  subtotalInPaise: number;
  discountAmountInPaise: number;
  freeDelivery: boolean;
  status: 'RESERVED' | 'REDEEMED' | 'RELEASED' | 'RESTORED';
  reservedAt: string;
  redeemedAt?: string;
  createdAt?: string;
}

/**
 * In-memory access token and session expiry store (never persisted to localStorage/sessionStorage).
 * Refresh tokens are managed via HttpOnly cookies by the Backend API Gateway.
 */
let inMemoryAccessToken: string | null = null;
let inMemorySessionExpiresAt: string | null = null;

/** Auth endpoint paths where a 401 should NOT trigger global session-expired logout. */
const AUTH_ENDPOINT_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

const CSRF_COOKIE_NAME = 'nc_csrf_token';

/**
 * Extracts the `exp` claim from a JWT payload strictly to cap client-side expiry.
 * Never used for authorization decisions (backend always verifies token signatures).
 */
export function extractJwtExpiryIso(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const decoded =
      typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(decoded) as { exp?: number };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return null;
    }
    return new Date(payload.exp * 1000).toISOString();
  } catch {
    return null;
  }
}

export function setGatewayAccessToken(token: string | null, expiresAt?: string | null): void {
  inMemoryAccessToken = token;
  if (!token) {
    inMemorySessionExpiresAt = null;
    return;
  }
  const tokenExp = expiresAt ?? extractJwtExpiryIso(token);
  inMemorySessionExpiresAt = clampSessionExpiry(tokenExp, DEFAULT_SESSION_LIFETIME_MS);
}

export function getGatewayAccessToken(): string | null {
  if (!inMemoryAccessToken) return null;
  const expiryMs = parseExpiryMs(inMemorySessionExpiresAt);
  if (expiryMs !== null && Date.now() >= expiryMs) {
    inMemoryAccessToken = null;
    inMemorySessionExpiresAt = null;
    return null;
  }
  return inMemoryAccessToken;
}

export function getGatewaySessionExpiresAt(): string | null {
  return inMemorySessionExpiresAt;
}

export function clearAuthCookies(): void {
  clearCookie(CSRF_COOKIE_NAME);
  clearCookie('accessToken');
  clearCookie('refreshToken');
  clearCookie('session');
}

export function getGuestSessionId(): string {
  if (typeof window === 'undefined') return 'ssr-guest';
  const key = 'dmarket-guest-session-id';
  let existing = window.localStorage.getItem(key);
  if (!existing) {
    existing = `guest-${crypto.randomUUID()}`;
    window.localStorage.setItem(key, existing);
  }
  return existing;
}

const browserClient = createBrowserApiClient({
  baseUrl: storefrontEnv.NEXT_PUBLIC_API_BASE_URL,
  timeoutMs: 15_000,
  csrfCookieName: CSRF_COOKIE_NAME,
  csrfHeaderName: 'X-CSRF-Token',
  onUnauthorized: (requestUrl) => {
    const isAuthEndpoint = Boolean(
      requestUrl && AUTH_ENDPOINT_PATHS.some((path) => requestUrl.includes(path)),
    );
    const hadSession = Boolean(inMemoryAccessToken);
    inMemoryAccessToken = null;
    inMemorySessionExpiresAt = null;
    clearAuthCookies();
    if (hadSession && !isAuthEndpoint) {
      publish('user:logged-out', { reason: 'session-expired' });
    }
  },
});

browserClient.raw.interceptors.request.use((config) => {
  const activeToken = getGatewayAccessToken();
  if (activeToken) {
    config.headers.set('Authorization', `Bearer ${activeToken}`);
  } else {
    config.headers.set('X-Guest-Session-Id', getGuestSessionId());
  }
  config.headers.set('X-Correlation-Id', crypto.randomUUID());
  return config;
});

async function unwrap<T>(promise: Promise<GatewayResponse<T>>): Promise<GatewayResponse<T>> {
  return promise;
}

/**
 * Centralized Frontend API Gateway Hub connecting Storefront to Backend microservices
 * via the NestJS API Gateway (`http://localhost:4000/api/v1`).
 */
export const apiGateway = {
  baseUrl: storefrontEnv.NEXT_PUBLIC_API_BASE_URL,

  get<T>(path: string, options?: RequestOptions) {
    return unwrap(browserClient.get<GatewayResponse<T>>(path, options));
  },

  post<T, B = unknown>(path: string, body?: B, options?: RequestOptions) {
    return unwrap(browserClient.post<GatewayResponse<T>, B>(path, body, options));
  },

  put<T, B = unknown>(path: string, body?: B, options?: RequestOptions) {
    return unwrap(browserClient.put<GatewayResponse<T>, B>(path, body, options));
  },

  patch<T, B = unknown>(path: string, body?: B, options?: RequestOptions) {
    return unwrap(browserClient.patch<GatewayResponse<T>, B>(path, body, options));
  },

  delete<T>(path: string, options?: RequestOptions) {
    return unwrap(browserClient.delete<GatewayResponse<T>>(path, options));
  },

  health() {
    return unwrap(
      browserClient.get<GatewayResponse<{ gateway: string; status: string }>>('/status'),
    );
  },

  auth: {
    async register(payload: RegisterRequestDto) {
      return unwrap(
        browserClient.post<GatewayResponse<RegisterResponseDto>, RegisterRequestDto>(
          '/auth/register',
          payload,
        ),
      );
    },

    async verifyEmailOtp(payload: VerifyEmailOtpRequestDto) {
      const res = await unwrap(
        browserClient.post<GatewayResponse<LoginResponseDto>, VerifyEmailOtpRequestDto>(
          '/auth/verify-email-otp',
          payload,
        ),
      );
      if (res.data?.accessToken) {
        setGatewayAccessToken(res.data.accessToken);
      }
      return res;
    },

    async resendEmailOtp(email: string) {
      return unwrap(
        browserClient.post<GatewayResponse<ResendEmailOtpResponseDto>, { email: string }>(
          '/auth/resend-email-otp',
          { email },
        ),
      );
    },

    async login(payload: LoginRequestDto) {
      const res = await unwrap(
        browserClient.post<GatewayResponse<LoginResponseDto>, LoginRequestDto>(
          '/auth/login',
          payload,
        ),
      );
      if (res.data?.accessToken) {
        setGatewayAccessToken(res.data.accessToken);
      }
      return res;
    },

    async refresh() {
      const res = await unwrap(
        browserClient.post<GatewayResponse<LoginResponseDto>>('/auth/refresh', {}),
      );
      if (res.data?.accessToken) {
        setGatewayAccessToken(res.data.accessToken);
      }
      return res;
    },

    async logout() {
      try {
        return await unwrap(
          browserClient.post<GatewayResponse<{ loggedOut: boolean }>>('/auth/logout', {}),
        );
      } finally {
        setGatewayAccessToken(null);
        clearAuthCookies();
      }
    },

    async me() {
      return unwrap(browserClient.get<GatewayResponse<AuthUserDto>>('/auth/me'));
    },

    async changePassword(payload: { currentPassword: string; newPassword: string }) {
      return unwrap(
        browserClient.post<
          GatewayResponse<{ changed: boolean }>,
          { currentPassword: string; newPassword: string }
        >('/auth/change-password', payload),
      );
    },
  },

  users: {
    getMe() {
      return unwrap(browserClient.get<GatewayResponse<UserProfileDto>>('/users/me'));
    },
    updateMe(payload: UpdateProfilePayload) {
      return unwrap(
        browserClient.patch<GatewayResponse<UserProfileDto>, UpdateProfilePayload>(
          '/users/me',
          payload,
        ),
      );
    },
    updateAvatar(avatarUrl: string) {
      return unwrap(
        browserClient.put<GatewayResponse<UserProfileDto>, { avatarUrl: string }>(
          '/users/me/avatar',
          { avatarUrl },
        ),
      );
    },
    removeAvatar() {
      return unwrap(browserClient.delete<GatewayResponse<UserProfileDto>>('/users/me/avatar'));
    },
    listAddresses() {
      return unwrap(browserClient.get<GatewayResponse<UserAddressDto[]>>('/users/me/addresses'));
    },
    addAddress(payload: AddressPayload) {
      return unwrap(
        browserClient.post<GatewayResponse<UserAddressDto[]>, AddressPayload>(
          '/users/me/addresses',
          payload,
        ),
      );
    },
    updateAddress(addressId: string, payload: Partial<AddressPayload>) {
      return unwrap(
        browserClient.patch<GatewayResponse<UserAddressDto[]>, Partial<AddressPayload>>(
          `/users/me/addresses/${encodeURIComponent(addressId)}`,
          payload,
        ),
      );
    },
    setDefaultAddress(addressId: string, type: 'shipping' | 'billing' | 'both' = 'both') {
      return unwrap(
        browserClient.patch<
          GatewayResponse<UserAddressDto[]>,
          { type: 'shipping' | 'billing' | 'both' }
        >(`/users/me/addresses/${encodeURIComponent(addressId)}/default`, { type }),
      );
    },
    deleteAddress(addressId: string) {
      return unwrap(
        browserClient.delete<GatewayResponse<UserAddressDto[]>>(
          `/users/me/addresses/${encodeURIComponent(addressId)}`,
        ),
      );
    },
    requestDeletion(payload: { confirmText: string; reason?: string }) {
      return unwrap(
        browserClient.post<
          GatewayResponse<{ requested: boolean; deletionRequestedAt: string }>,
          { confirmText: string; reason?: string }
        >('/users/me/deletion-request', payload),
      );
    },
  },

  coupons: {
    list(page = 1, limit = 20) {
      return unwrap(
        browserClient.get<GatewayResponse<BackendCouponDto[]>>(
          `/coupons?page=${page}&limit=${limit}`,
        ),
      );
    },
    myUsage(page = 1, limit = 20) {
      return unwrap(
        browserClient.get<GatewayResponse<CouponRedemptionDto[]>>(
          `/coupons/my-usage?page=${page}&limit=${limit}`,
        ),
      );
    },
  },

  cart: {
    get() {
      return unwrap(browserClient.get<GatewayResponse<CartSummaryDto>>('/cart'));
    },
    addItem(payload: CartItemDto) {
      return unwrap(
        browserClient.post<GatewayResponse<CartSummaryDto>, CartItemDto>('/cart/items', payload),
      );
    },
    updateItem(productId: string, quantity: number) {
      return unwrap(
        browserClient.patch<GatewayResponse<CartSummaryDto>, { quantity: number }>(
          `/cart/items/${encodeURIComponent(productId)}`,
          { quantity },
        ),
      );
    },
    removeItem(productId: string) {
      return unwrap(
        browserClient.delete<GatewayResponse<CartSummaryDto>>(
          `/cart/items/${encodeURIComponent(productId)}`,
        ),
      );
    },
    sync(items: CartItemDto[]) {
      return unwrap(
        browserClient.post<GatewayResponse<CartSummaryDto>, { items: CartItemDto[] }>(
          '/cart/sync',
          { items },
        ),
      );
    },
    clear() {
      return unwrap(browserClient.delete<GatewayResponse<CartSummaryDto>>('/cart'));
    },
  },

  orders: {
    create(payload: CreateOrderRequestDto) {
      return unwrap(
        browserClient.post<GatewayResponse<OrderRecordDto>, CreateOrderRequestDto>(
          '/orders',
          payload,
        ),
      );
    },
    list(page = 1, limit = 20) {
      return unwrap(
        browserClient.get<GatewayResponse<OrderRecordDto[]>>(`/orders?page=${page}&limit=${limit}`),
      );
    },
    getById(id: string) {
      return unwrap(
        browserClient.get<GatewayResponse<OrderRecordDto>>(`/orders/${encodeURIComponent(id)}`),
      );
    },
  },
};

export { ApiClientError };
