import axios from 'axios';
import api from '@/services/api';
import {
  getFirebaseAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  GithubAuthProvider,
  updateProfile,
} from '@/lib/firebase';

export interface AuthUser {
  id?: string;
  uid?: string;
  email?: string | null;
  fullName?: string | null;
  role?: 'ADMIN' | 'DOCTOR' | 'PATIENT' | 'USER';
  [key: string]: unknown;
}

export interface LoginParams {
  email: string;
  password: string;
  expectedRole?: 'ADMIN' | 'DOCTOR' | 'PATIENT';
}

export interface SocialLoginParams {
  expectedRole?: 'ADMIN' | 'DOCTOR' | 'PATIENT';
}

export interface PatientSignupInput {
  fullName: string;
  email: string;
  phone?: string;
  gender?: string;
  bloodGroup?: string;
  age?: string | number;
  password: string;
}

export interface DoctorSignupInput {
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  password: string;
  pmdcNumber?: string;
  specialty?: string;
  hospital?: string;
  qualifications?: string;
  experience?: string | number;
  medicalRegNumber?: string;
  firebaseUid?: string;
  idToken?: string;
  otp?: string;
  cnicFront?: File | null;
  cnicBack?: File | null;
  practiceLicense?: File | null;
  pmdcCertificate?: File | null;
}

export interface AdminSignupInput {
  fullName: string;
  email: string;
  organization?: string;
  role?: string;
  password: string;
  /** Developer bootstrap key; sent as the x-admin-bootstrap-key header. */
  bootstrapKey?: string;
}

interface AuthErrorLike {
  code?: string;
  message?: string;
  response?: {
    status?: number;
    data?: {
      code?: string;
      message?: string;
    };
  };
}

interface BackendAuthPayload {
  user?: AuthUser;
  role?: string;
  accessToken?: string;
  message?: string;
  /** Set when a social sign-in needs the emailed code before any session. */
  requiresEmailVerification?: boolean;
  email?: string;
  /** False when a social sign-in matched an existing account. */
  isNewUser?: boolean;
  /** False when the account exists but the verification email did not go out. */
  verificationEmailSent?: boolean;
  [key: string]: unknown;
}

/** Result of a Firebase social sign-in after the backend has answered. */
type SocialSession =
  | {
      requiresEmailVerification: true;
      backendData: BackendAuthPayload | null;
      idToken: string;
    }
  | {
      requiresEmailVerification: false;
      backendData: BackendAuthPayload | null;
      idToken: string;
      role: string;
      activeToken: string;
      userProfile: AuthUser;
    };

function asAuthError(error: unknown): AuthErrorLike {
  return typeof error === 'object' && error !== null ? (error as AuthErrorLike) : {};
}

/**
 * Backend error payloads carry a stable machine-readable `code`. Reading it is
 * more reliable than substring-matching a human message.
 */
function getBackendErrorCode(error: unknown): string | undefined {
  const err = error as {
    response?: { data?: { code?: string } };
  };
  return err?.response?.data?.code;
}

/** True when a social sign-in was refused because its email matches an existing account. */
export function isSocialLinkRequiredError(error: unknown): boolean {
  return (
    getBackendErrorCode(error) === 'SOCIAL_ACCOUNT_LINK_REQUIRED' ||
    // Firebase refuses first when the email already uses another provider.
    asAuthError(error).code === 'auth/account-exists-with-different-credential'
  );
}

/** True when the API refused the request because the email is unverified. */
export function isEmailNotVerifiedError(error: unknown): boolean {
  return getBackendErrorCode(error) === 'EMAIL_NOT_VERIFIED';
}

function normalizeAuthRole(role: string): AuthUser['role'] {
  const upper = role.toUpperCase();
  if (upper === 'ADMIN' || upper === 'DOCTOR' || upper === 'PATIENT' || upper === 'USER') {
    return upper;
  }
  return 'PATIENT';
}

/**
 * Creates a Firebase email/password account and sets its displayName.
 * Returns the Firebase user and a fresh ID token for the backend sync.
 * `created` is false when an existing account was reused: callers must never
 * delete that account when the backend refuses the sign-up.
 */
async function createFirebaseAccount(email: string, password: string, fullName?: string | null) {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth is not available.');
  }

  let credential: Awaited<ReturnType<typeof createUserWithEmailAndPassword>>;
  let created = true;
  try {
    credential = await createUserWithEmailAndPassword(auth, email, password);
  } catch (error: unknown) {
    // An earlier attempt can create the Firebase account and then fail before
    // the backend saves it, leaving every retry stuck on "already exists" and
    // never reaching the backend (so no code is sent). Reuse that account when
    // the password matches; the backend decides whether it may be reused.
    if (asAuthError(error).code !== 'auth/email-already-in-use') {
      throw error;
    }
    created = false;
    try {
      credential = await signInWithEmailAndPassword(auth, email, password);
    } catch (signInError: unknown) {
      // Wrong password for an existing account: on a sign-up form the useful
      // message is "already exists", not "invalid email or password".
      const code = asAuthError(signInError).code;
      throw code === 'auth/invalid-credential' || code === 'auth/wrong-password'
        ? error
        : signInError;
    }
  }
  const firebaseUser = credential.user;

  // Keep the name of an account that already has one.
  if (fullName && (created || !firebaseUser.displayName)) {
    try {
      await updateProfile(firebaseUser, { displayName: fullName });
    } catch (e) {
      console.warn('Could not update profile displayName:', e);
    }
  }

  const idToken = await firebaseUser.getIdToken();
  return { auth, firebaseUser, idToken, created };
}

/**
 * Runs a Firebase popup sign-in and syncs the account with the backend.
 *
 * Backend errors are thrown, never replaced with a Firebase-only session: the
 * backend decides whether the user may sign in. An unverified provider email
 * comes back as `requiresEmailVerification` with no session.
 */
async function firebaseSocialSignIn(
  provider: GoogleAuthProvider | GithubAuthProvider,
  expectedRole: 'ADMIN' | 'DOCTOR' | 'PATIENT',
): Promise<SocialSession> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth is not available.');
  }

  const credential = await signInWithPopup(auth, provider);
  const firebaseUser = credential.user;
  const idToken = await firebaseUser.getIdToken();

  const response = await api.post<BackendAuthPayload>(
    '/auth/social-sync',
    {
      idToken,
      firebaseUid: firebaseUser.uid,
      email: firebaseUser.email,
      fullName: firebaseUser.displayName,
      role: expectedRole,
    },
    {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    },
  );
  const backendData = response.data;

  if (backendData?.requiresEmailVerification === true) {
    return { requiresEmailVerification: true, backendData, idToken };
  }

  if (!backendData?.accessToken) {
    throw new Error('Sign-in could not be completed. Please try again.');
  }

  const role = backendData.user?.role || backendData.role || expectedRole;

  const userProfile: AuthUser = backendData.user || {
    id: firebaseUser.uid,
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    fullName: firebaseUser.displayName,
    role: normalizeAuthRole(role),
  };

  return {
    requiresEmailVerification: false,
    backendData,
    idToken,
    role,
    activeToken: backendData.accessToken,
    userProfile,
  };
}

export const authService = {
  /**
   * Synchronize auth tokens and roles across cookies and localStorage
   */
  setAuthSession(token: string, role?: string, user?: AuthUser | null) {
    if (typeof window === 'undefined') return;

    localStorage.setItem('accessToken', token);
    localStorage.setItem('token', token);

    document.cookie = `accessToken=${encodeURIComponent(token)}; path=/; SameSite=Lax; max-age=604800`;
    document.cookie = `token=${encodeURIComponent(token)}; path=/; SameSite=Lax; max-age=604800`;

    if (role) {
      const normalizedRole = String(role).toUpperCase();
      document.cookie = `userRole=${encodeURIComponent(normalizedRole)}; path=/; SameSite=Lax; max-age=604800`;
    }

    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
      if (user.uid) {
        localStorage.setItem('firebaseUid', user.uid);
      }
      // Store user ID for user-specific preferences (theme, sidebar, etc.)
      if (user.id) {
        localStorage.setItem('userId', user.id);
      } else if (user.uid) {
        localStorage.setItem('userId', user.uid);
      }
    }
  },

  /**
   * Recover auth session from storage on page refresh
   * This prevents users from being logged out when they refresh the page
   */
  recoverAuthSession() {
    if (typeof window === 'undefined') return null;

    const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
    const user = localStorage.getItem('user');

    if (!token) return null;

    try {
      return {
        accessToken: token,
        user: user ? JSON.parse(user) : null,
      };
    } catch (err) {
      console.error('Error recovering auth session:', err);
      return null;
    }
  },

  /**
   * Purge auth session completely from storage and cookies
   */
  clearAuthSession() {
    if (typeof window === 'undefined') return;

    localStorage.removeItem('token');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
    localStorage.removeItem('firebaseUid');
    localStorage.removeItem('userId');

    document.cookie = 'accessToken=; path=/; max-age=0';
    document.cookie = 'token=; path=/; max-age=0';
    document.cookie = 'userRole=; path=/; max-age=0';
  },

  /**
   * Friendly error translation for Firebase Auth error codes and API errors
   */
  formatAuthError(error: unknown): string {
    if (!error) return 'An unexpected error occurred.';

    const err = asAuthError(error);
    const code = err.code || '';
    const message = err.response?.data?.message || err.message || '';

    // Dedicated prompt for unverified accounts (backend code EMAIL_NOT_VERIFIED).
    if (getBackendErrorCode(error) === 'EMAIL_NOT_VERIFIED') {
      return 'Email not verified. Check your inbox for the verification email, or request a new one below.';
    }

    // Check for "user not found" in various places
    const isUserNotFound =
      code === 'auth/user-not-found' ||
      message.toLowerCase().includes('user not found') ||
      message.toLowerCase().includes('account does not exist') ||
      message.toLowerCase().includes('account was deleted') ||
      (err.response?.status === 400 && message.includes('User not found'));

    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
        return 'Invalid email or password. Please verify your credentials.';
      case 'auth/user-not-found':
        return '❌ Account Does Not Exist\n\nThis email is not registered. The account may have been deleted.\n\nPlease check your email address or sign up for a new account.';
      case 'auth/email-already-in-use':
        return 'An account with this email address already exists.';
      case 'auth/weak-password':
        return 'Password is too weak. Please use at least 6 characters.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/popup-closed-by-user':
        return 'Sign-in popup was closed before completing.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with this email using a different sign-in method.';
      case 'auth/too-many-requests':
        return 'Too many failed login attempts. Please try again later.';
      case 'auth/network-request-failed':
        return 'Network connection error. Please check your internet connection.';
      default:
        // If we detected user not found in the message
        if (isUserNotFound) {
          return '❌ Account Does Not Exist\n\nThis account has been deleted or no longer exists.\n\nPlease check your email address or sign up for a new account.';
        }
        return (
          message ||
          'Authentication failed. Please check your details and try again.'
        );
    }
  },

  /**
   * Re-send the account verification email via the backend (Resend).
   * The API always answers generically, so this never reveals whether the
   * address is registered.
   */
  async resendVerificationEmail(email: string) {
    const response = await api.post<{ message?: string }>(
      '/auth/resend-verification',
      { email },
    );
    return response.data;
  },

  /**
   * Confirm a patient's email with the 6-digit code from the sign-up email.
   */
  async verifyEmailOtp(email: string, otp: string) {
    const response = await api.post<{
      message?: string;
      email?: string;
      alreadyVerified?: boolean;
    }>('/auth/verify-otp', { email, otp });
    return response.data;
  },

  /**
   * Ask for a new 6-digit code. The API answers the same way for every address,
   * and `resendAfterSeconds` is the cooldown before the next request.
   */
  async resendEmailOtp(email: string) {
    const response = await api.post<{
      message?: string;
      resendAfterSeconds?: number;
    }>('/auth/resend-otp', { email });
    return response.data;
  },

  /**
   * Validate a verification token from the emailed link.
   */
  async verifyEmailToken(token: string) {
    const response = await api.get<{
      message?: string;
      email?: string;
      role?: string;
      alreadyVerified?: boolean;
    }>('/auth/verify', { params: { token } });
    return response.data;
  },

  /**
   * User login with Firebase Authentication and backend sync
   */
  async login({ email, password, expectedRole }: LoginParams) {
    const auth = getFirebaseAuth();
    let firebaseUser: Awaited<ReturnType<typeof signInWithEmailAndPassword>>['user'] | null = null;
    let idToken = '';
    let firebaseAuthError: unknown = null;

    if (auth) {
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        firebaseUser = credential.user;
        idToken = await firebaseUser.getIdToken();
      } catch (err: unknown) {
        const code = asAuthError(err).code || '';
        const canFallbackToBackend =
          code === 'auth/invalid-credential' ||
          code === 'auth/user-not-found' ||
          code === 'auth/wrong-password';
        if (!canFallbackToBackend) {
          throw err;
        }
        firebaseAuthError = err;
      }
    }

    // 2. Synchronize / authenticate with backend API
    let backendData: BackendAuthPayload | null = null;
    try {
      const response = await api.post<BackendAuthPayload>(
        '/auth/sign-in',
        {
          email,
          password,
          ...(idToken ? { idToken } : {}),
          ...(firebaseUser?.uid ? { firebaseUid: firebaseUser.uid } : {}),
          ...(expectedRole ? { expectedRole } : {}),
        },
        idToken
          ? {
              headers: {
                Authorization: `Bearer ${idToken}`,
              },
            }
          : undefined,
      );
      backendData = response.data;
    } catch (err: unknown) {
      const parsedErr = asAuthError(err);
      if (parsedErr.response?.status === 401 || parsedErr.response?.status === 403) {
        // The backend refuses unverified accounts. Drop the Firebase session so
        // no live token keeps the user half-signed-in, then let the page show
        // the verification prompt.
        if (isEmailNotVerifiedError(err)) {
          try {
            if (auth) await signOut(auth);
          } catch {
            // best effort
          }
          this.clearAuthSession();
        }
        throw firebaseAuthError && !parsedErr.response?.data?.message ? firebaseAuthError : err;
      }
      if (!firebaseUser) {
        throw firebaseAuthError || err;
      }
      console.warn('Backend /auth/sign-in notice:', parsedErr.response?.data || parsedErr.message);
    }

    const role =
      backendData?.user?.role ||
      backendData?.role ||
      expectedRole ||
      'PATIENT';

    const activeToken = backendData?.accessToken || idToken;
    if (!activeToken) {
      throw firebaseAuthError || new Error('Authentication failed.');
    }

    const userProfile: AuthUser = backendData?.user || {
      id: firebaseUser?.uid,
      uid: firebaseUser?.uid,
      email: firebaseUser?.email || email,
      fullName: firebaseUser?.displayName || email.split('@')[0],
      role: normalizeAuthRole(role),
    };

    // 3. Persist session for middleware and API clients
    this.setAuthSession(activeToken, role, userProfile);

    return {
      user: userProfile,
      accessToken: activeToken,
      idToken,
      ...backendData,
    };
  },

  /**
   * Social login via Google
   */
  async loginWithGoogle(expectedRole: 'ADMIN' | 'DOCTOR' | 'PATIENT' = 'PATIENT') {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const session = await firebaseSocialSignIn(provider, expectedRole);
    return this.completeSocialSignIn(session);
  },

  /**
   * Stores the backend session. While the email still needs its code, no
   * session is stored and the Firebase session is dropped.
   */
  async completeSocialSignIn(session: SocialSession) {
    if (session.requiresEmailVerification) {
      const auth = getFirebaseAuth();
      if (auth) {
        await signOut(auth).catch(() => undefined);
      }
      this.clearAuthSession();
      return { ...session.backendData };
    }

    this.setAuthSession(session.activeToken, session.role, session.userProfile);
    return {
      ...session.backendData,
      user: session.userProfile,
      accessToken: session.activeToken,
      idToken: session.idToken,
    };
  },

  /**
   * Social login via GitHub
   */
  async loginWithGithub(expectedRole: 'ADMIN' | 'DOCTOR' | 'PATIENT' = 'PATIENT') {
    const session = await firebaseSocialSignIn(new GithubAuthProvider(), expectedRole);
    return this.completeSocialSignIn(session);
  },

  /**
   * Register a new patient
   */
  async signupPatient(data: PatientSignupInput) {
    // 1-2. Create Firebase account and set its displayName
    const { auth, firebaseUser, idToken } = await createFirebaseAccount(data.email, data.password, data.fullName);

    // 3. Send profile to backend. No session is persisted before the account is
    // verified: an unverified user must enter the emailed code before signing in.
    const payload = {
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      age: data.age ? Number(data.age) : undefined,
      password: data.password,
      firebaseUid: firebaseUser.uid,
      idToken,
      role: 'PATIENT',
    };

    try {
      const response = await api.post('/auth/patient/sign-up', payload, {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      const result = response.data as BackendAuthPayload | null;

      const requiresVerification = result?.requiresEmailVerification !== false;
      if (requiresVerification) {
        // Drop the half-authenticated Firebase session; the emailed code is the
        // only way back in until the address is confirmed.
        try {
          await signOut(auth);
        } catch {
          // best effort
        }
        this.clearAuthSession();
      } else if (result?.accessToken) {
        // Replace the short-lived Firebase token with the backend-issued JWT.
        this.setAuthSession(
          result.accessToken,
          result.user?.role || result.role || 'PATIENT',
          result.user ?? null,
        );
      }

      return result;
    } catch (err: unknown) {
      console.error('Backend patient signup error:', err);
      throw err;
    }
  },

  /**
   * Upload a single doctor verification document to backend.
   * Returns the URL path or falls back to base64 data URL.
   */
  async uploadDoctorDocument(file: File, idToken: string): Promise<string> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await api.post('/auth/doctor/upload-document', formData, {
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data?.url || '';
    } catch (err) {
      console.warn('File upload failed, falling back to base64:', err);
      // Fallback: convert to base64 data URL
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }
  },

  /**
   * Register a new doctor with verification documents
   */
  async signupDoctor(data: DoctorSignupInput) {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Auth is not available.');
    }

    const fullName = `${data.firstName || ''} ${data.lastName || ''}`.trim();

    // 1. Create Firebase account
    const credential = await createUserWithEmailAndPassword(auth, data.email, data.password);
    const firebaseUser = credential.user;

    // 2. Set Firebase displayName
    if (fullName) {
      try {
        await updateProfile(firebaseUser, { displayName: fullName });
      } catch (e) {
        console.warn('Could not update profile displayName:', e);
      }
    }

    const idToken = await firebaseUser.getIdToken();

    this.setAuthSession(idToken, 'DOCTOR', {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      fullName,
      role: 'DOCTOR',
    });

    // 3. Upload verification documents in parallel
    const [cnicFrontUrl, cnicBackUrl, practiceLicenseUrl, pmdcCertificateUrl] =
      await Promise.all([
        data.cnicFront instanceof File
          ? this.uploadDoctorDocument(data.cnicFront, idToken)
          : Promise.resolve(null),
        data.cnicBack instanceof File
          ? this.uploadDoctorDocument(data.cnicBack, idToken)
          : Promise.resolve(null),
        data.practiceLicense instanceof File
          ? this.uploadDoctorDocument(data.practiceLicense, idToken)
          : Promise.resolve(null),
        data.pmdcCertificate instanceof File
          ? this.uploadDoctorDocument(data.pmdcCertificate, idToken)
          : Promise.resolve(null),
      ]);

    // 4. Send doctor profile to backend with document URLs
    const payload = {
      fullName,
      email: data.email,
      phone: data.phone,
      password: data.password,
      licenseNumber: data.pmdcNumber,
      specialty: data.specialty,
      specialization: data.specialty,
      hospital: data.hospital,
      qualifications: data.qualifications || '',
      experience: Number(data.experience) || 0,
      medicalRegNumber: data.medicalRegNumber || '',
      firebaseUid: firebaseUser.uid,
      idToken,
      role: 'DOCTOR',
      cnicFrontUrl,
      cnicBackUrl,
      practiceLicenseUrl,
      pmdcCertificateUrl,
    };

    try {
      const response = await api.post('/auth/doctor/sign-up', payload, {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      const data = response.data as BackendAuthPayload | null;
      // Use the backend JWT for the onboarding step (consultation hours). The
      // doctor remains PENDING and the API guard blocks every other doctor
      // route until an administrator approves the account.
      if (data?.accessToken) {
        this.setAuthSession(
          data.accessToken,
          data.user?.role || data.role || 'DOCTOR',
          data.user ?? null,
        );
      }
      return data;
    } catch (err: unknown) {
      console.error('Backend doctor signup error:', err);
      throw err;
    }
  },

  /**
   * Register a new admin
   */
  async signupAdmin(data: AdminSignupInput) {
    // 1. Create Firebase account and set its displayName
    const { auth, firebaseUser, idToken, created } = await createFirebaseAccount(data.email, data.password, data.fullName);

    // 2. Register with the backend. The endpoint is gated (404 when disabled,
    // 403 without a valid bootstrap key), so no admin session is stored until
    // the backend has accepted the account.
    const payload = {
      fullName: data.fullName,
      email: data.email,
      organization: data.organization,
      adminRole: data.role,
      password: data.password,
      firebaseUid: firebaseUser.uid,
      idToken,
    };

    try {
      const response = await api.post('/auth/admin/sign-up', payload, {
        headers: {
          Authorization: `Bearer ${idToken}`,
          'x-admin-bootstrap-key': data.bootstrapKey?.trim() ?? '',
        },
      });
      const body = response.data as BackendAuthPayload | null;
      if (body?.accessToken) {
        this.setAuthSession(
          body.accessToken,
          body.user?.role || body.role || 'ADMIN',
          body.user ?? null,
        );
      }
      return body;
    } catch (err: unknown) {
      console.error('Backend admin signup error:', err);
      // Don't leave an orphaned Firebase account behind a rejected sign-up. An
      // account that existed before belongs to its owner: only sign out of it.
      await (created ? firebaseUser.delete() : signOut(auth)).catch(() => {});
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 404) {
          throw new Error('Admin registration is disabled on this server.');
        }
        if (status === 403) {
          throw new Error('The admin bootstrap key is missing or incorrect.');
        }
      }
      throw err;
    }
  },

  /**
   * Ask the backend to email a 6-digit password reset code.
   */
  async requestPasswordReset(email: string) {
    const response = await api.post<{ message?: string; resendAfterSeconds?: number }>(
      '/auth/forgot-password',
      { email },
    );
    return response.data;
  },

  /**
   * Set a new password with the emailed code.
   */
  async resetPassword(email: string, otp: string, newPassword: string) {
    const response = await api.post<{ message?: string }>('/auth/reset-password', {
      email,
      otp,
      newPassword,
    });
    return response.data;
  },

  /**
   * Clear the current Firebase session after the backend/Supabase deletion has
   * completed. Account deletion itself is strictly one-way
   * (Supabase/backend -> Firebase) and is handled by the backend's
   * UserDeletionService, so we never call `currentUser.delete()` from the
   * client.
   */
  async deleteAccount() {
    try {
      const auth = getFirebaseAuth();
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.warn('Firebase sign-out after account deletion failed:', err);
    } finally {
      this.clearAuthSession();
    }
  },

  /**
   * Log out current user from Firebase and clear browser auth storage
   */
  async logout() {
    try {
      const auth = getFirebaseAuth();
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('Error during Firebase signOut:', err);
    } finally {
      this.clearAuthSession();
    }
  },
};

export default authService;
