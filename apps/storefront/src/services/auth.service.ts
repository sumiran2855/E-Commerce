import { emailSchema } from '@nextcommerce/validation';
import { ApiClientError, apiGateway } from '@/lib/api-gateway';
import type { AuthErrorCode } from '@/types/storefront';

export interface MockAuthResponse {
  success: boolean;
  message: string;
  errorCode?: AuthErrorCode;
  requiresVerification?: boolean;
  devOtp?: string;
  expiresInSeconds?: number;
  user?: {
    id: string;
    name: string;
    email: string;
    role?: string;
  };
}

const delay = (ms = 650) => new Promise((resolve) => setTimeout(resolve, ms));

export async function loginWithPassword(
  identifier: string,
  password: string,
): Promise<MockAuthResponse> {
  const normalized = identifier.trim().toLowerCase();

  if (!emailSchema.safeParse(normalized).success) {
    return {
      success: false,
      errorCode: 'invalid_credentials',
      message: 'Please sign in with your registered email address.',
    };
  }

  try {
    const res = await apiGateway.auth.login({
      email: normalized,
      password,
    });

    return {
      success: true,
      message: res.message ?? 'Signed in successfully.',
      user: res.data.user,
    };
  } catch (err) {
    if (err instanceof ApiClientError) {
      if (err.statusCode === 403) {
        return {
          success: false,
          errorCode: 'account_not_verified',
          message: err.message || 'Please verify your email address before signing in.',
        };
      }
      if (err.statusCode === 401) {
        const isLocked = err.message.toLowerCase().includes('locked');
        return {
          success: false,
          errorCode: isLocked ? 'too_many_attempts' : 'invalid_credentials',
          message: err.message || 'Incorrect email or password. Please try again.',
        };
      }
      if (err.statusCode === 503 || err.statusCode === 500) {
        return {
          success: false,
          errorCode: 'network_error',
          message: err.message || 'Authentication service is temporarily unavailable.',
        };
      }
      return {
        success: false,
        errorCode: 'general',
        message: err.message,
      };
    }

    return {
      success: false,
      errorCode: 'network_error',
      message: 'Unable to reach DMarket API Gateway. Please ensure the backend is running.',
    };
  }
}

export async function registerCustomer(payload: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
}): Promise<MockAuthResponse> {
  const normalizedEmail = payload.email.trim().toLowerCase();

  try {
    const registerRes = await apiGateway.auth.register({
      name: payload.fullName.trim(),
      email: normalizedEmail,
      password: payload.password,
    });

    return {
      success: true,
      requiresVerification: true,
      expiresInSeconds: registerRes.data?.expiresInSeconds,
      devOtp: registerRes.data?.devOtp,
      message:
        registerRes.message ??
        'Account created! Enter the 6-digit verification code sent to your email.',
      user: registerRes.data,
    };
  } catch (err) {
    if (err instanceof ApiClientError) {
      if (err.statusCode === 409) {
        return {
          success: false,
          errorCode: 'account_exists',
          message: 'An account with this email address already exists. Please sign in instead.',
        };
      }
      if (err.statusCode === 503 || err.statusCode === 500) {
        return {
          success: false,
          errorCode: 'network_error',
          message: err.message || 'Registration service is temporarily unavailable.',
        };
      }
      return {
        success: false,
        errorCode: 'general',
        message: err.message,
      };
    }

    return {
      success: false,
      errorCode: 'network_error',
      message: 'Unable to reach DMarket API Gateway. Please ensure the backend is running.',
    };
  }
}

export async function logoutCustomer(): Promise<void> {
  try {
    await apiGateway.auth.logout();
  } catch {
    // Best-effort logout even if gateway is unreachable
  }
}

export async function loginWithGoogle(): Promise<MockAuthResponse> {
  await delay(800);
  return {
    success: true,
    message: 'Authenticated with Google.',
    user: {
      id: 'cust-google',
      name: 'Priya Nair',
      email: 'priya.nair@dmarket.in',
    },
  };
}

export async function requestPasswordReset(identifier: string): Promise<MockAuthResponse> {
  await delay(600);
  if (identifier.trim().toLowerCase() === 'network@dmarket.in') {
    return {
      success: false,
      errorCode: 'network_error',
      message: 'Unable to reach verification service. Please check your connection and retry.',
    };
  }
  return {
    success: true,
    message: `Verification code sent to ${identifier}.`,
  };
}

export async function verifyEmailOtp(email: string, otp: string): Promise<MockAuthResponse> {
  try {
    const res = await apiGateway.auth.verifyEmailOtp({
      email: email.trim().toLowerCase(),
      code: otp.trim(),
    });
    return {
      success: true,
      message: res.message ?? 'Email verified successfully.',
      user: res.data.user,
    };
  } catch (err) {
    if (err instanceof ApiClientError) {
      const msg = err.message || 'Invalid verification code. Please try again.';
      const lower = msg.toLowerCase();
      if (lower.includes('too many')) {
        return { success: false, errorCode: 'too_many_attempts', message: msg };
      }
      if (lower.includes('expired')) {
        return { success: false, errorCode: 'reset_link_expired', message: msg };
      }
      return { success: false, errorCode: 'verification_failed', message: msg };
    }
    return {
      success: false,
      errorCode: 'network_error',
      message: 'Unable to verify code right now. Please try again.',
    };
  }
}

export async function resendEmailOtp(email: string): Promise<MockAuthResponse> {
  try {
    const res = await apiGateway.auth.resendEmailOtp(email.trim().toLowerCase());
    return {
      success: true,
      message: res.message ?? `A new 6-digit code has been sent to ${email}.`,
      devOtp: res.data?.devOtp,
      expiresInSeconds: res.data?.expiresInSeconds,
    };
  } catch (err) {
    if (err instanceof ApiClientError) {
      return { success: false, errorCode: 'general', message: err.message };
    }
    return {
      success: false,
      errorCode: 'network_error',
      message: 'Unable to resend verification code. Please try again.',
    };
  }
}

export async function verifyOtp(otp: string): Promise<MockAuthResponse> {
  await delay(600);
  if (otp === '000000') {
    return {
      success: false,
      errorCode: 'verification_failed',
      message: 'Invalid verification code. Please check and try again.',
    };
  }
  if (otp === '111111') {
    return {
      success: false,
      errorCode: 'reset_link_expired',
      message: 'This OTP has expired. Please request a new code.',
    };
  }
  if (otp === '999999') {
    return {
      success: false,
      errorCode: 'too_many_attempts',
      message: 'Too many failed verification attempts. Please wait 15 minutes before retrying.',
    };
  }

  return {
    success: true,
    message: 'Verification successful.',
  };
}

export async function resendVerificationEmail(email: string): Promise<MockAuthResponse> {
  await delay(500);
  return {
    success: true,
    message: `A fresh verification link has been sent to ${email}.`,
  };
}

export async function resetPassword(): Promise<MockAuthResponse> {
  await delay(650);
  return {
    success: true,
    message: 'Your password has been updated. You can now sign in with your new password.',
  };
}
