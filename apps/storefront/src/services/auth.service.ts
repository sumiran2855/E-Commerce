import { emailSchema } from '@nextcommerce/validation';
import { ApiClientError, apiGateway } from '@/lib/api-gateway';
import type { AuthErrorCode } from '@/types/storefront';

export interface MockAuthResponse {
  success: boolean;
  message: string;
  errorCode?: AuthErrorCode;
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

    // Issue session tokens immediately after registration
    try {
      const loginRes = await apiGateway.auth.login({
        email: normalizedEmail,
        password: payload.password,
      });
      return {
        success: true,
        message: 'Account created and signed in successfully.',
        user: loginRes.data.user,
      };
    } catch {
      return {
        success: true,
        message: registerRes.message ?? 'Account created successfully. Please sign in.',
        user: registerRes.data,
      };
    }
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
