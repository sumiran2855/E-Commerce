import {
  ApiClientError,
  createBrowserApiClient,
  type RequestOptions,
} from '@nextcommerce/api-client';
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
  totalInPaise: number;
  createdAt: string;
}

/**
 * In-memory access token store (never persisted to localStorage/sessionStorage).
 * Refresh tokens are managed via HttpOnly cookies by the Backend API Gateway.
 */
let inMemoryAccessToken: string | null = null;

export function setGatewayAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getGatewayAccessToken(): string | null {
  return inMemoryAccessToken;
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
  csrfCookieName: 'nc_csrf_token',
  csrfHeaderName: 'X-CSRF-Token',
  onUnauthorized: () => {
    inMemoryAccessToken = null;
  },
});

browserClient.raw.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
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
        browserClient.post<GatewayResponse<AuthUserDto>, RegisterRequestDto>(
          '/auth/register',
          payload,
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
      }
    },

    async me() {
      return unwrap(browserClient.get<GatewayResponse<AuthUserDto>>('/auth/me'));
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
