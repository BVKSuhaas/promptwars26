export interface AccountUser {
  id: string;
  email: string;
  username: string;
  avatar: string;
}

export const ACCOUNT_AVATARS = ['orbit', 'comet', 'eclipse', 'prism', 'peak', 'tide'] as const;
export type AccountAvatarName = (typeof ACCOUNT_AVATARS)[number];

export class AccountApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly kind: 'request' | 'cookie' | 'session-changed' | 'service' | 'network' = 'request', public readonly pendingOwner?: string) {
    super(message);
    this.name = 'AccountApiError';
  }
}

function isUser(value: unknown): value is AccountUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as Record<string, unknown>;
  return ['id', 'email', 'username', 'avatar'].every(key => typeof user[key] === 'string') && Boolean(user.id);
}

async function request(path: string, method = 'GET', body?: object, owner?:string): Promise<{ user: AccountUser | null }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`/api/account/${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json', ...(owner ? {'X-Workspace-Owner':owner} : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!response.ok) {
      let message: string;
      switch (response.status) {
        case 400:
        case 422:
          message = path === 'register'
            ? 'Check your email and username. Use 3–32 letters, numbers, underscores or hyphens for your username, and 8–128 characters for your password.'
            : 'Please check your details and try again.';
          break;
        case 401:
          message = path === 'login' ? 'The email or password is incorrect.' : 'Your session has expired. Please sign in again.';
          break;
        case 403: {
          const details = await response.json().catch(() => null);
          message = details?.code === 'CAREEROS_ORIGIN_REJECTED'
            ? 'This page address was not accepted by CareerOS. Open the published site directly. If this is already the published site, ask the site owner to check its sign-in configuration. Creating another account won’t help.'
            : 'Access to the account service was denied. Open the official site directly and check that you have access. Your password was not confirmed.';
          break;
        }
        case 404:
        case 405:
          message = 'The account service is not available on this version of the site. Refresh the page and try again.';
          break;
        case 409:
          message = path === 'register'
            ? 'That email or username is already in use. Sign in if this is your account, or choose different details.'
            : path === 'profile' ? 'That username is unavailable, or your account changed. Refresh and try again.' : 'Your account changed. Refresh the page and try again.';
          break;
        case 429:
          message = 'Too many attempts. Please wait ten minutes before trying again.';
          break;
        default:
          message = response.status >= 500
            ? path === 'register' ? 'The account service is temporarily unavailable. Account creation was not confirmed; try signing in before creating another account.' : 'The account service is temporarily unavailable. Please try again in a moment.'
            : 'The account service could not accept this request. Reopen CareerOS and try again.';
      }
      throw new AccountApiError(message, response.status, response.status >= 500 ? 'service' : 'request');
    }
    if (path === 'logout') return { user: null };
    let data: unknown;
    try { data = await response.json(); }
    catch { throw new AccountApiError('The account service returned an invalid response. Refresh the page and try again.', 502, 'service'); }
    if (!data || typeof data !== 'object' || !('user' in data)) throw new AccountApiError('The account response was incomplete. Please try again.', 502, 'service');
    const user = (data as { user: unknown }).user;
    if ((path === 'session' && user === null) || isUser(user)) return { user };
    throw new AccountApiError('The account response was incomplete. Please try again.', 502, 'service');
  } catch (error) {
    if (error instanceof AccountApiError) throw error;
    throw new AccountApiError(path === 'register' ? 'Unable to connect. Account creation was not confirmed; check your connection and try signing in before creating another account.' : 'Unable to connect. Check your connection and try again.', 0, 'network');
  } finally {
    clearTimeout(timeout);
  }
}

// A credential response alone does not prove an embedded browser accepted the cookie.
// Confirm with a read, never replay a registration or login after an ambiguous result.
export async function confirmAccountSession(owner: string): Promise<AccountUser> {
  try {
    const { user } = await request('session');
    if (!user) throw new AccountApiError('Your details were accepted, but this browser did not retain the session. Open CareerOS in a new top-level tab and allow site cookies, then sign in. Your saved account data has not been changed.', 401, 'cookie');
    if (user.id !== owner) throw new AccountApiError('The active account changed in another tab. Reload before opening a workspace.', 409, 'session-changed');
    return user;
  } catch (error) {
    if (error instanceof AccountApiError) throw new AccountApiError(error.message, error.status, error.kind, owner);
    throw error;
  }
}

export const accountApi = {
  session: () => request('session'),
  async register(details: { email: string; password: string; username: string }): Promise<AccountUser> {
    const { user } = await request('register', 'POST', details);
    return confirmAccountSession(user!.id);
  },
  async login(details: { email: string; password: string }): Promise<AccountUser> {
    const { user } = await request('login', 'POST', details);
    return confirmAccountSession(user!.id);
  },
  async updateProfile(details: { username: string; avatar: string },owner?:string): Promise<AccountUser> {
    const { user } = await request('profile', 'PATCH', details,owner);
    return user!;
  },
  async logout(owner?:string): Promise<void> { await request('logout', 'POST',{},owner); },
};
